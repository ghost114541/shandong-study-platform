use super::{
    attachments::hash, exact_score::OriginalScore, score_sources::BoundSource, DbError, ErrorKind,
    ExactRevisionContent, Result,
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct HistoricalCheckInput {
    pub historical_revision_id: i64,
    pub part_id: Option<String>,
    pub stored_points: u32,
    pub reason: String,
    pub verifier: String,
    pub independent_evidence: String,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
enum Conclusion {
    ConfirmedPlaceholder,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct HistoricalScoreCheck {
    pub(super) input: HistoricalCheckInput,
    historical_question_id: String,
    historical_sha256: String,
    conclusion: Conclusion,
    corrected_score: OriginalScore,
    pub(super) source: BoundSource,
}

const ANCESTRY: &str = "WITH RECURSIVE ancestry(id, base, version, body) AS (
    SELECT id, base_revision_id, content_version, content_json FROM question_revision
      WHERE id=?1 AND question_id=?2
    UNION ALL
    SELECT r.id,r.base_revision_id,r.content_version,r.content_json
      FROM question_revision r JOIN ancestry a ON r.id=a.base
      WHERE r.question_id=?2 AND r.id<a.id
)";

fn invalid(message: impl Into<String>) -> DbError {
    DbError::new(ErrorKind::InvalidContent, message)
}

pub(super) fn validate_inputs(
    db: &Connection,
    question: &str,
    base: Option<i64>,
    content: &ExactRevisionContent,
    inputs: &[HistoricalCheckInput],
) -> Result<()> {
    if inputs.len() > content.parts.len() + 1 {
        return Err(invalid("历史占位核验记录超过可核对的分值数量。"));
    }
    let mut keys = BTreeSet::new();
    for input in inputs {
        if !keys.insert(input.part_id.as_deref())
            || ![
                (&input.reason, 500),
                (&input.verifier, 120),
                (&input.independent_evidence, 2000),
            ]
            .into_iter()
            .all(|(value, max)| !value.trim().is_empty() && value.chars().count() <= max)
        {
            return Err(invalid(
                "历史占位核验需填写认定原因、核对人员及独立证据，并且每个计分项只能登记一次。",
            ));
        }
        historical_hash(db, question, base, input)?;
        corrected_score(content, input)?;
    }
    Ok(())
}

fn historical_hash(
    db: &Connection,
    question: &str,
    base: Option<i64>,
    input: &HistoricalCheckInput,
) -> Result<String> {
    let original = db.query_row(
        &format!("{ANCESTRY}
            SELECT a.body,h.stored_points FROM ancestry a JOIN historical_score_v10 h ON h.revision_id=a.id
            WHERE a.id=?3 AND a.version IN (1,2) AND h.part_id IS ?4"),
        params![base, question, input.historical_revision_id, input.part_id],
        |row| Ok((row.get::<_, String>(0)?, row.get::<_, u32>(1)?)),
    ).optional()?;
    let (body, _) = original
        .filter(|(_, score)| *score == input.stored_points)
        .ok_or_else(|| invalid("历史占位核验须绑定同一试题祖先修订中对应的原存储分值。"))?;
    Ok(hash(body.as_bytes()))
}

fn corrected_score<'a>(
    content: &'a ExactRevisionContent,
    input: &HistoricalCheckInput,
) -> Result<&'a OriginalScore> {
    score_for_part(content, &input.part_id)
        .filter(|score| score.known_units().is_some())
        .ok_or_else(|| invalid("历史占位核验须提供该计分项经核对的原卷分值及证据。"))
}

fn score_evidence(score: &OriginalScore) -> Option<&super::exact_score::ScoreEvidence> {
    match score {
        OriginalScore::Known { evidence, .. } | OriginalScore::KnownZero { evidence } => Some(evidence),
        _ => None,
    }
}

fn score_for_part<'a>(content: &'a ExactRevisionContent, part_id: &Option<String>) -> Option<&'a OriginalScore> {
    match part_id {
        None => Some(&content.original_score),
        Some(id) => content
            .parts
            .iter()
            .find(|part| &part.id == id)
            .map(|part| &part.original_score),
    }
}

pub(super) fn build_checks(
    db: &Connection,
    question: &str,
    base: Option<i64>,
    content: &ExactRevisionContent,
    sources: &[BoundSource],
    inputs: &[HistoricalCheckInput],
) -> Result<Vec<HistoricalScoreCheck>> {
    validate_inputs(db, question, base, content, inputs)?;
    let mut checks = Vec::new();
    for input in inputs {
        let score = corrected_score(content, input)?;
        let evidence = score_evidence(score).expect("checked known score");
        let source = sources
            .iter()
            .find(|source| {
                source.paper_id == evidence.paper_id
                    && source.paper_file_id == evidence.paper_file_id
                    && source.page == evidence.page
            })
            .ok_or_else(|| invalid("历史占位核验缺少该计分项的不可变原卷区域。"))?;
        checks.push(HistoricalScoreCheck {
            input: input.clone(),
            historical_question_id: question.into(),
            historical_sha256: historical_hash(db, question, base, input)?,
            conclusion: Conclusion::ConfirmedPlaceholder,
            corrected_score: score.clone(),
            source: source.clone(),
        });
    }
    Ok(checks)
}

pub(super) fn prior_checks(
    db: &Connection,
    question: &str,
    base: Option<i64>,
) -> Result<BTreeMap<Option<String>, Vec<HistoricalScoreCheck>>> {
    let mut statement = db.prepare(&format!("{ANCESTRY}
        SELECT item.value FROM ancestry, json_each(ancestry.body,'$.historical_verifications') item
        WHERE ancestry.version=3 ORDER BY ancestry.id DESC"))?;
    let mut rows = statement.query(params![base, question])?;
    let mut checks: BTreeMap<_, Vec<_>> = BTreeMap::new();
    while let Some(row) = rows.next()? {
        let json: String = row.get(0)?;
        let check: HistoricalScoreCheck = serde_json::from_str(&json)
            .map_err(|_| DbError::new(ErrorKind::Integrity, "历史占位核验记录无法读取。"))?;
        checks.entry(check.input.part_id.clone()).or_default().push(check);
    }
    Ok(checks)
}

pub(super) fn retained_sources<'a>(
    content: &ExactRevisionContent,
    prior: &'a BTreeMap<Option<String>, Vec<HistoricalScoreCheck>>,
    inputs: &[HistoricalCheckInput],
    retain: bool,
) -> Result<BTreeMap<(&'a str, u32), &'a BoundSource>> {
    let mut retained = BTreeMap::new();
    if !retain {
        return Ok(retained);
    }
    for (part, checks) in prior {
        let previous = &checks[0];
        if score_for_part(content, part) != Some(&previous.corrected_score)
            || inputs.iter().any(|input| &input.part_id == part)
        {
            continue;
        }
        let source = &previous.source;
        let key = (source.paper_file_id.as_str(), source.page);
        if retained.insert(key, source).is_some_and(|other| other != source) {
            return Err(invalid("同一个原卷页面存在不同的历史快照，请逐项重新核验。"));
        }
    }
    Ok(retained)
}

pub(super) fn validate_source_transition(
    content: &ExactRevisionContent,
    prior: &BTreeMap<Option<String>, Vec<HistoricalScoreCheck>>,
    sources: &[BoundSource],
    retained: &BTreeMap<(&str, u32), &BoundSource>,
    checks: &[HistoricalScoreCheck],
) -> Result<()> {
    for check in checks {
        if retained.contains_key(&(check.source.paper_file_id.as_str(), check.source.page)) {
            return Err(invalid("重新核验与保留历史来源快照不能共用同一个原卷页面。"));
        }
        if prior.get(&check.input.part_id).is_some_and(|previous| previous.iter().any(|record| {
            record.input.independent_evidence.trim() == check.input.independent_evidence.trim()
                || (record.source != check.source
                    && score_evidence(&record.corrected_score).map(|evidence| evidence.basis.trim())
                        == score_evidence(&check.corrected_score).map(|evidence| evidence.basis.trim()))
        })) {
            return Err(invalid("请填写本次重新核对的独立证据，或在普通编辑中沿用原核验。"));
        }
    }
    for (part, records) in prior {
        let Some(score) = score_for_part(content, part) else { continue };
        if score.known_units().is_none() || checks.iter().any(|check| &check.input.part_id == part) {
            continue;
        }
        let previous = &records[0];
        if score != &previous.corrected_score || !sources.contains(&previous.source) {
            return Err(invalid("分值或来源已变更，请重新核验。若原分值及证据未变，可选择保留原历史来源快照，也可将计分项设为未知。"));
        }
    }
    Ok(())
}
