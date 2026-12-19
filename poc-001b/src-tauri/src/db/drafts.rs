use super::{Database, DbError, ErrorKind, PaperDraft, PaperItem, Result};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use super::exact_composition::{draft_resources, DraftResource, ExactDraftPayload as ExactCompositionPayload, ExactPaperDraft};

#[derive(Clone, Debug, Deserialize)]
pub struct DraftToken {
    pub id: String,
    pub sequence: i64,
}

#[derive(Deserialize)]
pub struct DraftWrite {
    pub token: DraftToken,
    pub object_type: String,
    pub object_id: String,
    pub base_revision: Option<i64>,
    pub payload: Value,
    pub attachments: Vec<String>,
}

#[derive(Debug, Serialize)]
pub struct DraftRecord {
    pub id: String,
    pub object_type: String,
    pub object_id: String,
    pub base_revision: Option<i64>,
    pub saved_at: String,
    pub sequence: i64,
    pub conflict: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exact_composition_version: Option<u8>,
}

impl Database {
    pub fn put_draft(&mut self, draft: &DraftWrite) -> Result<bool> {
        validate_token(&draft.token)?;
        if !matches!(draft.object_type.as_str(), "question" | "composition")
            || draft.object_id.is_empty()
            || draft.object_id.len() > 200
            || !draft.payload.is_object()
            || draft.attachments.len() > 4096
            || (draft.object_type == "composition" && draft.base_revision.is_some())
        {
            return Err(invalid("草稿用途或内容无效。"));
        }
        let mut payload = draft.payload.clone();
        let exact_composition = payload.get("exact_composition_version").is_some();
        if exact_composition {
            self.require_exact_schema()?;
            if draft.object_type != "composition" || draft.object_id != draft.token.id
                || !draft.attachments.is_empty()
            {
                return Err(invalid("精确组卷草稿身份或资源声明无效。"));
            }
        }
        let json = payload.to_string();
        if json.len() > 16 * 1024 * 1024 {
            return Err(invalid("草稿超过 16 MiB，请缩小编辑内容。"));
        }
        let mut exact_content = None;
        if draft.object_type == "question" {
            if let Some(content) = draft.payload.get("content") {
                if content.get("schema_version").and_then(Value::as_u64) == Some(3) {
                    if self.schema_version()? < super::migrations::EXACT_SCHEMA {
                        return Err(DbError::new(ErrorKind::IncompatibleDatabase, "精确分值草稿需要 Schema 10。"));
                    }
                    let exact: super::ExactRevisionContent = serde_json::from_value(content.clone())
                        .map_err(|error| invalid(&error.to_string()))?;
                    exact.validate(true)?;
                    if exact.attachments.iter().any(|attachment| !draft.attachments.contains(&attachment.id)) {
                        return Err(invalid("精确草稿缺少附件登记。"));
                    }
                    exact_content = Some(exact);
                } else {
                    super::RevisionContent::validate_draft(content)?;
                }
            }
        }
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        let attachments = if exact_composition {
            let mut exact: ExactCompositionPayload = serde_json::from_value(payload)
                .map_err(|error| invalid(&error.to_string()))?;
            if exact.resources.is_some() {
                return Err(invalid("精确组卷草稿的资源引用由应用登记。"));
            }
            let previous: Option<String> = tx.query_row(
                "SELECT payload_json FROM edit_draft
                 WHERE id=?1 AND state='active' AND sequence<?2
                   AND json_type(payload_json,'$.exact_composition_version') IS NOT NULL",
                params![draft.token.id, draft.token.sequence], |row| row.get(0),
            ).optional()?;
            if let Some(previous) = previous {
                let previous: ExactCompositionPayload = serde_json::from_str(&previous)
                    .map_err(|error| invalid(&error.to_string()))?;
                if exact.draft.removes_entered_scores(&previous.draft) {
                    return Err(DbError::new(ErrorKind::InvalidContent, "自定义题目需保留最近有效整题分值。"));
                }
                exact.resources = previous.resources;
            }
            let (resources, attachments) = draft_resources(&tx, &self.attachment_store, &exact)?;
            exact.resources = Some(resources);
            payload = serde_json::to_value(exact).map_err(|error| invalid(&error.to_string()))?;
            attachments
        } else {
            draft.attachments.clone()
        };
        let json = payload.to_string();
        if json.len() > 16 * 1024 * 1024 || attachments.len() > 4096 {
            return Err(invalid("草稿内容或附件引用超出上限。"));
        }
        if let Some(base) = draft.base_revision {
            let id: String = tx.query_row(
                "SELECT question_id FROM question_revision WHERE id=?1",
                [base],
                |r| r.get(0),
            )?;
            if id != draft.object_id {
                return Err(invalid("草稿基准属于另一道题。"));
            }
        }
        if let Some(exact) = exact_content {
            super::score_sources::validate_historical_scores(&tx, &draft.object_id, draft.base_revision, &exact)?;
            if let Some(input) = draft.payload.get("historical_checks") {
                let checks: Vec<super::HistoricalCheckInput> = serde_json::from_value(input.clone())
                    .map_err(|error| invalid(&error.to_string()))?;
                super::historical_score_checks::validate_inputs(
                    &tx, &draft.object_id, draft.base_revision, &exact, &checks,
                )?;
            }
        }
        let changed = tx.execute(
            "INSERT INTO edit_draft (id,object_type,object_id,base_revision,format_version,payload_json,sequence,state)
             VALUES (?1,?2,?3,?4,1,?5,?6,'active')
             ON CONFLICT(id) DO UPDATE SET payload_json=excluded.payload_json,sequence=excluded.sequence,
                 base_revision=excluded.base_revision,edited_at=CURRENT_TIMESTAMP,saved_at=CURRENT_TIMESTAMP
             WHERE edit_draft.state='active' AND excluded.sequence>edit_draft.sequence
                 AND edit_draft.object_type=excluded.object_type AND edit_draft.object_id=excluded.object_id
                 AND json_extract(edit_draft.payload_json,'$.exact_composition_version')
                     IS json_extract(excluded.payload_json,'$.exact_composition_version')
                 AND (json_extract(edit_draft.payload_json,'$.content.schema_version') IS NOT 3
                    OR json_extract(excluded.payload_json,'$.content.schema_version') IS 3)",
            params![draft.token.id, draft.object_type, draft.object_id, draft.base_revision, json, draft.token.sequence],
        )?;
        if changed > 0 {
            tx.execute(
                "DELETE FROM draft_attachment WHERE draft_id=?1",
                [&draft.token.id],
            )?;
            for id in &attachments {
                tx.execute(
                    "INSERT INTO draft_attachment VALUES (?1,?2) ON CONFLICT DO NOTHING",
                    params![draft.token.id, id],
                )?;
            }
        }
        tx.commit()?;
        Ok(changed > 0)
    }

    pub fn drafts(&self) -> Result<Vec<DraftRecord>> {
        let mut statement = self.connection.prepare(
            "SELECT d.id,d.object_type,d.object_id,d.base_revision,d.saved_at,d.sequence,
              d.object_type='question' AND
              (d.base_revision IS NOT (SELECT id FROM current_question_revision r WHERE r.question_id=d.object_id)),
              json_extract(d.payload_json,'$.exact_composition_version')
             FROM edit_draft d WHERE d.state='active' ORDER BY d.saved_at DESC,d.rowid DESC",
        )?;
        let rows = statement.query_map([], |r| {
            Ok(DraftRecord {
                id: r.get(0)?,
                object_type: r.get(1)?,
                object_id: r.get(2)?,
                base_revision: r.get(3)?,
                saved_at: r.get(4)?,
                sequence: r.get(5)?,
                conflict: r.get(6)?,
                exact_composition_version: r.get(7)?,
            })
        })?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    pub fn draft_payload(&self, id: &str) -> Result<Value> {
        let payload: String = self.connection.query_row(
            "SELECT payload_json FROM edit_draft WHERE id=?1 AND state='active'",
            [id],
            |r| r.get(0),
        )?;
        let mut query = self
            .connection
            .prepare("SELECT attachment_id FROM draft_attachment WHERE draft_id=?1")?;
        let attachments = query.query_map([id], |r| r.get::<_, String>(0))?
            .collect::<rusqlite::Result<std::collections::BTreeSet<_>>>()?;
        for value in &attachments {
            self.read_attachment(value, None)?;
        }
        let data: Value =
            serde_json::from_str(&payload).map_err(|_| invalid("草稿 JSON 无法读取。"))?;
        if data.get("exact_composition_version").is_some() {
            self.require_exact_schema()?;
            let exact = serde_json::from_value(data.clone()).map_err(|error| invalid(&error.to_string()))?;
            verify_composition_resources(&self.connection, &self.attachment_store, &exact, attachments)?;
        }
        if let Some(file) = data
            .pointer("/screenshot/link/file_id")
            .and_then(Value::as_str)
        {
            self.paper_pdf(file)?;
        }
        Ok(data)
    }

    pub fn composition_draft_items(&self, draft: &PaperDraft) -> Result<Vec<PaperItem>> {
        let mut ids = Vec::new();
        let mut items = Vec::new();
        if let Some(parent) = &draft.previous_id {
            self.connection
                .query_row(
                    "SELECT 1 FROM composition WHERE id=?1",
                    [parent],
                    |_| Ok(()),
                )?;
        }
        let mut previous_group = 0;
        for item in &draft.items {
            let question = self.select_paper_question(item.revision_id, &ids)?;
            let group = super::paper_composition::validate_item(
                &question.revision,
                &item.points,
                &draft.settings,
            )?;
            if group < previous_group {
                return Err(invalid("组卷草稿题序与分组不一致。"));
            }
            previous_group = group;
            ids.push(item.revision_id);
            items.push(PaperItem {
                question,
                points: item.points.clone(),
            });
        }
        Ok(items)
    }

    pub fn discard_draft(&mut self, token: &DraftToken, kind: &str, target: &str) -> Result<()> {
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        close_draft(&tx, token, kind, target)?;
        tx.commit()?;
        Ok(())
    }
}

fn verify_composition_resources(
    db: &Connection,
    store: &super::attachments::AttachmentStore,
    payload: &ExactCompositionPayload,
    attachments: std::collections::BTreeSet<String>,
) -> Result<()> {
    let (resources, expected) = draft_resources(db, store, payload)?;
    if payload.resources.as_ref() != Some(&resources)
        || attachments != expected.into_iter().collect()
    {
        return Err(invalid("精确组卷草稿的固定修订或来源资源已经改变。"));
    }
    Ok(())
}

pub(super) fn close_exact_composition_draft(
    db: &Connection,
    store: &super::attachments::AttachmentStore,
    token: &DraftToken,
    draft: &ExactPaperDraft,
) -> Result<Vec<DraftResource>> {
    validate_token(token)?;
    let json: String = db.query_row(
        "SELECT payload_json FROM edit_draft
         WHERE id=?1 AND sequence=?2 AND object_type='composition' AND object_id=?1 AND state='active'",
        params![token.id, token.sequence], |row| row.get(0),
    ).optional()?.ok_or_else(|| invalid("精确组卷草稿已改变或关闭，请重新打开。"))?;
    let payload: ExactCompositionPayload = serde_json::from_str(&json)
        .map_err(|_| invalid("提交令牌须对应精确组卷草稿。"))?;
    if &payload.draft != draft {
        return Err(invalid("正式组卷与已保存草稿不一致。"));
    }
    let mut statement = db.prepare("SELECT attachment_id FROM draft_attachment WHERE draft_id=?1")?;
    let attachments = statement.query_map([&token.id], |row| row.get::<_, String>(0))?
        .collect::<rusqlite::Result<_>>()?;
    verify_composition_resources(db, store, &payload, attachments)?;
    close_draft(db, token, "composition", &token.id)?;
    Ok(payload.resources.expect("verified composition resources"))
}

pub(super) fn close_legacy_composition_draft(db: &Connection, token: &DraftToken) -> Result<()> {
    let exact: bool = db.query_row(
        "SELECT EXISTS(SELECT 1 FROM edit_draft WHERE id=?1
         AND json_type(payload_json,'$.exact_composition_version') IS NOT NULL)",
        [&token.id], |row| row.get(0),
    )?;
    if exact {
        return Err(invalid("请使用精确组卷提交此草稿。"));
    }
    close_draft(db, token, "composition", &token.id)
}

pub(super) fn close_legacy_question_draft(
    db: &Connection,
    token: &DraftToken,
    question: &str,
) -> Result<()> {
    validate_token(token)?;
    let exact: bool = db.query_row(
        "SELECT EXISTS(SELECT 1 FROM edit_draft WHERE id=?1 AND state='active'
             AND json_extract(payload_json,'$.content.schema_version')=3)",
        [&token.id],
        |row| row.get(0),
    )?;
    if exact {
        return Err(invalid("请使用精确编辑提交此草稿。"));
    }
    close_draft(db, token, "question", question)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ExactDraftPayload {
    content: super::ExactRevisionContent,
    new_subject: Option<String>,
    source: Option<super::RegionLink>,
    #[serde(default)]
    historical_checks: Vec<super::HistoricalCheckInput>,
    #[serde(default)]
    retain_historical_sources: bool,
}

pub(super) fn close_exact_question_draft(
    db: &Connection,
    token: &DraftToken,
    question: &str,
    base: Option<i64>,
    subject: Option<&str>,
    source: Option<&super::RegionLink>,
    content: &super::ExactRevisionContent,
    historical_checks: &[super::HistoricalCheckInput],
    retain_historical_sources: bool,
) -> Result<()> {
    validate_token(token)?;
    let saved = db.query_row(
        "SELECT payload_json FROM edit_draft
         WHERE id=?1 AND sequence=?2 AND object_type='question' AND object_id=?3
           AND state='active' AND base_revision IS ?4",
        params![token.id, token.sequence, question, base],
        |row| row.get::<_, String>(0),
    ).optional()?.and_then(|json| serde_json::from_str::<ExactDraftPayload>(&json).ok());
    if !saved.is_some_and(|payload| {
        &payload.content == content && payload.new_subject.as_deref() == subject
            && payload.source.as_ref() == source && payload.historical_checks == historical_checks
            && payload.retain_historical_sources == retain_historical_sources
    }) {
        return Err(invalid("精确草稿已改变，请重新打开并保存。"));
    }
    let mut statement = db.prepare("SELECT attachment_id FROM draft_attachment WHERE draft_id=?1")?;
    let actual = statement.query_map([&token.id], |row| row.get::<_, String>(0))?
        .collect::<rusqlite::Result<std::collections::BTreeSet<_>>>()?;
    let expected = content.attachments.iter().map(|attachment| attachment.id.clone()).collect();
    if actual != expected {
        return Err(invalid("精确草稿的附件登记与提交内容不一致。"));
    }
    close_draft(db, token, "question", question)
}

pub(super) fn close_draft(
    db: &Connection,
    token: &DraftToken,
    kind: &str,
    target: &str,
) -> Result<()> {
    validate_token(token)?;
    let current: Option<(i64, String, String, String)> = db
        .query_row(
            "SELECT sequence,object_type,object_id,state FROM edit_draft WHERE id=?1",
            [&token.id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
        )
        .optional()?;
    if let Some((sequence, object_type, object_id, state)) = current {
        if sequence > token.sequence
            || object_type != kind
            || object_id != target
            || state == "closed"
        {
            return Err(invalid("草稿已在其他操作中更新或关闭，请重新打开。"));
        }
    }
    db.execute(
        "INSERT INTO edit_draft(id,object_type,object_id,format_version,payload_json,sequence,state)
         VALUES (?1,?2,?3,1,'{}',?4,'closed')
         ON CONFLICT(id) DO UPDATE SET payload_json='{}',base_revision=NULL,sequence=excluded.sequence,state='closed'",
        params![token.id,kind,target,token.sequence],
    )?;
    db.execute(
        "DELETE FROM draft_attachment WHERE draft_id=?1",
        [&token.id],
    )?;
    Ok(())
}

fn validate_token(token: &DraftToken) -> Result<()> {
    if token.id.len() != 36
        || !token
            .id
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit() || byte == b'-')
        || !(1..=9_007_199_254_740_991).contains(&token.sequence)
    {
        return Err(invalid("草稿操作标识无效。"));
    }
    Ok(())
}

fn invalid(message: &str) -> DbError {
    DbError::new(ErrorKind::Conflict, message)
}
