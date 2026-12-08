//! The person's own proxy for region-locked tracks. Twins: `src/api/proxy.ts`.

use tauri::State;

use crate::error::CommandResult;
use crate::proxy_state::{ProxyState, ProxyStatus};
use crate::state::AppState;

#[tauri::command]
pub async fn proxy_status(proxy: State<'_, ProxyState>) -> CommandResult<ProxyStatus> {
    proxy.status().await
}

/// Keeps the proxy address in the keychain (an empty one forgets it).
#[tauri::command]
pub async fn proxy_save(
    address: String,
    proxy: State<'_, ProxyState>,
) -> CommandResult<ProxyStatus> {
    proxy.save(&address).await
}

/// Whether SoundCloud answers through the proxy.
#[tauri::command]
pub async fn proxy_test(
    proxy: State<'_, ProxyState>,
    state: State<'_, AppState>,
) -> CommandResult<()> {
    let client = state.client().await.clone();
    proxy.test(&client).await
}
