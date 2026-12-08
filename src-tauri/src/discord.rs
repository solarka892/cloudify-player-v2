//! «Играет в Discord»: the track as a status on the person's Discord, through
//! Discord's own local socket (the Discord app must be running). The client
//! id is the person's own Discord application's (it is public, not a secret).
//! Without Discord running, nothing happens and nothing is retried noisily.

use std::sync::{Arc, Mutex};

use discord_rich_presence::activity::{Activity, ActivityType, Assets, Timestamps};
use discord_rich_presence::{DiscordIpc, DiscordIpcClient};

/// What the status says.
pub struct Presence {
    pub title: String,
    pub artist: String,
    /// The cover's address, when there is one.
    pub cover: Option<String>,
    /// Unix seconds the track would have started at, and when it ends.
    pub start: i64,
    pub end: i64,
}

#[derive(Default, Clone)]
pub struct DiscordState {
    client: Arc<Mutex<Option<(String, DiscordIpcClient)>>>,
}

impl DiscordState {
    /// A handle to the same connection, for a blocking thread.
    pub fn clone_handle(&self) -> Self {
        self.clone()
    }

    /// Shows the track; `false` when Discord could not be reached.
    pub fn set(&self, app_id: &str, presence: &Presence) -> bool {
        let mut slot = self
            .client
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if slot.as_ref().is_some_and(|(id, _)| id != app_id)
            && let Some((_, mut old)) = slot.take()
        {
            let _ = old.close();
        }
        if slot.is_none() {
            let mut client = DiscordIpcClient::new(app_id);
            if client.connect().is_err() {
                return false;
            }
            *slot = Some((app_id.to_string(), client));
        }
        let Some((_, client)) = slot.as_mut() else {
            return false;
        };
        let mut activity = Activity::new()
            .activity_type(ActivityType::Listening)
            .details(presence.title.as_str())
            .state(presence.artist.as_str())
            .timestamps(Timestamps::new().start(presence.start).end(presence.end));
        if let Some(cover) = &presence.cover {
            activity = activity.assets(Assets::new().large_image(cover.as_str()));
        }
        if client.set_activity(activity).is_err() {
            // The socket went away (Discord closed): start from scratch next time.
            *slot = None;
            return false;
        }
        true
    }

    /// Takes the status away and lets go of the socket.
    pub fn clear(&self) {
        let mut slot = self
            .client
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if let Some((_, mut client)) = slot.take() {
            let _ = client.clear_activity();
            let _ = client.close();
        }
    }
}
