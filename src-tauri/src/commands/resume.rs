//! Where the player stopped, kept on this computer for the next run.
//! Twins: `src/api/resume.ts`.

use serde_json::Value;
use tauri::State;

use crate::error::{CommandError, CommandResult};
use crate::resume_file::{self, Kept, Part, ResumeFiles};

/// Both parts as they were last kept.
#[tauri::command]
pub async fn resume_read(files: State<'_, ResumeFiles>) -> CommandResult<Kept> {
    let folder = files.folder().map_err(CommandError::Storage)?;
    on_disk(move || resume_file::read(&folder)).await
}

/// Keeps one part, in place of what it held.
#[tauri::command]
pub async fn resume_keep(
    part: Part,
    save: Value,
    files: State<'_, ResumeFiles>,
) -> CommandResult<()> {
    if !save.is_object() {
        return Err(CommandError::App("a resume save is a JSON object".into()));
    }
    let folder = files.folder().map_err(CommandError::Storage)?;
    on_disk(move || resume_file::keep(&folder, part, &save)).await
}

/// Forgets where the player stopped (signing out, another account).
#[tauri::command]
pub async fn resume_forget(files: State<'_, ResumeFiles>) -> CommandResult<()> {
    let folder = files.folder().map_err(CommandError::Storage)?;
    on_disk(move || resume_file::forget(&folder)).await
}

/// Runs a file job on a blocking thread: the async threads serve SoundCloud.
async fn on_disk<T, F>(job: F) -> CommandResult<T>
where
    T: Send + 'static,
    F: FnOnce() -> std::io::Result<T> + Send + 'static,
{
    tokio::task::spawn_blocking(job)
        .await
        .map_err(|_| CommandError::Storage("the resume file's task stopped".into()))?
        .map_err(|error| CommandError::Storage(error.to_string()))
}
