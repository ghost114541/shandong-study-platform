use super::{
    attachments::validate_image, content::has_content, Attachment, Database, DbError, ErrorKind,
    exact_score::format_score, ExactPaperMode, PaperHeader, PaperItem, PaperPoints, PaperSettings,
    Result, SavedExactPaper, SavedPaper,
};
use base64::{
    engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD},
    Engine,
};
use serde::{Deserialize, Serialize};
use rusqlite::OptionalExtension;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    io::Cursor,
};

#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "snake_case")]
enum Mode {
    Paper,
    Answers,
}

#[derive(Serialize)]
struct PrintPart {
    id: String,
    score: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    context: Option<Value>,
    main: Option<Value>,
    analysis: Option<Value>,
}

#[derive(Serialize)]
struct PrintEntry {
    revision_id: i64,
    subject: String,
    group: String,
    score: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    context: Option<Value>,
    main: Option<Value>,
    analysis: Option<Value>,
    parts: Vec<PrintPart>,
    attachments: Vec<Attachment>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    unmapped: Vec<(String, i64)>,
}

impl PrintEntry {
    fn bind_attachments(&mut self, attachments: &[Attachment]) {
        let wanted: BTreeSet<_> = self.documents().flat_map(images)
            .filter_map(|src| src.strip_prefix("attachment:")).collect();
        self.attachments = attachments.iter().filter(|item| wanted.contains(item.id.as_str())).cloned().collect();
    }

    fn documents(&self) -> impl Iterator<Item = &Value> {
        self.context.iter().chain(self.main.iter()).chain(self.analysis.iter()).chain(
            self.parts
                .iter()
                .flat_map(|part| part.context.iter().chain(part.main.iter()).chain(part.analysis.iter())),
        )
    }
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ConfirmedScore {
    revision_id: i64,
    score: u32,
    part_scores: Vec<u32>,
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ScoreConfirmation {
    paper_id: String,
    identity: String,
    total: u64,
    entries: Vec<ConfirmedScore>,
}

#[derive(Deserialize)]
#[serde(tag = "mode", rename_all = "snake_case", deny_unknown_fields)]
pub enum PrintScoring {
    Practice,
    CustomPair { confirmation: ScoreConfirmation },
    ExactPair { confirmation: ExactScoreConfirmation },
}

#[derive(Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ExactScoreConfirmation {
    pub paper_id: String,
    pub identity: String,
    pub mode: ExactPaperMode,
    pub total_units: i64,
}

#[derive(Serialize)]
pub struct CompositionPrintSnapshot {
    pub id: String,
    pub previous_id: Option<String>,
    title: String,
    settings: PaperSettings,
    mode: Mode,
    pub custom_scoring: bool,
    pub identity: String,
    entries: Vec<PrintEntry>,
    #[serde(skip_serializing_if = "Option::is_none")]
    exact_mode: Option<ExactPaperMode>,
    #[serde(skip_serializing_if = "Option::is_none")]
    total_units: Option<i64>,
}

#[derive(Serialize)]
pub struct PrintPair {
    pub identity: String,
    pub paper: CompositionPrintSnapshot,
    pub answers: CompositionPrintSnapshot,
}

pub struct PreparedPrint<T> {
    pub snapshot: T,
    pub images: BTreeMap<String, String>,
    pub warnings: Vec<String>,
}

impl CompositionPrintSnapshot {
    pub fn manifest(&self) -> Vec<(&str, i64, Option<u32>, Vec<(&str, Option<u32>)>)> {
        self.entries
            .iter()
            .map(|entry| {
                (
                    entry.group.as_str(),
                    entry.revision_id,
                    entry.score,
                    entry.parts.iter().map(|part| (part.id.as_str(), part.score)).collect(),
                )
            })
            .collect()
    }

    pub fn mode(&self) -> &'static str {
        match self.mode {
            Mode::Paper => "paper",
            Mode::Answers => "answers",
        }
    }

    pub fn image_count(&self) -> usize {
        self.entries
            .iter()
            .flat_map(PrintEntry::documents)
            .flat_map(images)
            .count()
    }

    pub fn attachment_ids(&self) -> BTreeSet<&str> {
        self.entries
            .iter()
            .flat_map(|entry| entry.attachments.iter().map(|item| item.id.as_str()))
            .collect()
    }

    pub fn visible_score_labels(&self) -> Vec<String> {
        let label = match self.exact_mode {
            Some(ExactPaperMode::Original) => "原卷计分",
            Some(ExactPaperMode::Custom) => "自定义计分",
            None if self.custom_scoring => "自定义计分",
            _ => return Vec::new(),
        };
        let score = |value: u32| {
            if self.exact_mode.is_some() { format_score(i64::from(value)) } else { value.to_string() }
        };
        let total = if self.exact_mode.is_some() {
            self.total_units.map(|units| format!(" {} 分", format_score(units))).unwrap_or_else(|| "未知".into())
        } else {
            let total: u64 = self.entries.iter().filter_map(|entry| entry.score).map(u64::from).sum();
            format!(" {total} 分")
        };
        let mut labels = vec![format!("{label} · 总分{total}")];
        for entry in &self.entries {
            labels.push(entry.score.map(|value| format!("（{} 分）", score(value))).unwrap_or_else(|| "（分值未知）".into()));
            labels.extend(entry.parts.iter().map(|part| part.score.map(|value| format!("{} 分", score(value)))
                .unwrap_or_else(|| if self.custom_scoring { "未单独赋分" } else { "分值未知" }.into())));
            labels.extend(entry.unmapped.iter().map(|(name, units)| format!("{name} · {} 分（未计入小问合计）", format_score(*units))));
        }
        labels
    }

    fn from_exact(paper: &SavedExactPaper, mode: Mode) -> Result<Self> {
        let answers = matches!(mode, Mode::Answers);
        let optional = |doc: &Option<Value>| doc.as_ref().filter(|doc| has_content(doc)).cloned();
        let units = |value| i64::from(value) as u32;
        let entries = paper.items.iter().map(|item| {
            let content = &item.content;
            let mut entry = PrintEntry {
                revision_id: item.revision_id(),
                subject: item.subject().into(),
                group: item.group().into(),
                score: item.units().map(units),
                context: answers.then(|| content.stem.clone()),
                main: if answers { optional(&content.answer) } else { Some(content.stem.clone()) },
                analysis: answers.then(|| optional(&content.analysis)).flatten(),
                parts: content.parts.iter().zip(item.part_scores()).map(|(part, score)| PrintPart {
                    id: part.id.clone(),
                    score: score.map(units),
                    context: answers.then(|| part.prompt.clone()),
                    main: if answers { optional(&part.answer) } else { Some(part.prompt.clone()) },
                    analysis: answers.then(|| optional(&part.analysis)).flatten(),
                }).collect(),
                attachments: Vec::new(),
                unmapped: if paper.mode() == ExactPaperMode::Original {
                    content.unmapped_scores.iter().filter_map(|item| item.original_score.known_units()
                        .map(|score| (item.label.clone(), i64::from(score)))).collect()
                } else { Vec::new() },
            };
            entry.bind_attachments(&content.attachments);
            entry
        }).collect();
        Self {
            id: paper.header.id.clone(),
            previous_id: paper.header.previous_id.clone(),
            title: paper.header.title.clone(),
            settings: paper.settings().clone(),
            mode,
            custom_scoring: paper.mode() == ExactPaperMode::Custom,
            identity: String::new(),
            entries,
            exact_mode: Some(paper.mode()),
            total_units: paper.total_units(),
        }.with_identity()
    }

    fn from_paper(paper: &SavedPaper, mode: Mode, custom_scoring: bool) -> Result<Self> {
        let mut entries = Vec::with_capacity(paper.items.len());
        for item in &paper.items {
            let content = &item.question.revision.content;
            let answers = matches!(mode, Mode::Answers);
            let optional =
                |doc: &Option<Value>| doc.as_ref().filter(|doc| has_content(doc)).cloned();
            let mut entry = PrintEntry {
                revision_id: item.question.revision.id,
                subject: item.question.subject.clone(),
                group: item.points.group.clone(),
                score: Some(item.points.score),
                context: answers.then(|| content.stem.clone()),
                main: if answers {
                    optional(&content.answer)
                } else {
                    Some(content.stem.clone())
                },
                analysis: answers.then(|| optional(&content.analysis)).flatten(),
                parts: content
                    .parts
                    .iter()
                    .zip(&item.points.part_scores)
                    .map(|(part, &score)| PrintPart {
                        id: part.id.clone(),
                        score: Some(score),
                        context: answers.then(|| part.prompt.clone()),
                        main: if answers {
                            optional(&part.answer)
                        } else {
                            Some(part.prompt.clone())
                        },
                        analysis: answers.then(|| optional(&part.analysis)).flatten(),
                    })
                    .collect(),
                attachments: Vec::new(),
                unmapped: Vec::new(),
            };
            entry.bind_attachments(&content.attachments);
            entries.push(entry);
        }
        Self {
            id: paper.header.id.clone(),
            previous_id: paper.header.previous_id.clone(),
            title: paper.header.title.clone(),
            settings: paper.settings.clone(),
            mode,
            custom_scoring,
            identity: String::new(),
            entries,
            exact_mode: None,
            total_units: None,
        }.with_identity()
    }

    fn with_identity(mut self) -> Result<Self> {
        // Hash the versioned canonical Rust serialization with an empty identity field.
        let mut digest = Sha256::new();
        digest.update(b"knowpaper-composition-print-v2\0");
        serde_json::to_writer(DigestWriter(&mut digest), &self)
            .map_err(|error| DbError::new(ErrorKind::Integrity, error.to_string()))?;
        self.identity = URL_SAFE_NO_PAD.encode(digest.finalize());
        Ok(self)
    }
}

struct DigestWriter<'a>(&'a mut Sha256);

impl std::io::Write for DigestWriter<'_> {
    fn write(&mut self, bytes: &[u8]) -> std::io::Result<usize> {
        self.0.update(bytes);
        Ok(bytes.len())
    }

    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

fn images(doc: &Value) -> impl Iterator<Item = &str> {
    doc["content"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|block| block["type"] == "image")
        .filter_map(|block| block["attrs"]["src"].as_str())
}

impl PrintPair {
    fn from_saved(saved: &SavedPaper, custom_scoring: bool) -> Result<Self> {
        let paper = CompositionPrintSnapshot::from_paper(saved, Mode::Paper, custom_scoring)?;
        let answers = CompositionPrintSnapshot::from_paper(saved, Mode::Answers, custom_scoring)?;
        let identity = URL_SAFE_NO_PAD.encode(Sha256::digest(format!(
            "{}:{}",
            paper.identity, answers.identity
        )));
        Ok(Self {
            identity,
            paper,
            answers,
        })
    }

    fn from_exact(saved: &SavedExactPaper) -> Result<Self> {
        let paper = CompositionPrintSnapshot::from_exact(saved, Mode::Paper)?;
        let answers = CompositionPrintSnapshot::from_exact(saved, Mode::Answers)?;
        let identity = saved.identity()?;
        Ok(Self { identity, paper, answers })
    }

    pub fn score_confirmation(&self) -> Result<ScoreConfirmation> {
        if self.paper.exact_mode.is_some() {
            return Err(DbError::new(ErrorKind::InvalidContent, "精确组卷须确认精确计分快照。"));
        }
        let entries: Vec<_> = self
            .paper
            .entries
            .iter()
            .map(|entry| ConfirmedScore {
                revision_id: entry.revision_id,
                score: entry.score.unwrap_or_default(),
                part_scores: entry.parts.iter().map(|part| part.score.unwrap_or_default()).collect(),
            })
            .collect();
        let total = entries
            .iter()
            .try_fold(0_u64, |sum, entry| sum.checked_add(u64::from(entry.score)))
            .ok_or_else(|| DbError::new(ErrorKind::InvalidContent, "全卷分值超出支持范围。"))?;
        Ok(ScoreConfirmation {
            paper_id: self.paper.id.clone(),
            identity: self.identity.clone(),
            total,
            entries,
        })
    }
}

impl Database {
    pub fn verify_output_context(&mut self, snapshot: &CompositionPrintSnapshot, action: &str,
        confirmation: Option<super::context::Confirmation>) -> Result<()> {
        let ids = snapshot.entries.iter().map(|x| x.revision_id).collect::<Vec<_>>();
        let tx = self.connection.unchecked_transaction()?;
        super::context::verify(&tx, &self.attachment_store, confirmation, action, &ids)?;
        tx.commit()?;
        Ok(())
    }

    pub fn composition_print_pair(&mut self, id: &str) -> Result<PrintPair> {
        if self.is_exact_paper(id)? {
            return PrintPair::from_exact(&self.load_exact_paper(id)?);
        }
        PrintPair::from_saved(&self.load_paper(id)?, false)
    }

    pub fn prepare_composition_print(
        &mut self,
        id: &str,
        preview_identity: &str,
        scoring: PrintScoring,
    ) -> Result<PreparedPrint<PrintPair>> {
        let pair = if self.is_exact_paper(id)? {
            let saved = self.load_exact_paper(id)?;
            let pair = PrintPair::from_exact(&saved)?;
            if pair.identity != preview_identity {
                return Err(DbError::new(ErrorKind::Conflict, "精确组卷确认已过期，请重新预览。"));
            }
            match scoring {
                PrintScoring::Practice if saved.mode() == ExactPaperMode::Practice => {}
                PrintScoring::ExactPair { confirmation } if saved.mode() != ExactPaperMode::Practice => {
                    let total_units = saved.total_units().ok_or_else(|| {
                        DbError::new(ErrorKind::InvalidContent, "原卷总分仍未知，无法正式计分输出。")
                    })?;
                    let expected = ExactScoreConfirmation { paper_id: id.into(), identity: pair.identity.clone(),
                        mode: saved.mode(), total_units };
                    if confirmation != expected {
                        return Err(DbError::new(ErrorKind::Conflict, "计分确认与固定快照不一致。"));
                    }
                }
                _ => return Err(DbError::new(ErrorKind::InvalidContent, "请选择已固定快照的计分模式。")),
            }
            pair
        } else {
            let saved = self.load_paper(id)?;
            let preview = PrintPair::from_saved(&saved, false)?;
            if preview.identity != preview_identity {
                return Err(DbError::new(
                    ErrorKind::Conflict,
                    "组卷内容与这次预览不一致，请重新生成预览。",
                ));
            }
            match scoring {
                PrintScoring::Practice => preview,
                PrintScoring::CustomPair { confirmation } => {
                    if confirmation != preview.score_confirmation()? {
                        return Err(DbError::new(
                            ErrorKind::Conflict,
                            "自定义计分确认与当前固定组卷不一致，请重新核对每题、小问和总分。",
                        ));
                    }
                    PrintPair::from_saved(&saved, true)?
                }
                PrintScoring::ExactPair { .. } => return Err(DbError::new(ErrorKind::InvalidContent, "组卷需要对应的计分确认。")),
            }
        };
        let (images, warnings) =
            self.prepare_print_images(pair.paper.entries.iter().chain(&pair.answers.entries))?;
        Ok(PreparedPrint {
            snapshot: pair,
            images,
            warnings,
        })
    }

    pub fn single_print_snapshot(
        &self,
        id: i64,
        answers: bool,
    ) -> Result<CompositionPrintSnapshot> {
        let content_version: i64 = self.connection.query_row(
            "SELECT content_version FROM question_revision WHERE id=?1", [id], |row| row.get(0),
        ).optional()?.ok_or_else(|| DbError::new(ErrorKind::Missing, "PDF 引用的修订不存在。"))?;
        let mode = if answers { Mode::Answers } else { Mode::Paper };
        if content_version == i64::from(super::EXACT_CONTENT_VERSION) {
            return CompositionPrintSnapshot::from_exact(&self.exact_single_paper(id)?, mode);
        }
        let revision = self
            .revision(id)?
            .ok_or_else(|| DbError::new(ErrorKind::Missing, "PDF 引用的修订不存在。"))?;
        let question = super::paper_composition::question(&self.connection, revision)?;
        let content = &question.revision.content;
        let points = PaperPoints {
            group: "试题".into(),
            score: content.score,
            part_scores: content.parts.iter().map(|part| part.score).collect(),
        };
        let saved = SavedPaper {
            header: PaperHeader {
                id: format!("revision-{id}"),
                title: "知卷试题".into(),
                created_at: String::new(),
                previous_id: None,
                legacy: false,
            },
            settings: PaperSettings::default(),
            items: vec![PaperItem { question, points }],
        };
        CompositionPrintSnapshot::from_paper(
            &saved,
            mode,
            false,
        )
    }

    pub fn prepare_single_print(
        &self,
        id: i64,
        answers: bool,
        identity: &str,
    ) -> Result<PreparedPrint<CompositionPrintSnapshot>> {
        let snapshot = self.single_print_snapshot(id, answers)?;
        if snapshot.identity != identity {
            return Err(DbError::new(
                ErrorKind::Conflict,
                "单题打印快照已变化，请重新预览。",
            ));
        }
        let (images, warnings) = self.prepare_print_images(snapshot.entries.iter())?;
        Ok(PreparedPrint {
            snapshot,
            images,
            warnings,
        })
    }

    fn prepare_print_images<'a>(
        &self,
        entries: impl Iterator<Item = &'a PrintEntry>,
    ) -> Result<(BTreeMap<String, String>, Vec<String>)> {
        let mut files = BTreeMap::new();
        let mut inline = BTreeSet::new();
        let mut warnings = Vec::new();
        let mut total_bytes = 0;
        for entry in entries {
            for attachment in &entry.attachments {
                let linked: bool = self.connection.query_row(
                    "SELECT EXISTS(SELECT 1 FROM revision_attachment WHERE revision_id = ?1 AND attachment_id = ?2)",
                    rusqlite::params![entry.revision_id, attachment.id], |row| row.get(0),
                )?;
                if !linked {
                    return Err(DbError::new(
                        ErrorKind::Integrity,
                        format!(
                            "修订 #{} 缺少附件 {} 的关联登记。",
                            entry.revision_id, attachment.id
                        ),
                    ));
                }
                if let Some((declared, _)) = files.get(&attachment.id) {
                    if attachment != declared {
                        return Err(DbError::new(
                            ErrorKind::Integrity,
                            "不同修订的附件登记不一致。",
                        ));
                    }
                    continue;
                }
                let (declared, bytes) = self.read_attachment(&attachment.id, Some(attachment))?;
                total_bytes += bytes.len();
                if total_bytes > 64 * 1024 * 1024 {
                    return Err(DbError::new(
                        ErrorKind::AttachmentTooLarge,
                        "本次打印的独立附件超过 64 MiB。",
                    ));
                }
                check_resolution(
                    &bytes,
                    &format!(
                        "修订 #{} 的附件 {}",
                        entry.revision_id,
                        &declared.sha256[..12]
                    ),
                    &mut warnings,
                )?;
                let data_url = format!(
                    "data:{};base64,{}",
                    declared.media_type,
                    STANDARD.encode(&bytes)
                );
                files.insert(attachment.id.clone(), (declared, data_url));
            }
            for src in entry
                .documents()
                .flat_map(images)
                .filter(|src| src.starts_with("data:"))
            {
                if !inline.insert(src) {
                    continue;
                }
                let (mime, data) = src[5..].split_once(";base64,").ok_or_else(|| {
                    DbError::new(ErrorKind::InvalidContent, "历史内嵌图片声明不完整。")
                })?;
                let bytes = STANDARD.decode(data).map_err(|error| {
                    DbError::new(
                        ErrorKind::AttachmentDecode,
                        format!("历史内嵌图片无法解码：{error}"),
                    )
                })?;
                validate_image(&bytes, Some(mime))?;
                check_resolution(
                    &bytes,
                    &format!(
                        "修订 #{} 的历史内嵌图片 {}",
                        entry.revision_id,
                        inline.len()
                    ),
                    &mut warnings,
                )?;
            }
        }
        let images = files.into_iter().map(|(id, (_, url))| (id, url)).collect();
        Ok((images, warnings))
    }
}

fn check_resolution(bytes: &[u8], label: &str, warnings: &mut Vec<String>) -> Result<()> {
    let reader = image::ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|error| DbError::new(ErrorKind::AttachmentDecode, error.to_string()))?;
    let (width, height) = reader
        .into_dimensions()
        .map_err(|error| DbError::new(ErrorKind::AttachmentDecode, error.to_string()))?;
    if width < 600 || height < 300 {
        warnings.push(format!(
            "{label}仅 {width} × {height} 像素，打印可能不够清晰。"
        ));
    }
    Ok(())
}
