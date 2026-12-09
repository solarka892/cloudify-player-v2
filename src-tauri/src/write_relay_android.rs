//! The phone's twin of [`crate::write_relay`]: likes, follows, reposts,
//! comments and playlist edits sent from a WebView on soundcloud.com that is
//! never shown, past DataDome. The page lives on the Android side
//! (`plugins/mobile`, `WriteRelay.kt`); this only hands writes over to it.

use soundcloud::{RelayFailed, RelayFuture, RelayReply, RelayRequest, WriteRelay};
use tauri_plugin_cloudify_mobile::{RelayWrite, relay_send};

const API: &str = "https://api-v2.soundcloud.com/";

pub struct AndroidRelay;

impl WriteRelay for AndroidRelay {
    fn send(&self, request: RelayRequest) -> RelayFuture<'_> {
        Box::pin(async move {
            if !request.url.as_str().starts_with(API) {
                return Err(RelayFailed("not a SoundCloud API URL".into()));
            }
            let answer = tauri::async_runtime::spawn_blocking(move || {
                relay_send(&RelayWrite {
                    method: &request.method,
                    url: request.url.as_str(),
                    authorization: &request.authorization,
                    body: &request.body,
                })
            })
            .await
            .map_err(|error| RelayFailed(error.to_string()))?
            .map_err(|error| RelayFailed(error.to_string()))?;
            if let Some(why) = answer.not_sent {
                return Err(RelayFailed(why));
            }
            let status = answer
                .status
                .ok_or_else(|| RelayFailed("an answer without a status".into()))?;
            Ok(RelayReply {
                status,
                datadome: answer.datadome,
                body: answer.body.into_bytes(),
            })
        })
    }
}
