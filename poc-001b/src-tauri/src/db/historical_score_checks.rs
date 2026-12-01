use super::{
    attachments::hash, exact_score::OriginalScore, score_sources::BoundSource, DbError, ErrorKind,
    ExactRevisionContent, Result,
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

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
    source: BoundSource,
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
    let score = match &input.part_id {
        None => Some(&content.original_score),
        Some(id) => content
            .parts
            .iter()
            .find(|part| &part.id == id)
            .map(|part| &part.original_score),
    };
    score
        .filter(|score| score.known_units().is_some())
        .ok_or_else(|| invalid("历史占位核验须提供该计分项经核对的原卷分值及证据。"))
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
        let evidence = match score {
            OriginalScore::Known { evidence, .. } | OriginalScore::KnownZero { evidence } => {
                evidence
            }
            _ => unreachable!("checked known score"),
        };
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

pub(super) fn reject_unchanged_evidence_for_new_region(
    db: &Connection,
    question: &str,
    base: Option<i64>,
    checks: &[HistoricalScoreCheck],
) -> Result<()> {
    for check in checks {
        let previous: Option<String> = db.query_row(
            &format!("{ANCESTRY}
                SELECT item.value FROM ancestry, json_each(ancestry.body,'$.historical_verifications') item
                WHERE json_extract(item.value,'$.input.historical_revision_id')=?3
                  AND json_extract(item.value,'$.input.part_id') IS ?4
                ORDER BY ancestry.id DESC LIMIT 1"),
            params![base, question, check.input.historical_revision_id, check.input.part_id],
            |row| row.get(0),
        ).optional()?;
        let Some(previous) = previous else { continue };
        let previous: HistoricalScoreCheck = serde_json::from_str(&previous)
            .map_err(|_| DbError::new(ErrorKind::Integrity, "历史占位核验记录无法读取。"))?;
        if previous.source != check.source
            && previous.input.independent_evidence == check.input.independent_evidence
        {
            return Err(invalid(
                "原卷区域已变更，请填写针对当前区域重新核对的独立证据。",
            ));
        }
    }
    Ok(())
}
