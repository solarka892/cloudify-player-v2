//! The signed-in user's inbox: notifications and messages, read only.
//!
//! Nothing here writes. Sending a message is closed to third-party apps, and
//! SoundCloud has no "mark as seen" for notifications, so the app keeps what
//! has been seen on its own. Every call needs a session and is refused
//! locally, without a request, when there is none.

use serde_json::Value;

use crate::client::Client;
use crate::error::Result;
use crate::http::Kind;
use crate::model::{
    Conversation, Message, Notification, conversation, message, notification, tell_apart,
    unread_count,
};
use crate::paging::{Page, PageRequest};

impl Client {
    /// Notifications, newest first: likes, reposts, follows and comments on
    /// what the user posted, and new posts from the people they follow.
    pub async fn activities(&self, page: PageRequest) -> Result<Page<Notification>> {
        let me = self.my_user_id().await?;
        self.page("/activities", &[], page, Kind::PrivateRead, |raw| {
            notification(raw, me)
        })
        .await
    }

    /// The conversations, as SoundCloud lists them (latest first, as far as
    /// is known).
    pub async fn conversations(&self, page: PageRequest) -> Result<Page<Conversation>> {
        let me = self.my_user_id().await?;
        let path = format!("/users/{me}/conversations");
        self.page(&path, &[], page, Kind::PrivateRead, |raw| {
            conversation(raw, me)
        })
        .await
    }

    /// The messages of the conversation with `other_id`. Their order is
    /// SoundCloud's; show them by `sent_at`.
    pub async fn conversation_messages(
        &self,
        other_id: u64,
        page: PageRequest,
    ) -> Result<Page<Message>> {
        let me = self.my_user_id().await?;
        let path = format!("/users/{me}/conversations/{other_id}/messages");
        let mut page = self
            .page(&path, &[], page, Kind::PrivateRead, |raw| message(raw, me))
            .await?;
        tell_apart(&mut page.items);
        Ok(page)
    }

    /// How many conversations SoundCloud counts unread; `None` when its reply
    /// says it in a shape this crate does not know.
    pub async fn unread_conversations(&self) -> Result<Option<u32>> {
        let me = self.my_user_id().await?;
        let url = self.api_url(&format!("/users/{me}/conversations/unread"), &[]);
        let body: Value = self.get_json(url, Kind::PrivateRead).await?;
        Ok(unread_count(&body))
    }
}
