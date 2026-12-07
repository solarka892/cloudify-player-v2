//! The signed-in user's notifications (`/activities`), read only.
//!
//! A notification is read by its `type`, and what it is about by its
//! `origin`'s own `kind` — never by guessing from the origin's shape, since a
//! track and a comment look alike. Entries have never been seen signed in,
//! so what was liked, reposted or commented on is looked for in every place
//! it could plausibly be: the `origin` itself, a wrapper's `track` /
//! `playlist` / `item` / `object`…, or the entry's own `track` / `playlist`
//! (the shape of the stream's entries). Where only an id or a URN arrives,
//! the entry says what to fetch, and `Client::activities` fills it in. An
//! unexpected key costs that one part, never the list.

use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::{Playlist, Track, TrackOrPlaylist, User, text, time};
use crate::raw;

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
    /// or posted. `None` for a follow, and when it could not be found.
    pub item: Option<TrackOrPlaylist>,
    /// The comment's text, for a comment.
    pub comment: Option<String>,
}

/// A track or a playlist the entry names only by id: to be fetched.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub(crate) enum Wanted {
    Track(u64),
    Playlist(u64),
}

impl Wanted {
    fn urn(self) -> String {
        match self {
            Self::Track(id) => format!("soundcloud:tracks:{id}"),
            Self::Playlist(id) => format!("soundcloud:playlists:{id}"),
        }
    }
}

/// A notification as read from one entry, and what is still to be fetched
/// to say what it is about.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Draft {
    pub notification: Notification,
    /// Set only while `notification.item` is `None`.
    pub wanted: Option<Wanted>,
}

/// Whether something is a track or a playlist.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Thing {
    Track,
    Playlist,
}

impl Thing {
    fn of_kind(kind: &str) -> Option<Self> {
        match kind {
            "track" => Some(Self::Track),
            "playlist" => Some(Self::Playlist),
            _ => None,
        }
    }

    /// For something with neither a kind nor a type to name it (a
    /// `favoriting`'s bare origin): a playlist by what only playlists have, a
    /// track by its title. Comments have no title, so one is never taken for
    /// a track.
    fn guess(object: &raw::Loose) -> Option<Self> {
        if ["track_count", "tracks", "is_album", "set_type"]
            .iter()
            .any(|key| object.contains_key(*key))
        {
            Some(Self::Playlist)
        } else if object.contains_key("title") {
            Some(Self::Track)
        } else {
            None
        }
    }

    /// What the notification's `type` says it is about, when it says.
    fn named_by(type_name: &str) -> Option<Self> {
        match type_name {
            "track" | "track-repost" | "track-like" | "comment" | "track-comment" => {
                Some(Self::Track)
            }
            "playlist" | "playlist-repost" | "playlist-like" => Some(Self::Playlist),
            _ => None,
        }
    }
}

/// What a search for the thing found: the whole of it, only its id, or nothing.
#[derive(Debug, Default)]
enum Found {
    Item(Box<TrackOrPlaylist>),
    Wanted(Wanted),
    #[default]
    Nothing,
}

impl Found {
    /// The better of the two: a whole thing beats an id beats nothing; the
    /// first wins a tie.
    fn or(self, other: impl FnOnce() -> Self) -> Self {
        match self {
            Self::Item(_) => self,
            Self::Wanted(_) => match other() {
                found @ Self::Item(_) => found,
                _ => self,
            },
            Self::Nothing => other(),
        }
    }
}

/// Where a wrapper may hold what it is about, each with what it must be.
const NESTED: &[(&str, Option<Thing>)] = &[
    ("track", Some(Thing::Track)),
    ("playlist", Some(Thing::Playlist)),
    ("item", None),
    ("object", None),
    ("target", None),
    ("resource", None),
    ("origin", None),
    ("like", None),
    ("favoriting", None),
    ("repost", None),
    ("comment", None),
    ("track_urn", Some(Thing::Track)),
    ("playlist_urn", Some(Thing::Playlist)),
];

/// How deep wrappers are looked into: `{ origin: { like: { track } } }` at most.
const DEPTH: u8 = 3;

const COMMENT_TEXT: &[&str] = &["body", "content", "text", "comment"];

/// A notification; types this crate does not know are dropped, and anything
/// missing from a known one stays `None` instead of dropping the entry.
pub(crate) fn notification(raw: raw::Loose, me: u64) -> Option<Draft> {
    let type_name = ["type", "activity_type"]
        .iter()
        .find_map(|key| raw.get(*key)?.as_str())?
        .trim()
        .to_ascii_lowercase();
    let Some(kind) = NotificationKind::from_type(&type_name) else {
        tracing::debug!(kind = %type_name, "skipping a notification of an unknown type");
        return None;
    };
    let origin = raw.get("origin").filter(|value| !value.is_null());
    let origin_kind = origin
        .and_then(|value| value.get("kind"))
        .and_then(Value::as_str);
    let hint = Thing::named_by(&type_name);

    // What it is about: in the origin first, then in the entry itself.
    let found = if kind == NotificationKind::Follow {
        Found::Nothing
    } else {
        origin
            .map_or(Found::Nothing, |value| thing(value, hint, DEPTH))
            .or(|| wrapped(&raw, hint, DEPTH))
    };
    let (item, wanted) = match found {
        Found::Item(item) => (Some(*item), None),
        Found::Wanted(wanted) => (None, Some(wanted)),
        Found::Nothing => (None, None),
    };

    // Whoever the origin names: the follower, the commenter, the one who
    // liked. A track's or a playlist's own `user` is who posted it, not who
    // acted.
    let origin_person = origin.and_then(|value| {
        let names_a_user = origin_kind == Some("user")
            || (origin_kind.is_none() && kind == NotificationKind::Follow);
        if names_a_user {
            user_from(value)
        } else if matches!(origin_kind, Some("track" | "playlist")) {
            None
        } else {
            value.get("user").and_then(user_from)
        }
    });
    // Who did it is never the person reading: if the entry names them, the
    // origin's person is the one who acted.
    let user = raw
        .get("user")
        .and_then(user_from)
        .filter(|user| user.id != me)
        .or(origin_person.filter(|user| user.id != me));

    let comment = (kind == NotificationKind::Comment)
        .then(|| comment_text(origin, origin_kind, &raw))
        .flatten();

    let created_at = raw.get("created_at").and_then(time_of);
    let id = raw.get("uuid").and_then(id_text).unwrap_or_else(|| {
        let about = match (&item, wanted) {
            (Some(TrackOrPlaylist::Track(track)), _) => track.urn.clone(),
            (Some(TrackOrPlaylist::Playlist(playlist)), _) => playlist.urn.clone(),
            (None, Some(wanted)) => wanted.urn(),
            (None, None) => String::new(),
        };
        format!(
            "{type_name}|{}|{}|{about}",
            user.as_ref().map_or(0, |user| user.id),
            created_at.as_deref().unwrap_or_default(),
        )
    });
    Some(Draft {
        notification: Notification {
            id,
            kind,
            created_at,
            user,
            item,
            comment,
        },
        wanted,
    })
}

/// The comment's text: the origin's own when it is the comment, else an
/// entry-level `comment` (a string, or an object holding the text).
fn comment_text(
    origin: Option<&Value>,
    origin_kind: Option<&str>,
    raw: &raw::Loose,
) -> Option<String> {
    let from_origin = origin
        .filter(|_| matches!(origin_kind, None | Some("comment")))
        .and_then(Value::as_object)
        .and_then(|object| first_text(object, COMMENT_TEXT));
    from_origin.or_else(|| match raw.get("comment")? {
        Value::String(body) => text(Some(body.trim().to_owned())),
        Value::Object(object) => first_text(object, COMMENT_TEXT),
        _ => None,
    })
}

/// The track or playlist `value` is, or holds. Read by its own `kind` when
/// it has one; without one, as `hint` names it, or else as a wrapper.
fn thing(value: &Value, hint: Option<Thing>, depth: u8) -> Found {
    match value {
        Value::String(urn) => wanted_by_urn(urn).map_or(Found::Nothing, Found::Wanted),
        Value::Object(object) => {
            let as_thing = match object.get("kind").and_then(Value::as_str) {
                Some(kind) => Thing::of_kind(kind),
                None if is_wrapper(object) => None,
                None => hint.or_else(|| Thing::guess(object)),
            };
            match as_thing {
                Some(thing) => whole(value, thing)
                    .map(|item| Found::Item(Box::new(item)))
                    .or_else(|| wanted_of(object, thing).map(Found::Wanted))
                    .unwrap_or_default(),
                // A like, a repost, a comment: what it is about sits inside it.
                None => wrapped(object, hint, depth),
            }
        }
        _ => Found::Nothing,
    }
}

/// What a wrapper (or the entry itself) holds under one of its [`NESTED`] keys.
fn wrapped(object: &raw::Loose, hint: Option<Thing>, depth: u8) -> Found {
    let Some(deeper) = depth.checked_sub(1) else {
        return Found::Nothing;
    };
    NESTED
        .iter()
        .filter_map(|(key, must_be)| {
            let value = object.get(*key).filter(|value| !value.is_null())?;
            Some((value, must_be.or(hint)))
        })
        .fold(Found::Nothing, |best, (value, hint)| {
            best.or(|| thing(value, hint, deeper))
        })
}

/// An object without a kind of its own that only wraps something: it has
/// no title of its own but holds one of the [`NESTED`] keys.
fn is_wrapper(object: &raw::Loose) -> bool {
    !object.contains_key("title")
        && NESTED
            .iter()
            .any(|(key, _)| object.get(*key).is_some_and(|value| !value.is_null()))
}

/// The whole thing, read as `thing`. A stub without a title is no use for
/// saying what something was about.
fn whole(value: &Value, thing: Thing) -> Option<TrackOrPlaylist> {
    match thing {
        Thing::Track => decode::<raw::Track>(value)
            .filter(raw::Track::is_complete)
            .map(|track| TrackOrPlaylist::Track(Track::from_raw(track))),
        Thing::Playlist => decode::<raw::Playlist>(value)
            .filter(|playlist| text(playlist.title.clone()).is_some())
            .map(|playlist| TrackOrPlaylist::Playlist(Playlist::from_raw(playlist))),
    }
}

/// A stub's id, to fetch it by: its `urn` (which also says what it is), or
/// its `id` as a number or a numeric string.
fn wanted_of(object: &raw::Loose, thing: Thing) -> Option<Wanted> {
    object
        .get("urn")
        .and_then(Value::as_str)
        .and_then(wanted_by_urn)
        .or_else(|| {
            let id = match object.get("id")? {
                Value::Number(id) => id.as_u64(),
                Value::String(id) => id.trim().parse().ok(),
                _ => None,
            }?;
            Some(match thing {
                Thing::Track => Wanted::Track(id),
                Thing::Playlist => Wanted::Playlist(id),
            })
        })
}

/// `soundcloud:tracks:123` or `soundcloud:playlists:123`; anything else
/// (a user, a comment, a system playlist) names nothing to fetch.
fn wanted_by_urn(urn: &str) -> Option<Wanted> {
    let mut parts = urn.trim().split(':');
    if parts.next()? != "soundcloud" {
        return None;
    }
    let collection = parts.next()?;
    let id: u64 = parts.next()?.parse().ok()?;
    if parts.next().is_some() {
        return None;
    }
    match collection {
        "tracks" => Some(Wanted::Track(id)),
        "playlists" => Some(Wanted::Playlist(id)),
        _ => None,
    }
}

// --- reading loose JSON --------------------------------------------------------

/// `value` as `T`, or `None` (logged) when it is in another shape.
fn decode<T: DeserializeOwned>(value: &Value) -> Option<T> {
    T::deserialize(value)
        .map_err(|error| tracing::debug!(%error, "a notification field in an unexpected shape"))
        .ok()
}

fn user_from(value: &Value) -> Option<User> {
    value
        .is_object()
        .then(|| decode::<raw::User>(value).map(User::from_raw))
        .flatten()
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
        json!({ "kind": "track", "id": id, "title": title, "user": { "id": ME, "username": "me" } })
    }

    fn person(id: u64, name: &str) -> Value {
        json!({ "kind": "user", "id": id, "username": name })
    }

    fn draft(entry: Value) -> Option<Draft> {
        notification(serde_json::from_value(entry).unwrap(), ME)
    }

    fn read(entry: Value) -> Option<Notification> {
        draft(entry).map(|draft| draft.notification)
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
    fn a_like_is_found_wherever_the_entry_keeps_it() {
        let shapes = [
            // The stream's shape: the thing beside `user`, no origin at all.
            json!({ "type": "track-like", "user": person(5, "fan"), "track": track(1, "дуб OAK") }),
            json!({ "type": "favoriting", "user": person(5, "fan"), "origin": null, "track": track(1, "дуб OAK") }),
            // A wrapper without a kind, or the thing under another name.
            json!({ "type": "favoriting", "user": person(5, "fan"), "origin": { "track": track(1, "дуб OAK") } }),
            json!({ "type": "favoriting", "user": person(5, "fan"), "origin": { "item": track(1, "дуб OAK") } }),
            json!({ "type": "favoriting", "user": person(5, "fan"), "object": track(1, "дуб OAK") }),
            json!({ "type": "like", "user": person(5, "fan"), "item": track(1, "дуб OAK") }),
            // Two wrappers deep.
            json!({ "type": "favoriting", "origin": { "kind": "like", "user": person(5, "fan"), "like": { "track": track(1, "дуб OAK") } } }),
            // A track without a kind, named by the type.
            json!({ "type": "track-like", "user": person(5, "fan"), "origin": { "id": 1, "title": "дуб OAK" } }),
            // Neither a kind nor a type to name it: a title makes it a track.
            json!({ "type": "favoriting", "user": person(5, "fan"), "origin": { "id": 1, "title": "дуб OAK", "duration": 1 } }),
        ];
        for shape in shapes {
            let like = read(shape.clone()).expect("a notification");
            assert_eq!(like.kind, NotificationKind::Like, "{shape}");
            assert_eq!(title_of(like.item.as_ref()), Some("дуб OAK"), "{shape}");
            assert_eq!(like.user.map(|user| user.id), Some(5), "{shape}");
        }
    }

    #[test]
    fn a_like_named_only_by_id_asks_for_it() {
        let cases = [
            (
                json!({ "type": "favoriting", "user": person(5, "fan"), "origin": { "kind": "track", "id": 1 } }),
                Wanted::Track(1),
            ),
            (
                json!({ "type": "favoriting", "user": person(5, "fan"), "origin": "soundcloud:tracks:7" }),
                Wanted::Track(7),
            ),
            (
                json!({ "type": "favoriting", "user": person(5, "fan"), "origin": { "kind": "like", "track_urn": "soundcloud:tracks:8" } }),
                Wanted::Track(8),
            ),
            (
                json!({ "type": "favoriting", "user": person(5, "fan"), "origin": { "kind": "like", "playlist": { "urn": "soundcloud:playlists:9" } } }),
                Wanted::Playlist(9),
            ),
            (
                json!({ "type": "playlist-like", "user": person(5, "fan"), "origin": { "id": "10" } }),
                Wanted::Playlist(10),
            ),
        ];
        for (shape, wanted) in cases {
            let draft = draft(shape.clone()).expect("a notification");
            assert!(draft.notification.item.is_none(), "{shape}");
            assert_eq!(draft.wanted, Some(wanted), "{shape}");
            assert!(draft.notification.id.contains(&wanted.urn()), "{shape}");
        }

        // A whole thing anywhere beats an id somewhere else.
        let both = draft(json!({
            "type": "favoriting",
            "origin": { "kind": "track", "id": 1 },
            "track": track(1, "дуб OAK"),
        }))
        .unwrap();
        assert_eq!(title_of(both.notification.item.as_ref()), Some("дуб OAK"));
        assert_eq!(both.wanted, None);

        // A user or a comment URN names nothing to fetch.
        let nothing =
            draft(json!({ "type": "favoriting", "origin": "soundcloud:users:5" })).unwrap();
        assert_eq!(nothing.wanted, None);
        assert!(nothing.notification.item.is_none());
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

        // A comment beside the track, as the stream would put it.
        let beside = read(json!({
            "type": "comment",
            "user": person(5, "fan"),
            "comment": { "body": "огонь" },
            "track": track(1, "Kromka"),
        }))
        .unwrap();
        assert_eq!(beside.comment.as_deref(), Some("огонь"));
        assert_eq!(title_of(beside.item.as_ref()), Some("Kromka"));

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

        // A liked track's own `user` is who posted it (the reader), not who liked it.
        let anonymous =
            read(json!({ "type": "favoriting", "origin": track(1, "дуб OAK") })).unwrap();
        assert!(anonymous.user.is_none());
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

        // A user in an odd shape costs the face; a stub asks for its title; an epoch time is read.
        let odd = draft(json!({
            "type": "track-repost",
            "created_at": 1_793_621_497_000_u64,
            "user": { "id": "not a number", "username": "x" },
            "origin": { "kind": "track", "id": 1, "policy": "ALLOW" },
        }))
        .unwrap();
        assert_eq!(odd.notification.kind, NotificationKind::Repost);
        assert!(odd.notification.user.is_none());
        assert!(odd.notification.item.is_none());
        assert_eq!(odd.wanted, Some(Wanted::Track(1)));
        assert_eq!(
            odd.notification.created_at.as_deref(),
            Some("2026-11-02T12:11:37.000Z")
        );

        // No origin at all, and a type spelt in capitals.
        let bare = draft(json!({ "type": "FAVORITING", "user": person(5, "fan") })).unwrap();
        assert_eq!(bare.notification.kind, NotificationKind::Like);
        assert!(bare.notification.item.is_none());
        assert_eq!(bare.wanted, None);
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
    fn urns_are_read_strictly() {
        assert_eq!(
            wanted_by_urn("soundcloud:tracks:12"),
            Some(Wanted::Track(12))
        );
        assert_eq!(
            wanted_by_urn(" soundcloud:playlists:3 "),
            Some(Wanted::Playlist(3))
        );
        assert_eq!(wanted_by_urn("soundcloud:users:12"), None);
        assert_eq!(wanted_by_urn("soundcloud:tracks:x"), None);
        assert_eq!(wanted_by_urn("soundcloud:tracks:1:2"), None);
        assert_eq!(wanted_by_urn("tracks:1"), None);
    }
}
