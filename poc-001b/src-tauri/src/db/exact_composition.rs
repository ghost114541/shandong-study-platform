use super::{
    attachments::AttachmentStore,
    exact_score::{EffectiveScore, ItemUnits, OriginalScore, MAX_PAPER_ITEMS, MAX_PAPER_UNITS},
    paper_composition::{decode, header, json, validate_settings, HEADER},
    paper_files::read_registered_pdf,
    score_sources::{read_exact_revision, BoundSource},
    Database, DbError, ErrorKind, ExactRevisionContent, Location, PaperHeader, PaperSettings,
    Result, Revision, EXACT_CONTENT_VERSION,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, HashSet};

const SNAPSHOT_VERSION: u8 = 2;

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ExactPaperMode {
    Original,
    Custom,
    Practice,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct CustomPoints {
    score_units: ItemUnits,
    #[serde(default)]
    part_scores: Vec<ItemUnits>,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ExactPaperSelection {
    revision_id: i64,
    group: String,
    custom: Option<CustomPoints>,
}

#[derive(Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ExactPaperDraft {
    title: String,
    previous_id: Option<String>,
    settings: PaperSettings,
    mode: ExactPaperMode,
    items: Vec<ExactPaperSelection>,
}

pub(super) const DRAFT_VERSION: u8 = 1;

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct ExactDraftPayload {
    pub exact_composition_version: u8,
    pub draft: ExactPaperDraft,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub resources: Option<Vec<DraftResource>>,
}

impl ExactPaperDraft {
    pub(super) fn removes_entered_scores(&self, previous: &Self) -> bool {
        if self.mode != ExactPaperMode::Custom || previous.mode != ExactPaperMode::Custom {
            return false;
        }
        let scored: HashSet<_> = previous.items.iter().filter(|item| item.custom.is_some())
            .map(|item| item.revision_id).collect();
        self.items.iter().any(|item| item.custom.is_none() && scored.contains(&item.revision_id))
    }
}

#[derive(Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct DraftResource {
    revision_id: i64,
    revision_sha256: String,
    sources: Vec<BoundSource>,
    locations: Vec<FixedLocation>,
}

pub(super) fn draft_resources(
    db: &Connection,
    store: &AttachmentStore,
    payload: &ExactDraftPayload,
) -> Result<(Vec<DraftResource>, Vec<String>)> {
    if payload.exact_composition_version != DRAFT_VERSION {
        return Err(invalid("不支持此精确组卷草稿版本。"));
    }
    let items = prepare_items(db, store, &payload.draft, true, payload.resources.as_deref().unwrap_or_default())?;
    let mut attachments = std::collections::BTreeSet::new();
    let mut bindings = Vec::new();
    for item in items {
        attachments.extend(item.content.attachments.iter().map(|attachment| attachment.id.clone()));
        bindings.push(DraftResource {
            revision_id: item.revision_id(),
            revision_sha256: item.fixed.revision_sha256,
            sources: item.score_sources,
            locations: item.fixed.locations,
        });
    }
    Ok((bindings, attachments.into_iter().collect()))
}

#[derive(Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
struct Configuration {
    snapshot_version: u8,
    settings: PaperSettings,
    mode: ExactPaperMode,
    total_units: Option<i64>,
}

#[derive(Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
struct FixedLocation {
    location: Location,
    sha256: String,
}

#[derive(Debug, Deserialize, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
struct FixedPoints {
    selection: ExactPaperSelection,
    subject: String,
    revision_sha256: String,
    score: Option<EffectiveScore>,
    part_scores: Vec<Option<ItemUnits>>,
    locations: Vec<FixedLocation>,
}

#[derive(Debug, Serialize)]
pub struct ExactPaperItem {
    #[serde(flatten)]
    fixed: FixedPoints,
    pub question_id: String,
    pub content: ExactRevisionContent,
    pub score_sources: Vec<BoundSource>,
}

impl ExactPaperItem {
    pub fn revision_id(&self) -> i64 {
        self.fixed.selection.revision_id
    }
    pub fn subject(&self) -> &str {
        &self.fixed.subject
    }
    pub fn group(&self) -> &str {
        &self.fixed.selection.group
    }
    pub fn units(&self) -> Option<ItemUnits> {
        self.fixed.score.map(score_units)
    }
    pub fn part_scores(&self) -> &[Option<ItemUnits>] {
        &self.fixed.part_scores
    }
}

#[derive(Debug, Serialize)]
pub struct SavedExactPaper {
    pub header: PaperHeader,
    #[serde(flatten)]
    config: Configuration,
    pub items: Vec<ExactPaperItem>,
}

impl SavedExactPaper {
    pub fn mode(&self) -> ExactPaperMode {
        self.config.mode
    }
    pub fn settings(&self) -> &PaperSettings {
        &self.config.settings
    }
    pub fn total_units(&self) -> Option<i64> {
        self.config.total_units
    }

    pub fn identity(&self) -> Result<String> {
        let bytes = serde_json::to_vec(self).map_err(|error| invalid(error.to_string()))?;
        Ok(URL_SAFE_NO_PAD.encode(Sha256::digest(bytes)))
    }
}

fn invalid(message: impl Into<String>) -> DbError {
    DbError::new(ErrorKind::InvalidContent, message)
}

fn corrupt() -> DbError {
    DbError::new(ErrorKind::Integrity, "精确组卷固定快照不完整或校验失败。")
}

fn score_units(score: EffectiveScore) -> ItemUnits {
    match score {
        EffectiveScore::Original { score_units }
        | EffectiveScore::DerivedFromParts { score_units }
        | EffectiveScore::Custom { score_units } => score_units,
    }
}

fn project_legacy(content: super::RevisionContent) -> ExactRevisionContent {
    ExactRevisionContent {
        schema_version: EXACT_CONTENT_VERSION,
        question_type: content.question_type,
        original_score: OriginalScore::from_legacy(content.score),
        stem: content.stem,
        answer: content.answer,
        analysis: content.analysis,
        parts_cover_total: false,
        unmapped_scores: Vec::new(),
        attachments: content.attachments,
        parts: content
            .parts
            .into_iter()
            .map(|part| super::content::ExactPartContent {
                id: part.id,
                original_score: OriginalScore::from_legacy(part.score),
                prompt: part.prompt,
                answer: part.answer,
                analysis: part.analysis,
            })
            .collect(),
    }
}

fn load_question(
    db: &Connection,
    store: &AttachmentStore,
    revision_id: i64,
) -> Result<(
    String,
    String,
    String,
    ExactRevisionContent,
    Vec<BoundSource>,
)> {
    let (row, subject, digest) = db.query_row(
        "SELECT r.id, r.question_id, r.base_revision_id, r.scope, r.content_version, r.content_json, s.name
         FROM question_revision r JOIN question q ON q.id=r.question_id JOIN subject s ON s.id=q.subject_id
         WHERE r.id=?1", [revision_id], |row| {
            let bytes: String = row.get(5)?;
            Ok((Revision::read_row(row)?, row.get::<_, String>(6)?, URL_SAFE_NO_PAD.encode(Sha256::digest(bytes))))
        },
    ).optional()?.ok_or_else(|| DbError::new(ErrorKind::Missing, format!("找不到固定修订 {revision_id}。")))?;
    let (question_id, content, sources) = if row.4 == i64::from(EXACT_CONTENT_VERSION) {
        let exact = read_exact_revision(db, store, revision_id)?;
        (exact.question_id, exact.content, exact.source_snapshot)
    } else {
        let revision = Revision::decode(row)?;
        (
            revision.question_id,
            project_legacy(revision.content),
            Vec::new(),
        )
    };
    for attachment in &content.attachments {
        let linked: bool = db.query_row(
            "SELECT EXISTS(SELECT 1 FROM revision_attachment WHERE revision_id=?1 AND attachment_id=?2)",
            params![revision_id, attachment.id], |row| row.get(0),
        )?;
        if !linked {
            return Err(corrupt());
        }
        store.verify_declaration(db, attachment)?;
    }
    Ok((question_id, subject, digest, content, sources))
}

fn checked_points(
    mode: ExactPaperMode,
    item: &ExactPaperSelection,
    content: &ExactRevisionContent,
) -> Result<(Option<EffectiveScore>, Vec<Option<ItemUnits>>)> {
    match (mode, &item.custom) {
        (ExactPaperMode::Original, None) => Ok((
            content.effective_original_total()?,
            content
                .parts
                .iter()
                .map(|part| part.original_score.known_units())
                .collect(),
        )),
        (ExactPaperMode::Practice, None) => Ok((None, vec![None; content.parts.len()])),
        (ExactPaperMode::Custom, Some(points)) => {
            if points.part_scores.is_empty() {
                return Ok((
                    Some(EffectiveScore::Custom {
                        score_units: points.score_units,
                    }),
                    vec![None; content.parts.len()],
                ));
            }
            if points.part_scores.len() != content.parts.len()
                || points
                    .part_scores
                    .iter()
                    .copied()
                    .map(i64::from)
                    .sum::<i64>()
                    != i64::from(points.score_units)
            {
                return Err(invalid("请核对自定义小问的数量和总分。"));
            }
            Ok((
                Some(EffectiveScore::Custom {
                    score_units: points.score_units,
                }),
                points.part_scores.iter().copied().map(Some).collect(),
            ))
        }
        _ => Err(invalid("所有固定试题的赋分必须符合所选组卷模式。")),
    }
}

fn total(mode: ExactPaperMode, items: &[ExactPaperItem]) -> Result<Option<i64>> {
    if mode == ExactPaperMode::Practice {
        return Ok(None);
    }
    let mut sum = 0;
    let mut all_known = true;
    for item in items {
        if let Some(units) = item.units() {
            sum += i64::from(units);
        } else {
            all_known = false;
        }
    }
    if sum > MAX_PAPER_UNITS {
        return Err(invalid("全卷已知分值超过 100000 分。"));
    }
    Ok(all_known.then_some(sum))
}

fn location_digests(
    db: &Connection,
    store: &AttachmentStore,
    locations: impl IntoIterator<Item = Location>,
) -> Result<Vec<FixedLocation>> {
    let mut files = BTreeMap::new();
    locations
        .into_iter()
        .map(|location| {
            let file = match files.entry(location.file_id.clone()) {
                std::collections::btree_map::Entry::Occupied(entry) => entry.into_mut(),
                std::collections::btree_map::Entry::Vacant(entry) => {
                    let (file, _) = read_registered_pdf(db, store, &location.file_id)?;
                    entry.insert(file)
                }
            };
            let [x0, y0, x1, y1] = location.region.rect;
            if file.paper_id != location.paper_id
                || file.role != "original"
                || location.region.page_index >= file.page_count
                || location.ordinal >= 64
                || location.source_key.trim().is_empty()
                || !(0.0 <= x0 && x0 < x1 && x1 <= 1.0 && 0.0 <= y0 && y0 < y1 && y1 <= 1.0)
            {
                return Err(corrupt());
            }
            Ok(FixedLocation {
                location,
                sha256: file.sha256.clone(),
            })
        })
        .collect()
}

fn group_order(
    settings: &PaperSettings,
    selection: &ExactPaperSelection,
    previous: usize,
) -> Result<usize> {
    settings
        .groups
        .iter()
        .position(|group| group == &selection.group)
        .filter(|&group| group >= previous)
        .ok_or_else(|| invalid("组卷题目顺序与分组设置不符。"))
}

fn prepare_items(
    db: &Connection,
    store: &AttachmentStore,
    draft: &ExactPaperDraft,
    editing: bool,
    frozen: &[DraftResource],
) -> Result<Vec<ExactPaperItem>> {
    let title = draft.title.trim();
    validate_settings(if editing && title.is_empty() { "草稿" } else { title }, &draft.settings)?;
    if draft.items.len() > MAX_PAPER_ITEMS || (!editing && draft.items.is_empty()) {
        return Err(invalid("每份组卷须包含 1 至 500 道题。"));
    }
    if let Some(parent) = &draft.previous_id {
        let exists: bool = db.query_row(
            "SELECT EXISTS(SELECT 1 FROM composition WHERE id=?1)",
            [parent], |row| row.get(0),
        )?;
        if !exists {
            return Err(invalid("找不到前一份组卷。"));
        }
    }
    let mut items = Vec::with_capacity(draft.items.len());
    let mut logical_ids = HashSet::new();
    let mut previous_group = 0;
    for selection in &draft.items {
        previous_group = group_order(&draft.settings, selection, previous_group)?;
        let (question_id, subject, revision_sha256, content, score_sources) =
            load_question(db, store, selection.revision_id)?;
        let logical: String = db.query_row(
            "SELECT id.logical_id FROM question_identity id
            WHERE id.original_id=?1 AND NOT EXISTS
              (SELECT 1 FROM trash_item t WHERE t.target_id=id.logical_id
                AND t.resource_type='question' AND t.restored_at IS NULL)",
            [&question_id],
            |row| row.get(0),
        )?;
        if !logical_ids.insert(logical) {
            return Err(invalid("组卷包含重复逻辑题。"));
        }
        let (score, part_scores) = if editing && draft.mode == ExactPaperMode::Custom && selection.custom.is_none() {
            (None, vec![None; content.parts.len()])
        } else {
            checked_points(draft.mode, selection, &content)?
        };
        let locations = if let Some(binding) = frozen.iter().find(|item| item.revision_id == selection.revision_id) {
            let checked = location_digests(db, store, binding.locations.iter().map(|item| item.location.clone()))?;
            if binding.revision_sha256 != revision_sha256 || binding.sources != score_sources
                || binding.locations != checked
            {
                return Err(invalid("精确组卷草稿的固定修订或来源资源已经改变。"));
            }
            checked
        } else {
            location_digests(db, store, super::paper_files::pdf_locations(db, None, Some(&question_id))?)?
        };
        let fixed = FixedPoints {
            selection: selection.clone(),
            subject,
            revision_sha256,
            score,
            part_scores,
            locations,
        };
        items.push(ExactPaperItem {
            fixed,
            question_id,
            content,
            score_sources,
        });
    }
    total(draft.mode, &items)?;
    Ok(items)
}

impl Database {
    pub(super) fn exact_single_paper(&self, revision_id: i64) -> Result<SavedExactPaper> {
        self.require_exact_schema()?;
        let (question_id, subject, revision_sha256, content, score_sources) =
            load_question(&self.connection, &self.attachment_store, revision_id)?;
        let settings = PaperSettings::default();
        let selection = ExactPaperSelection {
            revision_id,
            group: settings.groups[0].clone(),
            custom: None,
        };
        let mode = ExactPaperMode::Original;
        let (score, part_scores) = checked_points(mode, &selection, &content)?;
        let total_units = score.map(|value| i64::from(score_units(value)));
        Ok(SavedExactPaper {
            header: PaperHeader {
                id: format!("revision-{revision_id}"),
                title: "知卷试题".into(),
                created_at: String::new(),
                previous_id: None,
                legacy: false,
            },
            config: Configuration { snapshot_version: SNAPSHOT_VERSION, settings, mode, total_units },
            items: vec![ExactPaperItem {
                fixed: FixedPoints {
                    selection, subject, revision_sha256, score, part_scores, locations: Vec::new(),
                },
                question_id, content, score_sources,
            }],
        })
    }

    pub fn list_exact_papers(&self) -> Result<Vec<PaperHeader>> {
        let mut query = self.connection.prepare(&format!(
            "{HEADER} WHERE json_extract(settings_json,'$.snapshot_version')=?1 ORDER BY created_at DESC, rowid DESC"
        ))?;
        let rows = query
            .query_map([SNAPSHOT_VERSION], header)?
            .collect::<rusqlite::Result<_>>()?;
        Ok(rows)
    }

    pub fn save_exact_paper(&mut self, draft: ExactPaperDraft, token: Option<&super::DraftToken>) -> Result<SavedExactPaper> {
        self.write_exact(None, draft, token)
    }

    pub fn checked_exact_paper(&mut self, confirmation: Option<super::context::Confirmation>, draft: ExactPaperDraft, token: Option<&super::DraftToken>) -> Result<SavedExactPaper> {
        self.write_exact(Some(confirmation), draft, token)
    }

    fn write_exact(&mut self, check: Option<Option<super::context::Confirmation>>, draft: ExactPaperDraft, token: Option<&super::DraftToken>) -> Result<SavedExactPaper> {
        self.require_exact_schema()?;
        let tx = self
            .connection
            .transaction_with_behavior(TransactionBehavior::Immediate)?;
        if let Some(confirmation) = check {
            let ids = draft.items.iter().map(|x| x.revision_id).collect::<Vec<_>>();
            super::context::verify(&tx, &self.attachment_store, confirmation, "exact", &ids)?;
        }
        let id: String = tx.query_row("SELECT lower(hex(randomblob(16)))", [], |row| row.get(0))?;
        let resources = if let Some(token) = token {
            super::drafts::close_exact_composition_draft(&tx, &self.attachment_store, token, &draft)?
        } else {
            Vec::new()
        };
        let items = prepare_items(&tx, &self.attachment_store, &draft, false, &resources)?;
        let title = draft.title.trim();
        let config = Configuration {
            snapshot_version: SNAPSHOT_VERSION,
            settings: draft.settings,
            mode: draft.mode,
            total_units: total(draft.mode, &items)?,
        };
        tx.execute(
            "INSERT INTO composition(id,title,settings_json,previous_id,item_count) VALUES(?1,?2,?3,?4,?5)",
            params![id, title, json(&config)?, draft.previous_id, items.len() as i64],
        )?;
        for (index, item) in items.iter().enumerate() {
            tx.execute(
                "INSERT INTO composition_item(composition_id,position,question_id,revision_id,settings_json)
                 VALUES (?1,?2,?3,?4,?5)",
                params![id, index as i64 + 1, item.question_id, item.revision_id(), json(&item.fixed)?],
            )?;
        }
        let header = tx.query_row(&format!("{HEADER} WHERE id=?1"), [&id], header)?;
        tx.commit()?;
        Ok(SavedExactPaper {
            header,
            config,
            items,
        })
    }

    pub(super) fn is_exact_paper(&self, id: &str) -> Result<bool> {
        Ok(self.connection.query_row(
            "SELECT json_type(settings_json,'$.snapshot_version') IS NOT NULL FROM composition WHERE id=?1",
            [id], |row| row.get(0),
        ).optional()?.unwrap_or(false))
    }

    pub fn load_exact_paper(&self, id: &str) -> Result<SavedExactPaper> {
        self.require_exact_schema()?;
        let tx = self.connection.unchecked_transaction()?;
        let header = tx.query_row(&format!("{HEADER} WHERE id=?1"), [id], header)?;
        let (config, count): (String, i64) = tx.query_row(
            "SELECT settings_json,item_count FROM composition WHERE id=?1",
            [id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        let count = usize::try_from(count).map_err(|_| corrupt())?;
        let config: Configuration = decode(&config)?;
        if config.snapshot_version != SNAPSHOT_VERSION || !(1..=MAX_PAPER_ITEMS).contains(&count) {
            return Err(corrupt());
        }
        validate_settings(&header.title, &config.settings)?;
        let items = {
            let mut query = tx.prepare(
                "SELECT position,question_id,revision_id,settings_json FROM composition_item WHERE composition_id=?1 ORDER BY position"
            )?;
            let mut rows = query.query([id])?;
            let mut items = Vec::new();
            let mut previous_group = 0;
            while let Some(row) = rows.next()? {
                let (position, question, revision_id, data): (i64, String, i64, String) =
                    (row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?);
                let mut fixed: FixedPoints = decode(&data)?;
                if position != items.len() as i64 + 1
                    || position > count as i64
                    || fixed.selection.revision_id != revision_id
                {
                    return Err(corrupt());
                }
                previous_group = group_order(&config.settings, &fixed.selection, previous_group)?;
                let (question_id, _, digest, content, score_sources) =
                    load_question(&tx, &self.attachment_store, revision_id)?;
                if question != question_id
                    || fixed.revision_sha256 != digest
                    || checked_points(config.mode, &fixed.selection, &content)?
                        != (fixed.score, fixed.part_scores.clone())
                {
                    return Err(corrupt());
                }
                let locations = std::mem::take(&mut fixed.locations);
                let registered = location_digests(
                    &tx,
                    &self.attachment_store,
                    locations.iter().map(|item| item.location.clone()),
                )?;
                if registered != locations {
                    return Err(corrupt());
                }
                fixed.locations = locations;
                items.push(ExactPaperItem {
                    fixed,
                    question_id,
                    content,
                    score_sources,
                });
            }
            items
        };
        if items.len() != count || total(config.mode, &items)? != config.total_units {
            return Err(corrupt());
        }
        tx.commit()?;
        Ok(SavedExactPaper {
            header,
            config,
            items,
        })
    }
}
