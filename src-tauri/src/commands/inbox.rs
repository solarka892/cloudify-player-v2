//! Notifications and messages, read only. Twins: `src/api/inbox.ts`.
//!
//! Nothing here sends or marks anything: SoundCloud closes sending to
//! third-party apps, and what has been seen is kept by the frontend.

use soundcloud::{Conversation, Message, Notification, Page, PageRequest};
use tauri::State;

use crate::error::CommandResult;
use crate::state::AppState;

/// Notifications, newest first. `None` is the first page at full size.
#[tauri::command]
pub async fn notifications(
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Notification>> {
    let client = state.client().await;
    Ok(client.activities(page.unwrap_or_default()).await?)
}

/// The conversations in the inbox.
#[tauri::command]
pub async fn conversations(
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Conversation>> {
    let client = state.client().await;
    Ok(client.conversations(page.unwrap_or_default()).await?)
}

/// The messages of the conversation with `user_id`.
#[tauri::command]
pub async fn conversation_messages(
    user_id: u64,
    page: Option<PageRequest>,
    state: State<'_, AppState>,
) -> CommandResult<Page<Message>> {
    let client = state.client().await;
    Ok(client
        .conversation_messages(user_id, page.unwrap_or_default())
        .await?)
}

/// How many conversations SoundCloud counts unread; `null` when it does not say.
#[tauri::command]
pub async fn unread_conversations(state: State<'_, AppState>) -> CommandResult<Option<u32>> {
    Ok(state.client().await.unread_conversations().await?)
}
