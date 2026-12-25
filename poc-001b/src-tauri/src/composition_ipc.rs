use crate::editor_ipc::database;
use shandong_poc_001b::db::{ExactPaperDraft, SavedExactPaper, PaperDraft, PaperHeader, PaperQuestion, Result, SavedPaper};
use tauri::AppHandle;

#[tauri::command]
pub async fn inspect_context(content: serde_json::Value, previous: Option<serde_json::Value>) -> shandong_poc_001b::db::context::Findings {
    shandong_poc_001b::db::context::inspect(&content, &previous.unwrap_or_default())
}

#[tauri::command]
pub async fn context_snapshot(app: AppHandle, ids: Vec<i64>, action: Option<String>) -> Result<serde_json::Value> {
    database(app, move |db| db.context_snapshot(ids, action)).await
}

#[tauri::command]
pub async fn composition_question(
    app: AppHandle,
    revision_id: i64,
    existing: Vec<i64>,
) -> Result<PaperQuestion> {
    database(app, move |db| {
        db.select_paper_question(revision_id, &existing)
    })
    .await
}

#[tauri::command]
pub async fn composition_latest(app: AppHandle, question_id: String) -> Result<PaperQuestion> {
    database(app, move |db| db.latest_paper_question(&question_id)).await
}

#[tauri::command]
pub async fn list_compositions(app: AppHandle) -> Result<Vec<PaperHeader>> {
    database(app, |db| db.list_papers()).await
}

#[tauri::command]
pub async fn read_composition(app: AppHandle, id: String) -> Result<SavedPaper> {
    database(app, move |db| db.load_paper(&id)).await
}

#[tauri::command]
pub async fn save_composition(
    app: AppHandle, confirmation: Option<shandong_poc_001b::db::context::Confirmation>, draft: PaperDraft, draft_token: Option<shandong_poc_001b::db::DraftToken>,
) -> Result<SavedPaper> {
    database(app, move |db| db.checked_paper(&draft, draft_token.as_ref(), confirmation)).await
}

#[tauri::command]
pub async fn save_exact_composition(
    app: AppHandle, confirmation: Option<shandong_poc_001b::db::context::Confirmation>, draft: ExactPaperDraft, draft_token: Option<shandong_poc_001b::db::DraftToken>,
) -> Result<SavedExactPaper> {
    database(app, move |db| db.checked_exact_paper(confirmation, draft, draft_token.as_ref())).await
}

#[tauri::command]
pub async fn read_exact_composition(app: AppHandle, id: String) -> Result<SavedExactPaper> {
    database(app, move |db| db.load_exact_paper(&id)).await
}

#[tauri::command]
pub async fn list_exact_compositions(app: AppHandle) -> Result<Vec<PaperHeader>> {
    database(app, |db| db.list_exact_papers()).await
}
