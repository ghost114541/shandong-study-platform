use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use shandong_poc_001b::db::{
    Attachment, AttachmentIntegrity, Database, DbError, ErrorKind, KnowledgePoint, QuestionSummary,
    Result, Review, ReviewStatus, Revision, RevisionContent, RevisionSummary, Scope, SearchPage,
    SearchQuery, Subject, MAX_IMAGE_BYTES,
};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

#[tauri::command]
pub async fn lesson(app: AppHandle, request: serde_json::Value) -> Result<serde_json::Value> {
    database(app, move |db| db.lesson(request)).await
}

pub struct DatabaseStartup(pub Result<i32>);

#[tauri::command]
pub fn database_status(startup: tauri::State<'_, DatabaseStartup>) -> Result<i32> {
    startup.0.clone()
}

pub(crate) async fn database<T: Send + 'static>(
    app: AppHandle,
    action: impl FnOnce(&mut Database) -> Result<T> + Send + 'static,
) -> Result<T> {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<DatabaseStartup>().0.clone()?;
        let state = app.state::<Mutex<Database>>();
        let mut db = state.lock().map_err(database_error)?;
        if app.state::<crate::protection_ipc::ProtectionSession>().frozen() {
            return Err(DbError { kind: ErrorKind::Busy, message: "请关闭并重新打开知卷以完成资源库切换。".into() });
        }
        app.state::<Mutex<crate::library_root::LibraryRoot>>().lock()
            .map_err(database_error)?.ensure_current().map_err(database_error)?;
        action(&mut db)
    })
    .await
    .map_err(database_error)?
}

fn database_error(error: impl std::fmt::Display) -> DbError {
    DbError {
        kind: ErrorKind::Sqlite,
        message: format!("数据库访问失败：{error}"),
    }
}

#[derive(Serialize)]
pub struct RevisionDetail {
    revision: Revision,
    #[serde(flatten)]
    evaluation: RevisionReview,
}

#[derive(Serialize)]
pub struct RevisionReview {
    latest_review_id: Option<i64>,
    review: Option<Review>,
    review_status: ReviewStatus,
}

fn evaluate_review(db: &Database, id: i64) -> Result<RevisionReview> {
    let (review_status, review) = db.review_today(id)?;
    Ok(RevisionReview {
        latest_review_id: db.latest_review(id)?.map(|record| record.id),
        review,
        review_status,
    })
}

fn detail(db: &Database, revision: Option<Revision>) -> Result<Option<RevisionDetail>> {
    revision
        .map(|revision| {
            Ok(RevisionDetail {
                evaluation: evaluate_review(db, revision.id)?,
                revision,
            })
        })
        .transpose()
}

#[tauri::command]
pub async fn revision_review(app: AppHandle, revision_id: i64) -> Result<RevisionReview> {
    database(app, move |db| evaluate_review(db, revision_id)).await
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReviewSubmission {
    reviewer: String,
    evidence: String,
    checked_on: String,
    verdict: shandong_poc_001b::db::Verdict,
    expires_on: Option<String>,
    review_of: Option<i64>,
}

#[tauri::command]
pub async fn record_revision_review(
    app: AppHandle, revision_id: i64, input: ReviewSubmission,
) -> Result<RevisionReview> {
    database(app, move |db| {
        if input.reviewer.trim().is_empty() || input.evidence.trim().is_empty() {
            return Err(DbError { kind: ErrorKind::InvalidContent, message: "请填写审核人及独立核对依据。".into() });
        }
        db.record_review(revision_id, shandong_poc_001b::db::ReviewInput {
            reviewer: &input.reviewer, checked_on: &input.checked_on, evidence: &input.evidence,
            verdict: input.verdict, expires_on: input.expires_on.as_deref(), review_of: input.review_of,
        })?;
        evaluate_review(db, revision_id)
    }).await
}

#[tauri::command]
pub async fn list_subjects(app: AppHandle) -> Result<Vec<Subject>> {
    database(app, |db| db.subjects()).await
}

#[tauri::command]
pub async fn list_questions(app: AppHandle, limit: Option<u32>) -> Result<Vec<QuestionSummary>> {
    database(app, move |db| match limit {
        Some(limit) => db.recent_questions(i64::from(limit.min(100))),
        None => db.questions(),
    })
    .await
}

#[tauri::command]
pub async fn list_knowledge(app: AppHandle, subject_id: String) -> Result<Vec<KnowledgePoint>> {
    database(app, move |db| db.knowledge_points(&subject_id)).await
}

#[tauri::command]
pub async fn create_knowledge(
    app: AppHandle,
    id: String,
    subject_id: String,
    parent_id: Option<String>,
    title: String,
    sort_order: i32,
) -> Result<()> {
    database(app, move |db| {
        db.create_user_knowledge(&id, &subject_id, parent_id.as_deref(), &title, sort_order)
    })
    .await
}

#[tauri::command]
pub async fn rename_knowledge(app: AppHandle, id: String, title: String) -> Result<()> {
    database(app, move |db| db.rename_user_knowledge(&id, &title)).await
}

#[tauri::command]
pub async fn add_knowledge_alias(app: AppHandle, id: String, alias: String) -> Result<()> {
    database(app, move |db| db.add_knowledge_alias(&id, &alias)).await
}

#[tauri::command]
pub async fn question_knowledge(app: AppHandle, question_id: String) -> Result<Vec<String>> {
    database(app, move |db| db.question_knowledge_ids(&question_id)).await
}

#[tauri::command]
pub async fn question_knowledge_links(
    app: AppHandle,
    question_id: String,
) -> Result<Vec<shandong_poc_001b::db::KnowledgeLink>> {
    database(app, move |db| db.question_knowledge_links(&question_id)).await
}

#[tauri::command]
pub async fn set_question_knowledge(
    app: AppHandle,
    question_id: String,
    id: String,
    linked: bool,
) -> Result<()> {
    database(app, move |db| {
        db.set_question_knowledge(&question_id, &id, linked)
    })
    .await
}

#[tauri::command]
pub async fn search_questions(app: AppHandle, query: SearchQuery) -> Result<SearchPage> {
    database(app, move |db| db.search_questions(&query)).await
}

#[tauri::command]
pub async fn question_metadata(
    app: AppHandle,
    question_id: String,
) -> Result<shandong_poc_001b::db::QuestionMetadata> {
    database(app, move |db| db.question_metadata(&question_id)).await
}

#[tauri::command]
pub async fn save_question_metadata(
    app: AppHandle,
    question_id: String,
    difficulty: Option<u8>,
    tags: Vec<String>,
) -> Result<()> {
    database(app, move |db| {
        db.save_question_metadata(&question_id, difficulty, &tags)
    })
    .await
}

#[tauri::command]
pub async fn add_paper_occurrence(
    app: AppHandle,
    question_id: String,
    paper_id: String,
    title: Option<String>,
    position: String,
) -> Result<()> {
    database(app, move |db| {
        db.add_paper_occurrence(&question_id, &paper_id, title.as_deref(), &position)
    })
    .await
}

#[tauri::command]
pub async fn save_paper_metadata(
    app: AppHandle,
    paper_id: String,
    expected: shandong_poc_001b::db::PaperMetadata,
    metadata: shandong_poc_001b::db::PaperMetadata,
) -> Result<()> {
    database(app, move |db| {
        db.save_paper_metadata(&paper_id, &expected, &metadata)
    })
    .await
}

#[tauri::command]
pub async fn list_revisions(app: AppHandle, question_id: String) -> Result<Vec<RevisionSummary>> {
    database(app, move |db| db.revisions(&question_id)).await
}

#[tauri::command]
pub async fn current_revision(
    app: AppHandle,
    question_id: String,
) -> Result<Option<RevisionDetail>> {
    database(app, move |db| {
        detail(db, db.current_revision(&question_id)?)
    })
    .await
}

#[tauri::command]
pub async fn public_original(
    app: AppHandle,
    question_id: String,
) -> Result<Option<RevisionDetail>> {
    database(app, move |db| detail(db, db.public_original(&question_id)?)).await
}

#[tauri::command]
pub async fn read_revision(app: AppHandle, revision_id: i64) -> Result<Option<RevisionDetail>> {
    database(app, move |db| detail(db, db.revision(revision_id)?)).await
}

#[tauri::command]
pub async fn read_exact_revision(app: AppHandle, revision_id: i64) -> Result<shandong_poc_001b::db::ExactRevision> {
    database(app, move |db| db.read_exact_revision(revision_id)).await
}

#[cfg(feature = "score-ipc-test-delay")]
async fn delay_exact_response() {
    let delay = std::env::var("KNOWPAPER_TEST_EXACT_IPC_DELAY_MS").ok()
        .and_then(|value| value.parse::<u64>().ok()).unwrap_or_default().min(5000);
    tokio::time::sleep(std::time::Duration::from_millis(delay)).await;
}

#[tauri::command]
pub async fn current_exact_revision(app: AppHandle, question_id: String) -> Result<Option<shandong_poc_001b::db::ExactRevision>> {
    let result = database(app, move |db| db.current_exact_revision(&question_id)).await;
    #[cfg(feature = "score-ipc-test-delay")]
    delay_exact_response().await;
    result
}

#[tauri::command]
pub async fn save_exact_question(
    app: AppHandle,
    question_id: String,
    new_subject: Option<String>,
    expected_current: Option<i64>,
    content_json: String,
    source: Option<shandong_poc_001b::db::RegionLink>,
    draft_token: Option<shandong_poc_001b::db::DraftToken>,
    historical_checks: Option<Vec<shandong_poc_001b::db::HistoricalCheckInput>>,
    retain_historical_sources: Option<bool>,
) -> Result<shandong_poc_001b::db::ExactRevision> {
    let result = database(app, move |db| {
        let content = shandong_poc_001b::db::ExactRevisionContent::from_json(&content_json)?;
        db.save_checked_exact_question(&question_id, new_subject.as_deref(), expected_current, &content,
            source.as_ref(), draft_token.as_ref(), historical_checks.as_deref().unwrap_or_default(), retain_historical_sources.unwrap_or(false))
    }).await;
    #[cfg(feature = "score-ipc-test-delay")]
    delay_exact_response().await;
    result
}

#[tauri::command]
pub async fn create_question(
    app: AppHandle,
    question_id: String,
    subject_id: String,
    content_json: String,
    source: Option<shandong_poc_001b::db::RegionLink>,
    draft_token: Option<shandong_poc_001b::db::DraftToken>,
) -> Result<Revision> {
    database(app, move |db| {
        let content = RevisionContent::from_json(&content_json)?;
        let id = db.create_question_and_close_draft(&question_id, &subject_id, &content, source.as_ref(), draft_token.as_ref())?;
        Ok(Revision {
            id,
            question_id,
            base_revision_id: None,
            scope: Scope::User,
            content,
        })
    })
    .await
}

#[tauri::command]
pub async fn save_user_revision(
    app: AppHandle,
    question_id: String,
    expected_current: Option<i64>,
    content_json: String,
    draft_token: Option<shandong_poc_001b::db::DraftToken>,
) -> Result<Revision> {
    database(app, move |db| {
        let content = RevisionContent::from_json(&content_json)?;
        let id = db.append_user_revision_and_close_draft(&question_id, expected_current, &content, draft_token.as_ref())?;
        Ok(Revision {
            id,
            question_id,
            base_revision_id: expected_current,
            scope: Scope::User,
            content,
        })
    })
    .await
}

#[tauri::command]
pub async fn import_attachment(
    app: AppHandle,
    request: tauri::ipc::Request<'_>,
) -> Result<Attachment> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err(DbError {
            kind: ErrorKind::InvalidContent,
            message: "附件导入需要二进制图片。".into(),
        });
    };
    if bytes.len() > MAX_IMAGE_BYTES {
        return Err(DbError {
            kind: ErrorKind::AttachmentTooLarge,
            message: "图片超过 5 MiB。".into(),
        });
    }
    let bytes = bytes.clone();
    let claimed = request
        .headers()
        .get("x-image-media-type")
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    database(app, move |db| {
        db.import_attachment(&bytes, claimed.as_deref())
    })
    .await
}

#[tauri::command]
pub async fn read_attachment(
    app: AppHandle,
    attachment_id: String,
    expected: Option<Attachment>,
) -> Result<String> {
    database(app, move |db| {
        let (item, bytes) = db.read_attachment(&attachment_id, expected.as_ref())?;
        Ok(format!(
            "data:{};base64,{}",
            item.media_type,
            STANDARD.encode(bytes)
        ))
    })
    .await
}

#[tauri::command]
pub async fn check_attachment(
    app: AppHandle,
    attachment_id: String,
) -> Result<AttachmentIntegrity> {
    database(app, move |db| db.check_attachment(&attachment_id)).await
}
