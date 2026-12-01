use super::{
    attachments::{hash, registered, AttachmentStore},
    exact_score::{OriginalScore, ScoreEvidence, UNITS_PER_POINT},
    pack_format::{
        invalid, valid_sha, Counts, ExactProtocol, Knowledge, Manifest, Member, Paper, Question,
        QuestionContent, Rights, Role, ValidatedPack, MANIFEST, RIGHTS,
    },
    pack_resources::json,
    pack_zip::file_error,
    paper_files::read_registered_pdf,
    score_sources::{BoundOccurrence, BoundSource},
    Database, DbError, ErrorKind, ExactRevisionContent, Result, EXACT_CONTENT_VERSION,
};
use rusqlite::{params, Connection, OptionalExtension};
use semver::Version;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{collections::BTreeMap, fs::File, io::Write, path::Path};
use zip::{write::SimpleFileOptions, ZipWriter};

pub(super) const MAX_EXACT_DATA: u64 = 240 * 1024 * 1024;
const HISTORY_POLICY: &str = "excluded";
const EXPORT_MEMBERS: &str = "_v2_members";

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub(super) struct ExactPublicContent {
    pub revision: ExactRevisionContent,
    pub source_snapshot: Vec<BoundSource>,
}

fn score_records(content: &ExactRevisionContent) -> impl Iterator<Item = &OriginalScore> {
    std::iter::once(&content.original_score)
        .chain(content.parts.iter().map(|part| &part.original_score))
        .chain(
            content
                .unmapped_scores
                .iter()
                .map(|item| &item.original_score),
        )
}

fn remap_evidence(
    content: &mut ExactRevisionContent,
    mut map: impl FnMut(&ScoreEvidence) -> Result<String>,
) -> Result<()> {
    for score in std::iter::once(&mut content.original_score)
        .chain(
            content
                .parts
                .iter_mut()
                .map(|part| &mut part.original_score),
        )
        .chain(
            content
                .unmapped_scores
                .iter_mut()
                .map(|item| &mut item.original_score),
        )
    {
        if let OriginalScore::Known { evidence, .. } | OriginalScore::KnownZero { evidence } = score
        {
            evidence.paper_file_id = map(evidence)?;
        }
    }
    Ok(())
}

pub(super) fn validate_public_sources(
    pack: &ValidatedPack,
    item: &Question,
    exact: &ExactPublicContent,
) -> Result<()> {
    exact.revision.validate(false)?;
    let mut keys = BTreeMap::new();
    for score in score_records(&exact.revision) {
        let evidence = match score {
            OriginalScore::Unknown => continue,
            OriginalScore::Known { evidence, .. } | OriginalScore::KnownZero { evidence } => {
                evidence
            }
            _ => {
                return Err(invalid(
                    "公共精确资源包不接收本地历史待核值或占位核验记录。",
                ))
            }
        };
        keys.insert(
            (&evidence.paper_id, &evidence.paper_file_id, evidence.page),
            evidence,
        );
    }
    let mut expected = Vec::new();
    for ((id, sha, page), _) in keys {
        let paper = pack
            .papers
            .get(id)
            .filter(|paper| paper.subject_id == item.subject_id)
            .ok_or_else(|| invalid("分值证据引用了缺失或跨学科原卷。"))?;
        if !valid_sha(sha)
            || !paper
                .files
                .iter()
                .any(|file| file.role == "original" && &file.sha256 == sha)
            || !pack
                .blobs
                .get(sha)
                .and_then(|blob| blob.pages)
                .is_some_and(|pages| (page as usize) <= pages)
        {
            return Err(invalid("分值证据的原卷 PDF 版本、哈希或页码无效。"));
        }
        let mut occurrences = Vec::new();
        for occurrence in paper
            .occurrences
            .iter()
            .filter(|occurrence| occurrence.question_id == item.id)
        {
            for (ordinal, region) in occurrence.regions.iter().enumerate() {
                if region.page_index == page - 1 {
                    occurrences.push(BoundOccurrence {
                        source_key: occurrence.source_key.clone(),
                        ordinal: ordinal as u32,
                        region: region.clone(),
                    });
                }
            }
        }
        occurrences.sort_by(|a, b| (&a.source_key, a.ordinal).cmp(&(&b.source_key, b.ordinal)));
        if occurrences.is_empty() {
            return Err(invalid("分值证据未对应这道公共试题的原卷区域。"));
        }
        expected.push(BoundSource {
            paper_id: id.clone(),
            paper_file_id: sha.clone(),
            sha256: sha.clone(),
            page,
            occurrences,
        });
    }
    if expected != exact.source_snapshot {
        return Err(invalid(
            "精确资源包的不可变分值来源与原卷及区域声明不一致。",
        ));
    }
    Ok(())
}

impl ExactPublicContent {
    pub(super) fn with_local_sources(
        &self,
        db: &Connection,
        store: &AttachmentStore,
    ) -> Result<Self> {
        let mut local = self.clone();
        let mut files = BTreeMap::new();
        for bound in &mut local.source_snapshot {
            let key = (bound.paper_id.clone(), bound.sha256.clone());
            if !files.contains_key(&key) {
                let id: String = db.query_row(
                    "SELECT id FROM paper_file WHERE paper_id=?1 AND role='original' AND sha256=?2",
                    params![bound.paper_id, bound.sha256],
                    |row| row.get(0),
                )?;
                let (file, _) = read_registered_pdf(db, store, &id)?;
                if file.sha256 != bound.sha256 {
                    return Err(invalid("本地 PDF 版本与精确资源包的声明不一致。"));
                }
                files.insert(key.clone(), id);
            }
            bound.paper_file_id = files[&key].clone();
        }
        remap_evidence(&mut local.revision, |evidence| {
            files
                .get(&(evidence.paper_id.clone(), evidence.paper_file_id.clone()))
                .cloned()
                .ok_or_else(|| invalid("缺少分值证据的本地 PDF 映射。"))
        })?;
        Ok(local)
    }

    pub(super) fn portable_json(
        db: &Connection,
        store: &AttachmentStore,
        id: i64,
    ) -> Result<String> {
        let saved = super::score_sources::read_exact_revision(db, store, id)?;
        let mut portable = Self {
            revision: saved.content,
            source_snapshot: saved.source_snapshot,
        };
        let mut files = BTreeMap::new();
        for bound in &mut portable.source_snapshot {
            files.insert(bound.paper_file_id.clone(), bound.sha256.clone());
            bound.paper_file_id = bound.sha256.clone();
        }
        remap_evidence(&mut portable.revision, |evidence| {
            files
                .get(&evidence.paper_file_id)
                .cloned()
                .ok_or_else(|| invalid("缺少公共 PDF 映射。"))
        })?;
        json(&portable)
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ExactPackAuthoring {
    pack_id: String,
    version: Version,
    upgrades_from: Option<Version>,
    display_name: String,
    source: String,
    rights: Rights,
    knowledge: Vec<Knowledge>,
    questions: Vec<Question>,
    papers: Vec<Paper>,
}

impl Database {
    pub fn write_exact_resource_pack(
        &self,
        target: &Path,
        input: ExactPackAuthoring,
    ) -> Result<Manifest> {
        self.require_exact_schema()?;
        let tx = self.connection.unchecked_transaction()?;
        let mut files = Vec::new();
        let mut archives = BTreeMap::new();
        let mut register = |path: &str, role, content: String| {
            let raw = content.into_bytes();
            files.push(Member {
                path: path.into(),
                sha256: hash(&raw),
                bytes: raw.len() as u64,
                role,
            });
            archives.insert(path.to_owned(), raw);
        };
        register(RIGHTS, Role::Rights, json(&input.rights)?);
        register(
            "data/knowledge.jsonl",
            Role::Knowledge,
            json_lines(&input.knowledge)?,
        );
        register(
            "data/questions.jsonl",
            Role::Questions,
            json_lines(&input.questions)?,
        );
        register(
            "data/papers.jsonl",
            Role::Papers,
            json_lines(&input.papers)?,
        );

        let mut blobs = BTreeMap::new();
        for question in &input.questions {
            let QuestionContent::Exact(content) = &question.content else {
                return Err(invalid("精确资源包只接收 v3 试题内容。"));
            };
            for attachment in &content.revision.attachments {
                let ext = match attachment.media_type.as_str() {
                    "image/png" => "png",
                    "image/jpeg" => "jpeg",
                    "image/webp" => "webp",
                    "image/gif" => "gif",
                    _ => return Err(invalid("不支持此公共图片格式。")),
                };
                let member = Member {
                    path: format!("attachments/{}.{ext}", attachment.sha256),
                    sha256: attachment.sha256.clone(),
                    bytes: attachment.byte_size,
                    role: Role::Image,
                };
                self.attachment_store.verify_declaration(&tx, attachment)?;
                blobs.insert(member.path.clone(), member);
            }
        }
        for paper in &input.papers {
            for pdf in &paper.files {
                let size = tx
                    .query_row(
                        "SELECT byte_size FROM paper_file WHERE sha256=?1 LIMIT 1",
                        [&pdf.sha256],
                        |row| row.get::<_, i64>(0),
                    )
                    .optional()?
                    .ok_or_else(|| invalid("找不到已登记的公共原卷 PDF 文件。"))?;
                let size = u64::try_from(size).map_err(|_| invalid("PDF 登记大小无效。"))?;
                let member = Member {
                    path: format!("paper-pdfs/{}.pdf", pdf.sha256),
                    sha256: pdf.sha256.clone(),
                    bytes: size,
                    role: Role::Pdf,
                };
                blobs.insert(member.path.clone(), member);
            }
        }
        let counts = Counts {
            knowledge: input.knowledge.len(),
            questions: input.questions.len(),
            papers: input.papers.len(),
            images: blobs
                .values()
                .filter(|member| member.role == Role::Image)
                .count(),
            pdfs: blobs
                .values()
                .filter(|member| member.role == Role::Pdf)
                .count(),
        };
        files.extend(blobs.into_values());
        files.sort_by(|a, b| a.path.cmp(&b.path));
        let manifest = Manifest {
            format: "shandong-study-resource-pack".into(),
            protocol_version: 2,
            pack_id: input.pack_id,
            pack_version: input.version,
            display_name: input.display_name,
            source: input.source,
            min_app_version: Version::parse(env!("CARGO_PKG_VERSION")).expect("cargo version"),
            db_schema: 10,
            content_version: EXACT_CONTENT_VERSION,
            counts,
            license_manifest: RIGHTS.into(),
            files,
            exact: Some(ExactProtocol {
                units_per_point: UNITS_PER_POINT as u32,
                historical_policy: HISTORY_POLICY.into(),
                upgrades_from: input.upgrades_from,
            }),
        };
        archives.insert(MANIFEST.into(), json(&manifest)?.into_bytes());
        let result = write_archive(&tx, &self.attachment_store, target, &manifest, &archives)?;
        tx.commit()?;
        Ok(result)
    }

    pub fn reexport_exact_resource_pack(
        &self,
        target: &Path,
        id: &str,
        version: &Version,
    ) -> Result<Manifest> {
        self.require_exact_schema()?;
        let tx = self.connection.unchecked_transaction()?;
        let (json, sha): (String, String) = tx.query_row(
            "SELECT manifest_json,manifest_sha FROM pack_version WHERE pack_id=?1 AND version=?2 AND integrity_error IS NULL",
            params![id, version.to_string()], |row| Ok((row.get(0)?, row.get(1)?)),
        ).optional()?.ok_or_else(|| invalid("找不到通过完整性检查的已安装公共版本。"))?;
        let mut saved: Value =
            serde_json::from_str(&json).map_err(|error| invalid(error.to_string()))?;
        let records = saved
            .get_mut(EXPORT_MEMBERS)
            .map(Value::take)
            .ok_or_else(|| invalid("仅支持重新导出已安装的精确公共资源包。"))?;
        let archives: BTreeMap<String, String> = serde_json::from_value(records)
            .map_err(|_| invalid("已安装资源包的原始清单或记录缺失。"))?;
        let bytes = archives
            .get(MANIFEST)
            .ok_or_else(|| invalid("已安装资源包缺少原始清单。"))?;
        if hash(bytes.as_bytes()) != sha {
            return Err(DbError::new(
                ErrorKind::Integrity,
                "已安装资源包清单 SHA-256 不匹配。",
            ));
        }
        let manifest: Manifest =
            serde_json::from_str(bytes).map_err(|error| invalid(error.to_string()))?;
        if manifest.protocol_version != 2
            || manifest.pack_id != id
            || manifest.pack_version != *version
        {
            return Err(invalid("已安装资源包的原始清单身份不匹配。"));
        }
        let archives = archives
            .into_iter()
            .map(|(path, body)| (path, body.into_bytes()))
            .collect();
        let result = write_archive(&tx, &self.attachment_store, target, &manifest, &archives)?;
        tx.commit()?;
        Ok(result)
    }
}

pub(super) fn stored_manifest(pack: &ValidatedPack) -> Result<String> {
    if pack.manifest.protocol_version == 1 {
        return json(&pack.manifest);
    }
    let mut data =
        serde_json::to_value(&pack.manifest).map_err(|error| invalid(error.to_string()))?;
    data[EXPORT_MEMBERS] =
        serde_json::to_value(&pack.exact_members).map_err(|error| invalid(error.to_string()))?;
    json(&data)
}

fn json_lines<T: Serialize>(records: &[T]) -> Result<String> {
    let mut output = String::new();
    for record in records {
        output.push_str(&json(record)?);
        output.push('\n');
    }
    Ok(output)
}

fn write_archive(
    db: &Connection,
    store: &AttachmentStore,
    target: &Path,
    manifest: &Manifest,
    archives: &BTreeMap<String, Vec<u8>>,
) -> Result<Manifest> {
    if !target
        .extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("studyzip"))
    {
        return Err(invalid("请使用 .studyzip 扩展名保存资源包。"));
    }
    let parent = target
        .parent()
        .ok_or_else(|| invalid("资源包输出目录无效。"))?;
    let mut staged = tempfile::NamedTempFile::new_in(parent).map_err(file_error)?;
    let mut writer = ZipWriter::new(staged.as_file_mut());
    let zip_error = |error: zip::result::ZipError| invalid(format!("无法写入资源包：{error}"));
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
    let mut total = archives[MANIFEST].len() as u64;
    write_member(&mut writer, MANIFEST, &archives[MANIFEST], options).map_err(zip_error)?;
    for member in &manifest.files {
        total = total.saturating_add(member.bytes);
        if total > MAX_EXACT_DATA
            || !super::pack_zip::safe_path(&member.path)
            || !valid_sha(&member.sha256)
        {
            return Err(invalid("资源包大小、文件路径或哈希无效。"));
        }
        let bytes = match member.role {
            Role::Image => {
                store.verified(&registered(db, &format!("sha256-{}", member.sha256))?)?
            }
            Role::Pdf => {
                let id: String = db.query_row(
                    "SELECT id FROM paper_file WHERE sha256=?1 LIMIT 1",
                    [&member.sha256],
                    |row| row.get(0),
                )?;
                read_registered_pdf(db, store, &id)?.1
            }
            _ => archives
                .get(&member.path)
                .ok_or_else(|| invalid("资源包缺少业务记录文件。"))?
                .clone(),
        };
        if bytes.len() as u64 != member.bytes || hash(&bytes) != member.sha256 {
            return Err(DbError::new(
                ErrorKind::Integrity,
                "导出资源与清单的大小或 SHA-256 不一致。",
            ));
        }
        write_member(&mut writer, &member.path, &bytes, options).map_err(zip_error)?;
    }
    writer.finish().map_err(zip_error)?;
    staged.as_file().sync_all().map_err(file_error)?;
    let validated = ValidatedPack::read(staged.path())?;
    staged
        .persist_noclobber(target)
        .map_err(|error| file_error(error.error))?;
    Ok(validated.manifest)
}

fn write_member(
    writer: &mut ZipWriter<&mut File>,
    name: &str,
    bytes: &[u8],
    options: SimpleFileOptions,
) -> zip::result::ZipResult<()> {
    writer.start_file(name, options)?;
    writer.write_all(bytes)?;
    Ok(())
}
