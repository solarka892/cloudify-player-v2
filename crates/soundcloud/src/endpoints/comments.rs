//! Writing a comment on a track, and deleting one of your own.
//!
//! Both are writes behind DataDome (see `writes.rs`): a refusal comes back as
//! `BotFiltered`, never as success. ⚠️ The routes answered "who are you?"
//! signed out, so they exist; the body of the `POST` and the shape of its
//! reply have never been seen (see `docs/soundcloud-api.md`, "Comments"). The
//! reply is therefore read leniently, and an empty or odd one still counts as
//! accepted: what matters is the status, not the echo.

use reqwest::Method;
use serde_json::{Map, Value, json};

use crate::client::Client;
use crate::error::{Error, Result};
use crate::model::{Comment, User};
use crate::raw;

/// The longest comment sent, in characters (Unicode scalar values).
/// ⚠️ SoundCloud's own limit is believed to be about this; not measured.
pub const MAX_COMMENT_CHARS: usize = 1000;

impl Client {
    /// Leaves a comment on a track, at `timestamp_ms` into it when given (a
    /// timed comment, shown over the waveform) or on the track as a whole.
    ///
    /// The answer is the comment as SoundCloud sent it back, or `None` when
    /// it took the comment but sent back nothing usable (an empty body, an
    /// unknown shape, no id): the caller keeps the one it built itself.
    pub async fn post_comment(
        &self,
        track_id: u64,
        body: &str,
        timestamp_ms: Option<u64>,
    ) -> Result<Option<Comment>> {
        let body = body.trim();
        if body.is_empty() {
            return Err(Error::invalid("a comment needs some text"));
        }
        if body.chars().count() > MAX_COMMENT_CHARS {
            return Err(Error::invalid("the comment is too long"));
        }
        let mut comment = Map::new();
        comment.insert("body".into(), json!(body));
        if let Some(at) = timestamp_ms {
            comment.insert("timestamp".into(), json!(at));
        }
        let url = self.api_url(&format!("/tracks/{track_id}/comments"), &[]);
        let reply = self
            .write_json(Method::POST, url, &json!({ "comment": comment }))
            .await;
        // A reply that is not JSON at all is still a success: the status said so.
        let reply = match reply {
            Ok(reply) => reply,
            Err(Error::Decode(why)) => {
                tracing::debug!(%why, "comment accepted with a reply that is not JSON");
                Value::Null
            }
            Err(error) => return Err(error),
        };
        Ok(comment_from_reply(&reply, body, timestamp_ms))
    }

    /// Deletes one of your own comments. ⚠️ `DELETE /comments/{id}` (with
    /// `{}`); the nested `/tracks/{id}/comments/{id}` is not used.
    pub async fn delete_comment(&self, comment_id: u64) -> Result<()> {
        let url = self.api_url(&format!("/comments/{comment_id}"), &[]);
        self.write(Method::DELETE, url).await
    }
}

/// The comment in whatever SoundCloud answered to a `POST`: the object itself
/// or under `comment`, its id a number, a numeric string or the tail of a
/// `urn`. What the reply leaves out is taken from what was sent; without an
/// id there is nothing to delete it by later, so it is `None`.
fn comment_from_reply(reply: &Value, sent: &str, sent_at: Option<u64>) -> Option<Comment> {
    let object = match reply.get("comment") {
        Some(inner) if inner.is_object() => inner,
        _ => reply,
    }
    .as_object()?;
    let id = number(object.get("id")).or_else(|| {
        object
            .get("urn")
            .and_then(Value::as_str)
            .and_then(|urn| urn.rsplit(':').next())
            .and_then(|tail| tail.parse().ok())
    })?;
    let body = object
        .get("body")
        .and_then(Value::as_str)
        .filter(|body| !body.trim().is_empty())
        .unwrap_or(sent);
    Some(Comment {
        id,
        body: body.to_owned(),
        timestamp_ms: number(object.get("timestamp")).or(sent_at),
        created_at: object
            .get("created_at")
            .and_then(Value::as_str)
            .filter(|at| !at.is_empty())
            .map(str::to_owned),
        user: object
            .get("user")
            .and_then(|user| serde_json::from_value::<raw::User>(user.clone()).ok())
            .map(User::from_raw),
    })
}

/// A whole number sent as a number (a float is rounded) or as a string.
fn number(value: Option<&Value>) -> Option<u64> {
    match value? {
        Value::Number(n) => n
            .as_u64()
            .or_else(|| n.as_f64().filter(|f| *f >= 0.0).map(|f| f.round() as u64)),
        Value::String(s) => s.trim().parse().ok(),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_comment_is_found_bare_or_wrapped() {
        let bare = json!({ "id": 5, "body": "hi", "timestamp": 1200, "user": { "id": 1, "username": "me" } });
        let comment = comment_from_reply(&bare, "hi", None).unwrap();
        assert_eq!(comment.id, 5);
        assert_eq!(comment.timestamp_ms, Some(1200));
        assert_eq!(comment.user.unwrap().username, "me");

        let wrapped = json!({ "comment": { "id": "6", "body": "" } });
        let comment = comment_from_reply(&wrapped, "sent", Some(3000)).unwrap();
        assert_eq!((comment.id, comment.body.as_str()), (6, "sent"));
        assert_eq!(comment.timestamp_ms, Some(3000));

        let by_urn = json!({ "urn": "soundcloud:comments:77" });
        assert_eq!(comment_from_reply(&by_urn, "x", None).unwrap().id, 77);
    }

    #[test]
    fn nothing_usable_is_none() {
        assert!(comment_from_reply(&Value::Null, "x", None).is_none());
        assert!(comment_from_reply(&json!({}), "x", None).is_none());
        assert!(comment_from_reply(&json!({ "body": "no id" }), "x", None).is_none());
        assert!(comment_from_reply(&json!([1, 2]), "x", None).is_none());
    }
}
