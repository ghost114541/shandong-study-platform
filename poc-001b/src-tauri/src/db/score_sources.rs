use super::{
    attachments::AttachmentStore,
    content::table_search_documents,
    exact_score::{OriginalScore, ScoreEvidence},
    historical_score_checks::{build_checks, prior_checks, retained_sources, validate_source_transition},
    paper_files::{read_registered_pdf, save_regions},
    questions::{checked_user_base, insert_question},
    Database, DbError, DraftToken, ErrorKind, ExactRevisionContent, HistoricalCheckInput, HistoricalScoreCheck,
    PdfRegion, RegionLink, Result,
    Scope, EXACT_CONTENT_VERSION,
};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Debug, Serialize)]
pub struct ExactRevision {
    pub id: i64,
    pub question_id: String,
    pub subject_id: String,
    pub base_revision_id: Option<i64>,
    pub scope: Scope,
    pub content: ExactRevisionContent,
    pub source_snapshot: Vec<BoundSource>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub historical_verifications: Vec<HistoricalScoreCheck>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BoundSource {
    pub paper_id: String,
    pub paper_file_id: String,
    pub sha256: String,
    pub page: u32,
    pub occurrences: Vec<BoundOccurrence>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BoundOccurrence {
    pub source_key: String,
    pub ordinal: u32,
    pub region: PdfRegion,
}

fn invalid(message: impl Into<String>) -> DbError {
    DbError::new(ErrorKind::InvalidContent, message)
}

fn corrupt() -> DbError {
    DbError::new(ErrorKind::Integrity, "修订缺少有效的不可变分值来源快照。")
}

fn evidence_items(content: &ExactRevisionContent) -> Result<BTreeMap<(&str, u32), &ScoreEvidence>> {
    let scores = std::iter::once(&content.original_score)
        .chain(content.parts.iter().map(|part| &part.original_score))
        .chain(
            content
                .unmapped_scores
                .iter()
                .map(|detail| &detail.original_score),
        );
    let mut items = BTreeMap::new();
    for score in scores {
        let evidence = match score {
            OriginalScore::Known { evidence, .. } | OriginalScore::KnownZero { evidence } => {
                evidence
            }
            OriginalScore::HistoricalPlaceholder { .. } => {
                return Err(invalid(
                    "历史占位认定尚无独立核验记录，请保留历史待核状态。",
                ));
            }
            _ => continue,
        };
        if let Some(previous) =
            items.insert((evidence.paper_file_id.as_str(), evidence.page), evidence)
        {
            if previous.paper_id != evidence.paper_id {
                return Err(invalid("相同 PDF 版本和页码的原卷标识不一致。"));
            }
        }
    }
    Ok(items)
}

pub(super) fn validate_historical_scores(
    db: &Connection,
    question: &str,
    base: Option<i64>,
    content: &ExactRevisionContent,
) -> Result<()> {
    let is_historical = |score: &OriginalScore| matches!(score,
        OriginalScore::HistoricalPositive { .. } | OriginalScore::HistoricalZero);
    if !is_historical(&content.original_score)
        && !content.parts.iter().any(|part| is_historical(&part.original_score))
    {
        return Ok(());
    }

    let json: Option<String> = db.query_row(
        "WITH RECURSIVE ancestry(id, base, version, body) AS (
           SELECT id, base_revision_id, content_version, content_json FROM question_revision
             WHERE id=?1 AND question_id=?2
           UNION ALL
           SELECT q.id, q.base_revision_id, q.content_version, q.content_json
             FROM question_revision q JOIN ancestry a ON q.id=a.base
             WHERE q.question_id=?2 AND q.id<a.id AND a.version=3
         ) SELECT body FROM ancestry WHERE version IN (1,2) LIMIT 1",
        params![base, question], |row| row.get(0),
    ).optional()?;
    let problem = || invalid("历史待核分值必须与同一试题历史修订的对应原始值一致。");
    let original = super::RevisionContent::from_json(&json.ok_or_else(problem)?)?;
    let matches = |score: &OriginalScore, points: Option<u32>| !is_historical(score)
        || points.is_some_and(|points| *score == OriginalScore::from_legacy(points));
    if !matches(&content.original_score, Some(original.score)) || content.parts.iter().any(|part| {
        !matches(&part.original_score, original.parts.iter().find(|old| old.id == part.id).map(|old| old.score))
    }) {
        return Err(problem());
    }
    Ok(())
}

fn bind_sources(
    db: &Connection,
    store: &AttachmentStore,
    question: &str,
    content: &ExactRevisionContent,
    retained: &BTreeMap<(&str, u32), &BoundSource>,
) -> Result<Vec<BoundSource>> {
    let mut files = BTreeMap::new();
    let mut bindings = Vec::new();
    for ((id, page), evidence) in evidence_items(content)? {
        let file = match files.entry(id) {
            std::collections::btree_map::Entry::Occupied(entry) => entry.into_mut(),
            std::collections::btree_map::Entry::Vacant(entry) => {
                entry.insert(read_registered_pdf(db, store, id)?.0)
            }
        };
        if file.role != "original"
            || evidence.paper_id != file.paper_id
            || !(1..=file.page_count).contains(&page)
        {
            return Err(invalid("分值证据的原卷、PDF 版本或页码不匹配。"));
        }
        if let Some(snapshot) = retained.get(&(id, page)) {
            if snapshot.paper_id != file.paper_id || snapshot.sha256 != file.sha256 {
                return Err(corrupt());
            }
            bindings.push((*snapshot).clone());
            continue;
        }
        let mut query = db.prepare(
            "SELECT region.source_key, region.ordinal, region.x0, region.y0, region.x1, region.y1
             FROM paper_region AS region JOIN question_occurrence AS occurrence
               USING(paper_id, source_key, question_id)
             WHERE region.question_id=?1 AND region.paper_id=?2
               AND region.file_id=?3 AND region.page_index=?4
             ORDER BY region.source_key, region.ordinal",
        )?;
        let rows = query.query_map(params![question, file.paper_id, file.id, page - 1], |row| {
            Ok(BoundOccurrence {
                source_key: row.get(0)?,
                ordinal: row.get(1)?,
                region: PdfRegion {
                    page_index: page - 1,
                    rect: [row.get(2)?, row.get(3)?, row.get(4)?, row.get(5)?],
                },
            })
        })?;
        let occurrences = rows.collect::<rusqlite::Result<Vec<_>>>()?;
        if occurrences.is_empty() {
            return Err(invalid("分值证据页未与该修订所属试题的来源区域对应。"));
        }
        bindings.push(BoundSource {
            paper_id: file.paper_id.clone(),
            paper_file_id: id.into(),
            sha256: file.sha256.clone(),
            page,
            occurrences,
        });
    }
    Ok(bindings)
}

impl Database {
    pub(super) fn require_exact_schema(&self) -> Result<()> {
        if self.schema_version()? < super::migrations::EXACT_SCHEMA {
            return Err(DbError::new(
                ErrorKind::IncompatibleDatabase,
                "保存或读取精确试题需要 Schema 10。",
            ));
        }
        Ok(())
    }

    pub fn save_exact_question(
        &mut self,
        question: &str,
        new_subject: Option<&str>,
        expected_current: Option<i64>,
        content: &ExactRevisionContent,
        source: Option<&RegionLink>,
        draft: Option<&DraftToken>,
    ) -> Result<ExactRevision> {
        self.save_checked_exact_question(question, new_subject, expected_current, content, source, draft, &[], false)
    }

    pub fn save_checked_exact_question(
        &mut self,
        question: &str,
        new_subject: Option<&str>,
        expected_current: Option<i64>,
        content: &ExactRevisionContent,
        source: Option<&RegionLink>,
        draft: Option<&DraftToken>,
        historical_checks: &[HistoricalCheckInput],
        retain_historical_sources: bool,
    ) -> Result<ExactRevision> {
        self.require_exact_schema()?;
        content.validate(false)?;
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        if let Some(subject) = new_subject {
            if expected_current.is_some() {
                return Err(invalid("新试题不能指定已有修订。"));
            }
            insert_question(&tx, question, subject)?;
            if let Some(link) = source {
                read_registered_pdf(&tx, &self.attachment_store, &link.file_id)?;
                save_regions(&tx, question, link, false)?;
            }
        } else {
            if expected_current.is_none() || source.is_some() {
                return Err(invalid(
                    "更新需指定当前修订，来源区域更正须使用原卷业务入口。",
                ));
            }
            checked_user_base(&tx, question, expected_current)?;
        }
        let subject_id = tx.query_row("SELECT subject_id FROM question WHERE id=?1", [question], |row| row.get(0))?;
        validate_historical_scores(&tx, question, expected_current, content)?;
        let prior = prior_checks(&tx, question, expected_current)?;
        let retained = retained_sources(content, &prior, historical_checks, retain_historical_sources)?;
        let source_snapshot = bind_sources(&tx, &self.attachment_store, question, content, &retained)?;
        let historical_verifications = build_checks(&tx, question, expected_current, content, &source_snapshot, historical_checks)?;
        validate_source_transition(content, &prior, &source_snapshot, &retained, &historical_verifications)?;
        let id = insert_exact_revision(
            &tx, &self.attachment_store, question, Scope::User, expected_current, content,
            &source_snapshot, &historical_verifications,
        )?;
        if let Some(token) = draft {
            super::drafts::close_exact_question_draft(
                &tx, token, question, expected_current, new_subject, source, content, historical_checks, retain_historical_sources,
            )?;
        }
        tx.commit()?;
        Ok(ExactRevision {
            id,
            question_id: question.into(),
            subject_id,
            base_revision_id: expected_current,
            scope: Scope::User,
            content: content.clone(),
            source_snapshot,
            historical_verifications,
        })
    }

    pub fn current_exact_revision(&self, question: &str) -> Result<Option<ExactRevision>> {
        let id = self
            .connection
            .query_row(
                "SELECT id FROM current_question_revision WHERE question_id=?1",
                [question],
                |row| row.get::<_, i64>(0),
            )
            .optional()?;
        id.map(|id| self.read_exact_revision(id)).transpose()
    }

    pub fn exact_revision_with_bound_sources(
        &self,
        revision_id: i64,
    ) -> Result<ExactRevisionContent> {
        Ok(self.read_exact_revision(revision_id)?.content)
    }

    pub fn read_exact_revision(&self, revision_id: i64) -> Result<ExactRevision> {
        self.require_exact_schema()?;
        let tx = self.connection.unchecked_transaction()?;
        let revision = read_exact_revision(&tx, &self.attachment_store, revision_id)?;
        tx.commit()?;
        Ok(revision)
    }
}

pub(super) fn insert_exact_revision(
    db: &Connection,
    store: &AttachmentStore,
    question: &str,
    scope: Scope,
    base: Option<i64>,
    content: &ExactRevisionContent,
    source_snapshot: &[BoundSource],
    historical_verifications: &[HistoricalScoreCheck],
) -> Result<i64> {
    for attachment in &content.attachments {
        store.verify_declaration(db, attachment)?;
    }
    for part in &content.parts {
        db.execute(
            "INSERT INTO question_part (question_id,id) VALUES (?1,?2)
            ON CONFLICT(question_id,id) DO NOTHING",
            params![question, part.id],
        )?;
    }
    let json_error = |error: serde_json::Error| invalid(error.to_string());
    let mut payload = serde_json::to_value(content).map_err(json_error)?;
    payload["source_snapshot"] = serde_json::to_value(&source_snapshot).map_err(json_error)?;
    if !historical_verifications.is_empty() {
        payload["historical_verifications"] = serde_json::to_value(historical_verifications).map_err(json_error)?;
    }
    let payload = serde_json::to_string(&payload).map_err(json_error)?;
    if payload.len() > 32 * 1024 * 1024 {
        return Err(invalid("题目修订超过 32 MiB。"));
    }
    db.execute(
        "INSERT INTO question_revision(question_id,scope,base_revision_id,content_version,content_json)
         VALUES (?1,?2,?3,?4,?5)", params![question, match scope { Scope::User => "user", Scope::Public => "public" }, base, EXACT_CONTENT_VERSION, payload],
    )?;
    let id = db.last_insert_rowid();
    let text = table_search_documents(
        std::iter::once(&content.stem).chain(content.parts.iter().map(|part| &part.prompt)),
    );
    if !text.is_empty() {
        db.execute(
            "UPDATE revision_search_text SET text=text || ?1 WHERE revision_id=?2",
            params![text, id],
        )?;
    }
    for attachment in &content.attachments {
        db.execute(
            "INSERT INTO revision_attachment(revision_id,attachment_id) VALUES (?1,?2)",
            params![id, attachment.id],
        )?;
    }
    Ok(id)
}

pub(super) fn read_exact_revision(
    db: &Connection,
    store: &AttachmentStore,
    revision_id: i64,
) -> Result<ExactRevision> {
    let (question_id, subject_id, base_revision_id, scope, version, json): (String, String, Option<i64>, String, u32, String) = db.query_row(
        "SELECT question_id,subject_id,base_revision_id,scope,content_version,content_json
         FROM question_revision JOIN question ON question.id=question_revision.question_id WHERE question_revision.id=?1",
        [revision_id], |row| Ok((row.get(0)?,row.get(1)?,row.get(2)?,row.get(3)?,row.get(4)?,row.get(5)?)),
    ).optional()?.ok_or_else(|| DbError::new(ErrorKind::Missing, "试题修订不存在。"))?;
    if version != EXACT_CONTENT_VERSION {
        return Err(DbError::new(
            ErrorKind::UnsupportedContent,
            "该修订未登记精确分值内容。",
        ));
    }
    let mut payload: Value = serde_json::from_str(&json).map_err(|_| corrupt())?;
    let bound = payload
        .as_object_mut()
        .and_then(|object| object.remove("source_snapshot"))
        .ok_or_else(corrupt)?;
    let source_snapshot: Vec<BoundSource> =
        serde_json::from_value(bound).map_err(|_| corrupt())?;
    let historical_verifications: Vec<HistoricalScoreCheck> = payload.as_object_mut()
        .and_then(|object| object.remove("historical_verifications"))
        .map(serde_json::from_value)
        .transpose().map_err(|_| corrupt())?.unwrap_or_default();
    let content = ExactRevisionContent::from_json(&payload.to_string())?;
    validate_historical_scores(db, &question_id, base_revision_id, &content)?;
    let expected = evidence_items(&content)?;
    let mut observed = BTreeSet::new();
    let mut files = BTreeMap::new();
    for bound in &source_snapshot {
        let key = (bound.paper_file_id.as_str(), bound.page);
        let evidence = expected.get(&key).ok_or_else(corrupt)?;
        if !observed.insert(key)
            || evidence.paper_id != bound.paper_id
            || bound.occurrences.is_empty()
        {
            return Err(corrupt());
        }
        let file = match files.entry(key.0) {
            std::collections::btree_map::Entry::Occupied(entry) => entry.into_mut(),
            std::collections::btree_map::Entry::Vacant(entry) => {
                entry.insert(read_registered_pdf(db, store, key.0)?.0)
            }
        };
        if file.role != "original"
            || file.paper_id != bound.paper_id
            || file.sha256 != bound.sha256
            || !(1..=file.page_count).contains(&bound.page)
            || bound.occurrences.iter().any(|entry| {
                let [x0, y0, x1, y1] = entry.region.rect;
                entry.source_key.trim().is_empty()
                    || entry.ordinal >= 64
                    || entry.region.page_index != bound.page - 1
                    || !(0.0 <= x0 && x0 < x1 && x1 <= 1.0 && 0.0 <= y0 && y0 < y1 && y1 <= 1.0)
            })
        {
            return Err(corrupt());
        }
    }
    if observed.len() != expected.len() {
        return Err(corrupt());
    }
    if !historical_verifications.is_empty() {
        let inputs = historical_verifications.iter().map(|record| record.input.clone()).collect::<Vec<_>>();
        let checks = build_checks(db, &question_id, base_revision_id, &content, &source_snapshot, &inputs)
            .map_err(|_| corrupt())?;
        if scope != "user" || checks != historical_verifications {
            return Err(corrupt());
        }
    }
    Ok(ExactRevision {
        id: revision_id,
        question_id,
        subject_id,
        base_revision_id,
        scope: super::questions::decode_scope(&scope)?,
        content,
        source_snapshot,
        historical_verifications,
    })
}
