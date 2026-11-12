//! The signed-in user's inbox, read only: notifications (`/activities`) and
//! messages (`/users/{me}/conversations…`).
//!
//! A notification is read by its `type`, and what it is about by its
//! `origin`'s own `kind` — never by guessing from the origin's shape, since a
//! track and a comment look alike. Message bodies have never been seen
//! signed in, so every field is looked for under several spellings and may be
//! missing: an unexpected key costs that one field, never the list.

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::{Playlist, Track, TrackOrPlaylist, User, text, time};
use crate::raw;

// --- notifications -----------------------------------------------------------

/// What happened, in the app's words rather than SoundCloud's types.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum NotificationKind {
    /// Someone liked your track or playlist (`favoriting`).
    Like,
    /// Someone reposted your track or playlist (`track-repost`, `playlist-repost`).
    Repost,
    /// Someone started following you (`affiliation`).
    Follow,
    /// Someone commented on your track (`comment`).
    Comment,
    /// Someone you follow posted a track or a playlist (`track`, `playlist`).
    Upload,
}

impl NotificationKind {
    /// SoundCloud's `type`, with the spellings it might plausibly use instead.
    fn from_type(value: &str) -> Option<Self> {
        Some(match value {
            "favoriting" | "favorite" | "like" | "track-like" | "playlist-like" => Self::Like,
            "track-repost" | "playlist-repost" | "repost" => Self::Repost,
            "affiliation" | "follow" | "following" => Self::Follow,
            "comment" | "track-comment" => Self::Comment,
            "track" | "playlist" => Self::Upload,
            _ => return None,
        })
    }
}

/// One notification: who did what, to which track or playlist.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Notification {
    /// SoundCloud's own id when it sends one, else built from what the
    /// notification is about, so it stays the same across pages and refreshes.
    pub id: String,
    pub kind: NotificationKind,
    pub created_at: Option<String>,
    /// Who did it; `None` when the entry names nobody this crate can read.
    pub user: Option<User>,
    /// What it is about: the track or playlist liked, reposted, commented on
    /// or posted. `None` for a follow, and when the origin could not be read.
    pub item: Option<TrackOrPlaylist>,
    /// The comment's text, for a comment.
    pub comment: Option<String>,
}

/// What an `origin` holds.
#[derive(Debug, Default)]
struct Origin {
    item: Option<TrackOrPlaylist>,
    comment: Option<String>,
    /// Whoever the origin names: the commenter, the follower.
    user: Option<User>,
}

const COMMENT_TEXT: &[&str] = &["body", "content", "text", "comment"];

impl Origin {
    /// Reads an origin by its own `kind`. One without a kind of its own is
    /// read as the notification's `type` names it (a `track-repost` is about
    /// a track); a like has no such name, so only its nested `track` or
    /// `playlist` can say what was liked.
    fn read(value: &Value, type_name: &str) -> Self {
        let Some(object) = value.as_object() else {
            return Self::default();
        };
        let named_by_type = match type_name {
            "track" | "track-repost" => "track",
            "playlist" | "playlist-repost" => "playlist",
            "comment" | "track-comment" => "comment",
            "affiliation" | "follow" | "following" => "user",
            _ => "",
        };
        let kind = object
            .get("kind")
            .and_then(Value::as_str)
            .unwrap_or(named_by_type);
        match kind {
            "track" | "playlist" => Self {
                item: thing_as(value, kind),
                ..Self::default()
            },
            "comment" => Self {
                item: nested_thing(object),
                comment: first_text(object, COMMENT_TEXT),
                user: object.get("user").and_then(user_from),
            },
            "user" => Self {
                user: user_from(value),
                ..Self::default()
            },
            // A wrapper (a like, a repost): what it is about sits inside it.
            _ => Self {
                item: nested_thing(object),
                user: object.get("user").and_then(user_from),
                ..Self::default()
            },
        }
    }
}

/// A notification; types this crate does not know are dropped, and anything
/// missing from a known one stays `None` instead of dropping the entry.
pub(crate) fn notification(raw: raw::Notification, me: u64) -> Option<Notification> {
    let type_name = raw
        .kind
        .as_ref()
        .and_then(Value::as_str)?
        .trim()
        .to_ascii_lowercase();
    let Some(kind) = NotificationKind::from_type(&type_name) else {
        tracing::debug!(kind = %type_name, "skipping a notification of an unknown type");
        return None;
    };
    let origin = raw
        .origin
        .as_ref()
        .map(|value| Origin::read(value, &type_name))
        .unwrap_or_default();
    // Who did it is never the person reading: if the entry names them, the
    // origin's person is the one who acted.
    let user = raw
        .user
        .as_ref()
        .and_then(user_from)
        .filter(|user| user.id != me)
        .or(origin.user);
    let created_at = raw.created_at.as_ref().and_then(time_of);
    let id = raw.uuid.as_ref().and_then(id_text).unwrap_or_else(|| {
        let about = origin.item.as_ref().map_or("", |item| match item {
            TrackOrPlaylist::Track(track) => track.urn.as_str(),
            TrackOrPlaylist::Playlist(playlist) => playlist.urn.as_str(),
        });
        format!(
            "{type_name}|{}|{}|{about}",
            user.as_ref().map_or(0, |user| user.id),
            created_at.as_deref().unwrap_or_default(),
        )
    });
    Some(Notification {
        id,
        kind,
        created_at,
        user,
        item: origin.item,
        comment: origin.comment.filter(|_| kind == NotificationKind::Comment),
    })
}

// --- messages ----------------------------------------------------------------

/// A conversation with one other person, as the inbox lists it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Conversation {
    /// SoundCloud's id for it when it sends one, else `"{me}:{other}"`.
    pub id: String,
    /// The other person, when the reply names them whole.
    pub user: Option<User>,
    /// Their id: what the thread is fetched by. `None` when nothing in the
    /// reply says who it is with.
    pub user_id: Option<u64>,
    pub last_message: Option<Message>,
    /// SoundCloud counts it unread; `None` when the reply does not say.
    pub unread: Option<bool>,
    /// When the last message was sent, else when the conversation last changed.
    pub updated_at: Option<String>,
}

/// One message of a conversation.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Message {
    /// SoundCloud's id when it sends one; else made up from when, who and what
    /// (starting with `~`, and `#2`, `#3`… on look-alikes in one page).
    pub id: String,
    /// What it says; empty when it only carries a track.
    pub text: String,
    pub sent_at: Option<String>,
    /// Sent by the signed-in user. `false` when the reply does not say who
    /// sent it.
    pub mine: bool,
    /// Who sent it, when the reply names them whole.
    pub sender: Option<User>,
    /// A track (or playlist) the message carries.
    pub item: Option<TrackOrPlaylist>,
}

const MESSAGE_ID: &[&str] = &["id", "urn", "message_id", "uuid"];
const MESSAGE_TEXT: &[&str] = &["content", "body", "message", "text"];
const MESSAGE_SENDER: &[&str] = &["sender", "from", "author", "user"];
const MESSAGE_SENDER_ID: &[&str] = &[
    "sender_urn",
    "sender_id",
    "from_urn",
    "from_id",
    "author_id",
    "user_urn",
    "user_id",
];
const MESSAGE_TIME: &[&str] = &["sent_at", "created_at", "timestamp", "date", "time"];

const CONVERSATION_ID: &[&str] = &["id", "urn", "conversation_id", "conversation_urn"];
const CONVERSATION_USER: &[&str] = &[
    "user",
    "other_user",
    "recipient",
    "partner",
    "correspondent",
    "with",
];
const CONVERSATION_USERS: &[&str] = &["users", "participants", "members"];
const CONVERSATION_LAST: &[&str] = &["last_message", "latest_message", "message", "last"];
const CONVERSATION_TIME: &[&str] = &[
    "last_message_at",
    "last_message_sent_at",
    "updated_at",
    "last_activity_at",
    "sent_at",
    "started_at",
    "created_at",
];

/// A message, from whichever spellings its body uses. One with neither text
/// nor a track says nothing and is dropped.
pub(crate) fn message(raw: raw::Loose, me: u64) -> Option<Message> {
    let text = message_text(&raw).unwrap_or_default();
    let item = attachment(&raw);
    if text.is_empty() && item.is_none() {
        tracing::debug!("skipping a message with nothing in it");
        return None;
    }
    // The sender as a whole user, or only as an id: a number or a URN in its
    // place, or an object without a numeric `id`.
    let named = MESSAGE_SENDER
        .iter()
        .find_map(|key| raw.get(*key).filter(|value| !value.is_null()));
    let sender = named.filter(|value| value.is_object()).and_then(user_from);
    let sender_id = sender
        .as_ref()
        .map(|user| user.id)
        .or_else(|| match named? {
            Value::Object(fields) => ["id", "urn"]
                .iter()
                .find_map(|key| fields.get(*key).and_then(user_id_of)),
            other => user_id_of(other),
        })
        .or_else(|| {
            MESSAGE_SENDER_ID
                .iter()
                .find_map(|key| raw.get(*key).and_then(user_id_of))
        });
    let sent_at = MESSAGE_TIME
        .iter()
        .find_map(|key| raw.get(*key).and_then(time_of));
    let id = MESSAGE_ID
        .iter()
        .find_map(|key| raw.get(*key).and_then(id_text))
        .unwrap_or_else(|| {
            // Made up, and marked so (`~`): repeats on a page are told apart later.
            let about = item.as_ref().map_or("", |item| match item {
                TrackOrPlaylist::Track(track) => track.urn.as_str(),
                TrackOrPlaylist::Playlist(playlist) => playlist.urn.as_str(),
            });
            format!(
                "~{}|{}|{:016x}",
                sent_at.as_deref().unwrap_or_default(),
                sender_id.unwrap_or_default(),
                fnv1a(&[text.as_bytes(), about.as_bytes()]),
            )
        });
    Some(Message {
        id,
        text,
        sent_at,
        mine: sender_id == Some(me),
        sender,
        item,
    })
}

/// Made-up ids of messages that are alike in every way the reply says (the
/// same «ок» from the same person, with no time) get `#2`, `#3`… in the order
/// SoundCloud lists them, so none is taken for a repeat of another and lost.
pub(crate) fn tell_apart(messages: &mut [Message]) {
    let mut seen = std::collections::HashMap::<String, u32>::new();
    for message in messages.iter_mut().filter(|m| m.id.starts_with('~')) {
        let count = seen.entry(message.id.clone()).or_default();
        *count += 1;
        if *count > 1 {
            message.id = format!("{}#{count}", message.id);
        }
    }
}

/// FNV-1a over a few byte strings: a short, stable fingerprint for a made-up id.
fn fnv1a(parts: &[&[u8]]) -> u64 {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in parts.iter().flat_map(|part| part.iter().chain(&[0xff])) {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x0100_0000_01b3);
    }
    hash
}

/// The text of a message: a string under one of its names, or one level
/// down when the name holds an object (`{ "message": { "body": … } }`).
fn message_text(raw: &raw::Loose) -> Option<String> {
    MESSAGE_TEXT.iter().find_map(|key| match raw.get(*key)? {
        Value::String(value) => text(Some(value.trim().to_owned())),
        Value::Object(inner) => first_text(inner, &["content", "body", "text"]),
        _ => None,
    })
}

/// What a message carries: a `track` or `playlist`, or an `attachment(s)`
/// read by its own kind.
fn attachment(raw: &raw::Loose) -> Option<TrackOrPlaylist> {
    nested_thing(raw).or_else(|| {
        let many = raw
            .get("attachments")
            .and_then(Value::as_array)
            .into_iter()
            .flatten();
        raw.get("attachment")
            .into_iter()
            .chain(many)
            .find_map(|value| thing_as(value, value.get("kind")?.as_str()?))
    })
}

/// A conversation, from whichever spellings its body uses. Who it is with
/// comes from its people, else from an id made of the two user ids, else
/// from a last message the other person sent. One with neither an id nor
/// anyone to talk to cannot be opened and is dropped.
pub(crate) fn conversation(raw: raw::Loose, me: u64) -> Option<Conversation> {
    let last_message = CONVERSATION_LAST
        .iter()
        .find_map(|key| raw.get(*key)?.as_object())
        .and_then(|body| message(body.clone(), me));
    let singles = CONVERSATION_USER.iter().filter_map(|key| raw.get(*key));
    let lists = CONVERSATION_USERS
        .iter()
        .filter_map(|key| raw.get(*key)?.as_array())
        .flatten();
    let other = singles
        .chain(lists)
        .filter(|value| value.is_object())
        .filter_map(user_from)
        .find(|user| user.id != me);
    let own_id = CONVERSATION_ID
        .iter()
        .find_map(|key| raw.get(*key).and_then(id_text));
    let from_message = last_message
        .as_ref()
        .filter(|message| !message.mine)
        .and_then(|message| message.sender.clone())
        .filter(|sender| sender.id != me);
    let user_id = other
        .as_ref()
        .map(|user| user.id)
        .or_else(|| own_id.as_deref().and_then(|id| other_in_pair(id, me)))
        .or_else(|| from_message.as_ref().map(|user| user.id));
    let user = other.or_else(|| from_message.filter(|sender| Some(sender.id) == user_id));
    let updated_at = last_message
        .as_ref()
        .and_then(|message| message.sent_at.clone())
        .or_else(|| {
            CONVERSATION_TIME
                .iter()
                .find_map(|key| raw.get(*key).and_then(time_of))
        });
    let Some(id) = own_id.or_else(|| user_id.map(|other| format!("{me}:{other}"))) else {
        tracing::debug!("skipping a conversation that names nobody");
        return None;
    };
    Some(Conversation {
        id,
        user,
        user_id,
        last_message,
        unread: unread_of(&raw),
        updated_at,
    })
}

/// Whether SoundCloud counts a conversation unread, by whichever flag it sends.
fn unread_of(raw: &raw::Loose) -> Option<bool> {
    let flag = |keys: &[&str]| keys.iter().find_map(|key| raw.get(*key)?.as_bool());
    if let Some(unread) = flag(&["unread", "is_unread"]) {
        return Some(unread);
    }
    if let Some(read) = flag(&["read", "is_read", "seen"]) {
        return Some(!read);
    }
    ["unread_count", "unread_messages_count", "unread_messages"]
        .iter()
        .find_map(|key| raw.get(*key)?.as_u64())
        .map(|count| count > 0)
}

/// The other side of a conversation id made of the two user ids — `123:456`,
/// as in the website's `/messages/123:456`, or the same with URNs. Anything
/// else (a hex id, three numbers) says nothing.
fn other_in_pair(id: &str, me: u64) -> Option<u64> {
    let numbers: Vec<u64> = id
        .split(':')
        .filter(|part| !part.is_empty() && part.bytes().all(|byte| byte.is_ascii_digit()))
        .filter_map(|part| part.parse().ok())
        .collect();
    match numbers.as_slice() {
        [a, b] if *a == me && *b != me => Some(*b),
        [a, b] if *b == me && *a != me => Some(*a),
        _ => None,
    }
}

/// How many conversations SoundCloud counts unread, from whichever of the
/// likely shapes its reply has: a bare number, `{ "count": 2 }` and its
/// cousins, or a list of the unread ones. `None` when it is none of these.
pub(crate) fn unread_count(body: &Value) -> Option<u32> {
    let count = |value: &Value| match value {
        Value::Number(number) => number.as_u64().and_then(|n| u32::try_from(n).ok()),
        Value::String(number) => number.trim().parse().ok(),
        Value::Array(items) => u32::try_from(items.len()).ok(),
        _ => None,
    };
    match body {
        Value::Object(fields) => [
            "unread",
            "count",
            "unread_count",
            "unread_conversations",
            "unread_conversations_count",
            "total",
            "total_unread",
            "collection",
            "conversations",
        ]
        .iter()
        .find_map(|key| fields.get(*key).and_then(count)),
        other => count(other),
    }
}

// --- reading loose JSON --------------------------------------------------------

/// `value` as `T`, or `None` (logged) when it is in another shape.
fn decode<T: DeserializeOwned>(value: &Value) -> Option<T> {
    T::deserialize(value)
        .map_err(|error| tracing::debug!(%error, "an inbox field in an unexpected shape"))
        .ok()
}

fn user_from(value: &Value) -> Option<User> {
    decode::<raw::User>(value).map(User::from_raw)
}

/// A track or a playlist, read as `kind`. A stub without a title is no use
/// for saying what something was about.
fn thing_as(value: &Value, kind: &str) -> Option<TrackOrPlaylist> {
    match kind {
        "track" => decode::<raw::Track>(value)
            .filter(raw::Track::is_complete)
            .map(|track| TrackOrPlaylist::Track(Track::from_raw(track))),
        "playlist" => decode::<raw::Playlist>(value)
            .filter(|playlist| text(playlist.title.clone()).is_some())
            .map(|playlist| TrackOrPlaylist::Playlist(Playlist::from_raw(playlist))),
        _ => None,
    }
}

/// What a wrapper is about: its `track` or `playlist`, each read by its own
/// kind where it has one.
fn nested_thing(object: &raw::Loose) -> Option<TrackOrPlaylist> {
    ["track", "playlist"].iter().find_map(|key| {
        let value = object.get(*key).filter(|value| value.is_object())?;
        let kind = value.get("kind").and_then(Value::as_str).unwrap_or(key);
        thing_as(value, kind)
    })
}

/// The first non-blank string among `keys`.
fn first_text(object: &raw::Loose, keys: &[&str]) -> Option<String> {
    keys.iter().find_map(|key| {
        let value = object.get(*key)?.as_str()?;
        text(Some(value.trim().to_owned()))
    })
}

/// An id as text, whether it came as a string or a number.
fn id_text(value: &Value) -> Option<String> {
    match value {
        Value::String(id) => text(Some(id.trim().to_owned())),
        Value::Number(id) => Some(id.to_string()),
        _ => None,
    }
}

/// A user's numeric id from a number, a numeric string or a URN
/// (`soundcloud:users:123`).
fn user_id_of(value: &Value) -> Option<u64> {
    match value {
        Value::Number(id) => id.as_u64(),
        Value::String(id) => {
            let id = id.trim();
            id.parse()
                .ok()
                .or_else(|| id.rsplit(':').next()?.parse().ok())
        }
        _ => None,
    }
}

/// A timestamp as an ISO string, whether it came as one or as an epoch number.
fn time_of(value: &Value) -> Option<String> {
    time::lenient_timestamp(value).ok().flatten()
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    const ME: u64 = 42;

    fn track(id: u64, title: &str) -> Value {
        json!({ "kind": "track", "id": id, "title": title, "user": { "id": 7, "username": "artist" } })
    }

    fn person(id: u64, name: &str) -> Value {
        json!({ "kind": "user", "id": id, "username": name })
    }

    fn read(entry: Value) -> Option<Notification> {
        notification(serde_json::from_value(entry).unwrap(), ME)
    }

    fn loose(body: Value) -> raw::Loose {
        serde_json::from_value(body).unwrap()
    }

    fn title_of(item: Option<&TrackOrPlaylist>) -> Option<&str> {
        match item? {
            TrackOrPlaylist::Track(track) => Some(&track.title),
            TrackOrPlaylist::Playlist(playlist) => Some(&playlist.title),
        }
    }

    #[test]
    fn a_like_says_what_was_liked() {
        let like = read(json!({
            "type": "favoriting",
            "created_at": "2026-11-12T08:00:00Z",
            "user": person(5, "fan"),
            "origin": track(1, "дуб OAK"),
        }))
        .unwrap();
        assert_eq!(like.kind, NotificationKind::Like);
        assert_eq!(like.user.unwrap().username, "fan");
        assert_eq!(title_of(like.item.as_ref()), Some("дуб OAK"));
        assert_eq!(like.comment, None);

        // A like that wraps what was liked, a playlist this time.
        let wrapped = read(json!({
            "type": "favoriting",
            "user": person(5, "fan"),
            "origin": { "kind": "like", "playlist": { "kind": "playlist", "id": 3, "title": "Этажи" } },
        }))
        .unwrap();
        assert!(
            matches!(wrapped.item, Some(TrackOrPlaylist::Playlist(ref p)) if p.title == "Этажи")
        );
    }

    #[test]
    fn the_origin_is_read_by_its_own_kind() {
        // A comment carries a body, a user and a track: as a track it would be read wrong.
        let comment = read(json!({
            "type": "comment",
            "user": person(5, "fan"),
            "origin": {
                "kind": "comment", "id": 99, "body": "  мурашки на 1:12 ",
                "user": person(5, "fan"), "track": track(1, "Kromka"),
            },
        }))
        .unwrap();
        assert_eq!(comment.kind, NotificationKind::Comment);
        assert_eq!(comment.comment.as_deref(), Some("мурашки на 1:12"));
        assert_eq!(title_of(comment.item.as_ref()), Some("Kromka"));

        // A track is a track whatever else it carries.
        let upload = read(json!({
            "type": "track",
            "user": person(7, "artist"),
            "origin": { "kind": "track", "id": 2, "title": "Apricots", "body": "not a comment" },
        }))
        .unwrap();
        assert_eq!(upload.kind, NotificationKind::Upload);
        assert_eq!(upload.comment, None);
        assert_eq!(title_of(upload.item.as_ref()), Some("Apricots"));

        // Without a kind of its own, the type names it.
        let repost = read(json!({
            "type": "playlist-repost",
            "user": person(5, "fan"),
            "origin": { "id": 3, "title": "ночь на 14-е" },
        }))
        .unwrap();
        assert!(matches!(repost.item, Some(TrackOrPlaylist::Playlist(_))));
    }

    #[test]
    fn a_follow_names_the_follower() {
        let follow = read(
            json!({ "type": "affiliation", "user": person(5, "fan"), "origin": person(5, "fan") }),
        )
        .unwrap();
        assert_eq!(follow.kind, NotificationKind::Follow);
        assert_eq!(follow.user.unwrap().id, 5);
        assert!(follow.item.is_none());

        // An entry that names the reader takes the follower from the origin.
        let named_me = read(
            json!({ "type": "affiliation", "user": person(ME, "me"), "origin": person(6, "new") }),
        )
        .unwrap();
        assert_eq!(named_me.user.unwrap().id, 6);
    }

    #[test]
    fn odd_notifications_degrade_instead_of_failing() {
        // Unknown types are dropped; so is an entry with no type at all.
        assert!(read(json!({ "type": "track-promoted", "origin": track(1, "ad") })).is_none());
        assert!(read(json!({ "origin": track(1, "t") })).is_none());

        // A user in an odd shape costs the face; a stub costs the title; an epoch time is read.
        let odd = read(json!({
            "type": "track-repost",
            "created_at": 1_793_621_497_000_u64,
            "user": { "id": "not a number", "username": "x" },
            "origin": { "kind": "track", "id": 1, "policy": "ALLOW" },
        }))
        .unwrap();
        assert_eq!(odd.kind, NotificationKind::Repost);
        assert!(odd.user.is_none());
        assert!(odd.item.is_none());
        assert_eq!(odd.created_at.as_deref(), Some("2026-11-02T12:11:37.000Z"));

        // No origin at all, and a type spelt in capitals.
        let bare = read(json!({ "type": "FAVORITING", "user": person(5, "fan") })).unwrap();
        assert_eq!(bare.kind, NotificationKind::Like);
        assert!(bare.item.is_none());
    }

    #[test]
    fn notification_ids_stay_put() {
        let entry = json!({
            "type": "favoriting", "created_at": "2026-11-12T08:00:00Z",
            "user": person(5, "fan"), "origin": track(1, "t"),
        });
        let a = read(entry.clone()).unwrap();
        let b = read(entry).unwrap();
        assert_eq!(a.id, b.id);
        assert!(a.id.contains("soundcloud:tracks:1"));
        let own =
            read(json!({ "type": "affiliation", "uuid": "abc-123", "user": person(5, "fan") }))
                .unwrap();
        assert_eq!(own.id, "abc-123");
    }

    #[test]
    fn messages_accept_every_spelling() {
        let cases = [
            json!({ "id": "m1", "content": "привет", "sender_urn": "soundcloud:users:42", "sent_at": "2026-11-12T08:00:00Z" }),
            json!({ "id": 2, "body": "привет", "sender_id": 42, "created_at": 1_793_621_497 }),
            json!({ "message": "привет", "sender": person(42, "me"), "timestamp": "2026-11-12T08:00:00Z" }),
            json!({ "text": "привет", "user_id": "42" }),
            json!({ "message": { "body": "привет" }, "from": person(42, "me") }),
        ];
        for case in cases {
            let message = message(loose(case.clone()), ME).expect("a message");
            assert_eq!(message.text, "привет", "{case}");
            assert!(message.mine, "{case}");
            assert!(!message.id.is_empty(), "{case}");
        }
    }

    #[test]
    fn a_sender_named_only_by_id_still_counts() {
        for case in [
            json!({ "content": "hi", "sender": "soundcloud:users:42" }),
            json!({ "content": "hi", "from": 42 }),
            json!({ "content": "hi", "sender": { "urn": "soundcloud:users:42", "username": "me" } }),
            json!({ "content": "hi", "author": "42" }),
        ] {
            let message = message(loose(case.clone()), ME).expect("a message");
            assert!(message.mine, "{case}");
            assert!(message.sender.is_none(), "{case}");
        }
        let theirs = message(loose(json!({ "content": "hi", "sender": 7 })), ME).unwrap();
        assert!(!theirs.mine);
    }

    #[test]
    fn made_up_ids_never_merge_two_messages() {
        let mut messages: Vec<Message> = [
            json!({ "content": "ок", "sender_id": 7 }),
            json!({ "content": "ок", "sender_id": 7 }),
            json!({ "content": "ок", "sender_id": 42 }),
            json!({ "id": "real", "content": "ок", "sender_id": 7 }),
        ]
        .into_iter()
        .filter_map(|body| message(loose(body), ME))
        .collect();
        tell_apart(&mut messages);
        let ids: Vec<&str> = messages.iter().map(|m| m.id.as_str()).collect();
        assert!(ids[0].starts_with('~'));
        assert_eq!(ids[1], format!("{}#2", ids[0]));
        assert_ne!(ids[2], ids[0]);
        assert_eq!(ids[3], "real");
        // The same message read twice gets the same id.
        let again = message(loose(json!({ "content": "ок", "sender_id": 7 })), ME).unwrap();
        assert_eq!(again.id, ids[0]);
    }

    #[test]
    fn a_message_can_carry_a_track() {
        let shared = message(
            loose(
                json!({ "id": "m", "content": "", "sender_id": 7, "track": track(1, "Apricots") }),
            ),
            ME,
        )
        .unwrap();
        assert!(!shared.mine);
        assert_eq!(shared.text, "");
        assert_eq!(title_of(shared.item.as_ref()), Some("Apricots"));

        let attached = message(
            loose(json!({ "content": "вот", "attachments": [{ "kind": "image" }, track(2, "Kromka")] })),
            ME,
        )
        .unwrap();
        assert_eq!(title_of(attached.item.as_ref()), Some("Kromka"));
        // Nobody said who sent it: it is not taken as the reader's own.
        assert!(!attached.mine);

        // Nothing in it at all.
        assert!(message(loose(json!({ "id": "x", "sender_id": 7 })), ME).is_none());
    }

    #[test]
    fn a_conversation_finds_the_other_person() {
        let listed = conversation(
            loose(json!({
                "id": "42:7",
                "users": [person(ME, "me"), person(7, "Kate NV")],
                "last_message": { "content": "увидимся", "sender_id": 7, "sent_at": "2026-11-12T08:00:00Z" },
                "read": false,
            })),
            ME,
        )
        .unwrap();
        assert_eq!(listed.user.as_ref().unwrap().username, "Kate NV");
        assert_eq!(listed.user_id, Some(7));
        assert_eq!(listed.unread, Some(true));
        assert_eq!(listed.updated_at.as_deref(), Some("2026-11-12T08:00:00Z"));
        assert_eq!(listed.last_message.unwrap().text, "увидимся");

        // Only an id made of the two users.
        let paired = conversation(
            loose(json!({ "id": "soundcloud:users:7:soundcloud:users:42", "summary": "?" })),
            ME,
        )
        .unwrap();
        assert_eq!(paired.user_id, Some(7));
        assert!(paired.user.is_none());
        assert_eq!(paired.unread, None);

        // Only a last message from them, and an unread count.
        let messaged = conversation(
            loose(json!({ "latest_message": { "body": "эй", "sender": person(9, "bicep") }, "unread_count": 2 })),
            ME,
        )
        .unwrap();
        assert_eq!(messaged.id, "42:9");
        assert_eq!(messaged.user.unwrap().username, "bicep");
        assert_eq!(messaged.unread, Some(true));

        // A hex id says nothing about anyone; nobody named means nothing to open.
        assert!(
            conversation(loose(json!({ "id": "5f3a2b" })), ME)
                .unwrap()
                .user_id
                .is_none()
        );
        assert!(conversation(loose(json!({ "read": true })), ME).is_none());
    }

    #[test]
    fn unread_counts_come_in_several_shapes() {
        assert_eq!(unread_count(&json!(3)), Some(3));
        assert_eq!(unread_count(&json!({ "count": 2 })), Some(2));
        assert_eq!(unread_count(&json!({ "unread_count": "4" })), Some(4));
        assert_eq!(
            unread_count(&json!({ "unread": true, "total": 1 })),
            Some(1)
        );
        assert_eq!(unread_count(&json!({ "collection": [{}, {}] })), Some(2));
        assert_eq!(unread_count(&json!([])), Some(0));
        assert_eq!(unread_count(&json!({ "something": "else" })), None);
    }

    #[test]
    fn pair_ids_are_read_strictly() {
        assert_eq!(other_in_pair("42:7", ME), Some(7));
        assert_eq!(other_in_pair("7:42", ME), Some(7));
        assert_eq!(other_in_pair("1:2", ME), None);
        assert_eq!(other_in_pair("42:7:9", ME), None);
        assert_eq!(other_in_pair("42", ME), None);
    }
}
