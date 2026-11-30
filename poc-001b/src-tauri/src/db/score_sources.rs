use super::{
    exact_score::OriginalScore, Database, DbError, ErrorKind, ExactRevisionContent, Result,
    EXACT_CONTENT_VERSION,
};
use rusqlite::OptionalExtension;
use std::collections::{HashMap, HashSet};

impl Database {
    /// Resolve source references for the exact immutable revision supplied by ID.
    /// This checks provenance and PDF integrity, without certifying the rubric's transcription.
    pub fn exact_revision_with_bound_sources(
        &self,
        revision_id: i64,
    ) -> Result<ExactRevisionContent> {
        let tx = self.connection.unchecked_transaction()?;
        let (question_id, version, payload): (String, u32, String) = tx.query_row(
            "SELECT question_id, content_version, content_json FROM question_revision WHERE id=?1",
            [revision_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        ).optional()?.ok_or_else(|| DbError::new(ErrorKind::Missing, "试题修订不存在。"))?;
        if version != EXACT_CONTENT_VERSION {
            return Err(DbError::new(
                ErrorKind::UnsupportedContent,
                "该修订未登记精确分值内容。",
            ));
        }
        let content = ExactRevisionContent::from_json(&payload)?;
        let scores = std::iter::once(&content.original_score)
            .chain(content.parts.iter().map(|part| &part.original_score))
            .chain(
                content
                    .unmapped_scores
                    .iter()
                    .map(|detail| &detail.original_score),
            );
        let mut files = HashMap::new();
        let mut locations = HashSet::new();
        for score in scores {
            let evidence = match score {
                OriginalScore::Known { evidence, .. } | OriginalScore::KnownZero { evidence } => {
                    evidence
                }
                OriginalScore::HistoricalPlaceholder { .. } => {
                    return Err(DbError::new(
                        ErrorKind::InvalidContent,
                        "历史占位认定尚无独立核验记录，请保留历史待核状态。",
                    ));
                }
                _ => continue,
            };
            if !files.contains_key(evidence.paper_file_id.as_str()) {
                let (file, _) = self.paper_pdf(&evidence.paper_file_id)?;
                files.insert(evidence.paper_file_id.as_str(), file);
            }
            let file = &files[evidence.paper_file_id.as_str()];
            if file.role != "original"
                || evidence.paper_id != file.paper_id
                || !(1..=file.page_count).contains(&evidence.page)
            {
                return Err(DbError::new(
                    ErrorKind::InvalidContent,
                    "分值证据的原卷、PDF 版本或页码不匹配。",
                ));
            }
            if locations.insert((evidence.paper_file_id.as_str(), evidence.page)) {
                let linked: bool = tx.query_row(
                    "SELECT EXISTS (
                        SELECT 1 FROM paper_region AS region
                        JOIN question_occurrence AS occurrence
                          ON (occurrence.paper_id, occurrence.source_key, occurrence.question_id) =
                             (region.paper_id, region.source_key, region.question_id)
                        WHERE region.question_id=?1 AND region.paper_id=?2
                          AND region.file_id=?3 AND region.page_index=?4
                    )",
                    rusqlite::params![question_id, file.paper_id, file.id, evidence.page - 1],
                    |row| row.get(0),
                )?;
                if !linked {
                    return Err(DbError::new(
                        ErrorKind::InvalidContent,
                        "分值证据页未与该修订所属试题的来源区域对应。",
                    ));
                }
            }
        }
        tx.commit()?;
        Ok(content)
    }
}
