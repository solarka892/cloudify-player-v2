//! «Помощник»: a request in the person's own words («удали все лайки за
//! сентябрь 2025», «включи что-нибудь медленное на английском под дождь»,
//! «сделай плейлист под пробежку на 40 минут») becomes a short list of steps
//! the app knows how to do. The model never sees the library: it names
//! *which* tracks by a filter (liked between two dates, by an artist, of a
//! genre…), and the app finds them, counts them, and asks before anything it
//! cannot simply take back. The answer is one strict shape, checked here.
//!
//! What leaves the app: the request, the last few turns of this
//! conversation, and a short context the frontend gathers (today's date,
//! what plays, the names of your own playlists, the open page).

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::provider::Prompt;
use crate::{Error, Result};

/// Everything the app can be asked to do. Mirrored by `StepKind` in `src/api/ai.ts`.
pub const DOS: [&str; 33] = [
    // The selection («Моя волна»).
    "mix",
    "mix_reset",
    // The player.
    "play",
    "pause",
    "resume",
    "next",
    "previous",
    "shuffle",
    "repeat",
    "volume",
    "seek",
    "speed",
    "sleep",
    "queue_add",
    "queue_clear",
    "radio",
    // The library.
    "like",
    "unlike",
    "play_filter",
    "playlist_create",
    "playlist_add",
    "playlist_delete",
    "playlist_rename",
    "follow",
    "unfollow",
    "repost",
    // Questions the app answers from its own data.
    "count",
    "top",
    "why",
    "now",
    // The window.
    "open",
    "setting",
    // Nothing to do: the reply is the whole answer.
    "say",
];

/// What `play` and `queue_add` look for.
pub const WHATS: [&str; 7] = [
    "track", "artist", "playlist", "album", "likes", "mix", "search",
];
/// Pages `open` knows.
pub const PAGES: [&str; 20] = [
    "home",
    "search",
    "library",
    "likes",
    "playlists",
    "albums",
    "reposts",
    "followings",
    "stations",
    "history",
    "later",
    "diary",
    "stats",
    "settings",
    "artist",
    "playlist",
    "track",
    "now_playing",
    "lyrics",
    "queue",
];
/// Switches `setting` knows.
pub const SETTINGS: [&str; 7] = [
    "night",
    "level",
    "crossfade",
    "equaliser",
    "preset",
    "drawing",
    "mini",
];
/// Where a filter looks: your likes, or what you played (the diary).
pub const FROMS: [&str; 2] = ["likes", "played"];
/// What `top` ranks.
pub const TOPS: [&str; 3] = ["artists", "tracks", "genres"];
/// Activities the selection knows.
pub const ACTIVITIES: [&str; 5] = ["work", "reading", "running", "road", "sleep"];
pub const SOURCES: [&str; 6] = [
    "likes", "history", "winter", "yearAgo", "stations", "related",
];
pub const AMOUNTS: [&str; 4] = ["off", "less", "usual", "more"];
pub const TEMPOS: [&str; 3] = ["slow", "mid", "fast"];
/// «Этот»: the playing track, its artist or its genre.
pub const PLAYING: &str = "playing";

const MOST_STEPS: usize = 8;
const REQUEST_CHARS: usize = 600;
const REPLY_CHARS: usize = 400;
const TEXT_CHARS: usize = 120;
const LIST_ITEMS: usize = 8;
const TURNS: usize = 6;
const PLAYLISTS: usize = 60;

/// What the frontend tells the model about the moment. Every field is short.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Context {
    /// `2026-12-11, Friday, 18:40`.
    pub now: String,
    /// The interface's language, `ru`, `en`…
    pub language: String,
    /// `Artist — Title (genre)`, or empty.
    pub playing: String,
    /// What the playing queue is: `my mix`, `likes`, `playlist X`…
    pub playing_from: String,
    /// The page open now.
    pub page: String,
    /// The names of the person's own playlists.
    pub playlists: Vec<String>,
    /// How many likes there are, when known.
    pub likes: Option<u64>,
    /// The genres the person plays most, most first.
    pub genres: Vec<String>,
}

/// One earlier turn of this conversation, so «а ещё грустнее» makes sense.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Turn {
    pub asked: String,
    pub replied: String,
}

/// Which tracks a step is about. All set fields must hold.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Filter {
    /// `likes` or `played`.
    pub from: String,
    /// The first day, `YYYY-MM-DD`, of when it was liked (or played).
    pub since: Option<String>,
    /// The last day, included.
    pub until: Option<String>,
    pub artist: Option<String>,
    pub genre: Option<String>,
    /// Words in the title.
    pub title: Option<String>,
    /// Never heard to the end (by the diary).
    pub never_finished: Option<bool>,
    /// Longer than this many minutes.
    pub longer_than: Option<f64>,
    /// Shorter than this many minutes.
    pub shorter_than: Option<f64>,
    /// At most this many…
    pub limit: Option<u32>,
    /// …from the oldest end instead of the newest.
    pub oldest: Option<bool>,
}

/// The selection's controls. Mirrored by `MixIntent` in `src/api/ai.ts`.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Mix {
    /// −1 calmer … +1 harder.
    pub hard: f64,
    /// −1 lighter … +1 darker.
    pub dark: f64,
    pub activity: Option<String>,
    /// −1 only familiar … +1 only new.
    pub newness: Option<f64>,
    /// Genres to lean towards, lowercase English (`phonk`, `lo-fi`, `drum & bass`).
    pub genres: Vec<String>,
    /// Genres to leave out today.
    pub avoid_genres: Vec<String>,
    /// Other words that describe the sound or the mood, lowercase English.
    pub tags: Vec<String>,
    /// Only these genres, not just more of them.
    pub only: bool,
    /// The language of the lyrics, ISO 639-1, `none` for instrumental.
    pub language: Option<String>,
    pub tempo: Option<String>,
    /// Build from this track or artist, or `playing`.
    pub like: Option<String>,
    pub more: bool,
    pub less: bool,
    /// An artist to leave out today, or `playing`.
    pub hide_artist: Option<String>,
    pub sources: Sources,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Sources {
    pub likes: Option<String>,
    pub history: Option<String>,
    pub winter: Option<String>,
    pub year_ago: Option<String>,
    pub stations: Option<String>,
    pub related: Option<String>,
}

impl Sources {
    fn all(&self) -> [&Option<String>; 6] {
        [
            &self.likes,
            &self.history,
            &self.winter,
            &self.year_ago,
            &self.stations,
            &self.related,
        ]
    }
}

/// One thing to do. Mirrored by `Step` in `src/api/ai.ts`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Step {
    #[serde(rename = "do")]
    pub kind: String,
    /// A name to find, a page's subject, a setting's word.
    #[serde(default)]
    pub query: Option<String>,
    /// What kind of thing `query` is, a page, a setting, what to rank.
    #[serde(default)]
    pub what: Option<String>,
    /// A number: volume 0–100, seconds, speed, minutes…
    #[serde(default)]
    pub value: Option<f64>,
    /// A name to give: a playlist's title, its new title.
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub filter: Option<Filter>,
    #[serde(default)]
    pub mix: Option<Mix>,
}

/// The model's whole answer. Mirrored by `AssistantPlan` in `src/api/ai.ts`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Plan {
    /// One or two short sentences to the person, in their language.
    pub reply: String,
    pub steps: Vec<Step>,
}

fn bad(why: &str) -> Error {
    Error::Answer(why.to_owned())
}

fn clip(text: &str, chars: usize) -> String {
    text.trim().chars().take(chars).collect()
}

fn named(name: Option<String>) -> Option<String> {
    name.map(|name| clip(&name, TEXT_CHARS))
        .filter(|name| !name.is_empty())
}

fn words(list: Vec<String>) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for one in list {
        let one = clip(&one, 40).to_lowercase();
        if !one.is_empty() && !out.contains(&one) {
            out.push(one);
        }
    }
    out.truncate(LIST_ITEMS);
    out
}

fn unit(value: f64) -> Result<f64> {
    if value.is_finite() && (-1.0..=1.0).contains(&value) {
        Ok(value)
    } else {
        Err(bad("a number out of range"))
    }
}

/// `YYYY-MM-DD` that is a real day.
fn is_day(text: &str) -> bool {
    let parts: Vec<&str> = text.split('-').collect();
    let [year, month, day] = parts.as_slice() else {
        return false;
    };
    let (Ok(year), Ok(month), Ok(day)) = (
        year.parse::<u32>(),
        month.parse::<u32>(),
        day.parse::<u32>(),
    ) else {
        return false;
    };
    let leap = (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;
    let days = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if leap => 29,
        2 => 28,
        _ => return false,
    };
    (1900..=2200).contains(&year) && (1..=days).contains(&day) && parts[0].len() == 4
}

fn nullable(shape: Value) -> Value {
    json!({ "anyOf": [shape, { "type": "null" }] })
}

fn one_of(values: &[&str]) -> Value {
    json!({ "type": "string", "enum": values })
}

fn schema() -> Value {
    let text = json!({ "type": "string" });
    let number = json!({ "type": "number" });
    let list = json!({ "type": "array", "items": { "type": "string" } });
    let sources: serde_json::Map<String, Value> = SOURCES
        .iter()
        .map(|source| ((*source).to_owned(), nullable(one_of(&AMOUNTS))))
        .collect();
    let filter = json!({
        "type": "object",
        "properties": {
            "from": one_of(&FROMS),
            "since": nullable(text.clone()),
            "until": nullable(text.clone()),
            "artist": nullable(text.clone()),
            "genre": nullable(text.clone()),
            "title": nullable(text.clone()),
            "neverFinished": nullable(json!({ "type": "boolean" })),
            "longerThan": nullable(number.clone()),
            "shorterThan": nullable(number.clone()),
            "limit": nullable(json!({ "type": "integer" })),
            "oldest": nullable(json!({ "type": "boolean" }))
        },
        "required": [
            "from", "since", "until", "artist", "genre", "title", "neverFinished",
            "longerThan", "shorterThan", "limit", "oldest"
        ],
        "additionalProperties": false
    });
    let mix = json!({
        "type": "object",
        "properties": {
            "hard": number.clone(),
            "dark": number.clone(),
            "activity": nullable(one_of(&ACTIVITIES)),
            "newness": nullable(number.clone()),
            "genres": list.clone(),
            "avoidGenres": list.clone(),
            "tags": list,
            "only": { "type": "boolean" },
            "language": nullable(text.clone()),
            "tempo": nullable(one_of(&TEMPOS)),
            "like": nullable(text.clone()),
            "more": { "type": "boolean" },
            "less": { "type": "boolean" },
            "hideArtist": nullable(text.clone()),
            "sources": {
                "type": "object",
                "properties": sources,
                "required": SOURCES,
                "additionalProperties": false
            }
        },
        "required": [
            "hard", "dark", "activity", "newness", "genres", "avoidGenres", "tags", "only",
            "language", "tempo", "like", "more", "less", "hideArtist", "sources"
        ],
        "additionalProperties": false
    });
    json!({
        "type": "object",
        "properties": {
            "reply": text.clone(),
            "steps": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "do": one_of(&DOS),
                        "query": nullable(text.clone()),
                        "what": nullable(text.clone()),
                        "value": nullable(number),
                        "text": nullable(text),
                        "filter": nullable(filter),
                        "mix": nullable(mix)
                    },
                    "required": ["do", "query", "what", "value", "text", "filter", "mix"],
                    "additionalProperties": false
                }
            }
        },
        "required": ["reply", "steps"],
        "additionalProperties": false
    })
}

const SYSTEM: &str = "You are the assistant inside Cloudify, a desktop music player for SoundCloud. \
The listener writes to you in any language, as to a friend. You answer with a short reply in \
their language (one or two sentences, casual, no emojis) and the steps the app should do. You \
never see their library: you describe WHICH tracks with a filter and the app finds them. The app \
asks the listener before anything that cannot be taken back, so just plan it; never refuse a \
request about their own library. Use only the steps below; if nothing fits, use say. \
Every step has all fields; leave the ones a step does not use null.\n\
\n\
Steps (do):\n\
- mix: tune their endless personal selection («Моя волна») and play it. mix holds the controls: \
hard -1 calmer … 1 harder; dark -1 happier, lighter … 1 sadder, darker; activity work|reading|\
running|road|sleep only when named; newness -1 only what they love … 1 only new, null when not \
said; genres to lean towards and avoidGenres to leave out today, both lowercase English genre names \
as SoundCloud writes them (phonk, lo-fi, hip-hop, drum & bass, indie, techno, rock, jazz, r&b, \
pop, house, ambient, trap, classical…); only=true when they want nothing but those genres; \
tags: other lowercase English words for the sound, mood or situation (rainy, night drive, \
melancholic, summer, gym, chill, 80s, female vocals, acoustic, sad…), up to 8; language of the \
lyrics as ISO 639-1 (ru, en…) or none for instrumental, null when not said; tempo slow|mid|fast; \
like: a track or artist name to build the mix from (\"like Radiohead\"), playing for \"like this \
one\"; more / less: more like / not this playing track; hideArtist: an artist to leave out today, \
playing for this one; sources: likes (their liked tracks), history (played lately), winter (played \
last winter), yearAgo (played this week a year ago), stations (radios from their tracks), related \
(tracks related to theirs): off|less|usual|more, null when not said. Describe situations through \
these: rain and autumn lean dark and calm, a party hard and light, a workout hard and fast. Use \
moderate numbers (about 0.5) unless the request is strong. Leave the rest at 0, null, false, [].\n\
- mix_reset: start the selection over (the app asks first).\n\
- play: what=track|artist|playlist|album with query the name to find on SoundCloud; what=likes \
(query null) plays their likes shuffled; what=mix plays the selection as it is; what=search \
plays many tracks SoundCloud's search finds for query — use it for anything not in their likes: \
reuploads, covers, remixes, slowed or sped up versions, songs by a band that has no account of \
its own (query the band's name in Latin letters, plus words like \"slowed\" when asked). \
A filter looks only in their own likes or diary: never use play_filter to find new music.\n\
- pause, resume, next, previous. shuffle: value 1 on, 0 off. repeat: what off|all|one.\n\
- volume: value 0–100; for \"louder\"/\"quieter\" use what=up|down. seek: value seconds from the \
start. speed: value 0.5–2 (1 normal). sleep: value minutes until the music stops, 0 cancels.\n\
- queue_add: query a track name, plays after the current one. queue_clear: clear what is next.\n\
- radio: SoundCloud's station from query (a track name) or playing.\n\
- like / repost: query a track name, or playing. follow: query an artist, or playing.\n\
- unlike: filter (from likes) the likes to remove; query playing for just this one. \
unfollow: query an artist name.\n\
- play_filter: play the tracks a filter finds, in order; what=shuffle to shuffle.\n\
- playlist_create: text the new title; the tracks from filter, or what=mix with value the \
minutes of music to take from the selection, or none for an empty playlist.\n\
- playlist_add: text the playlist (one of theirs, by name); filter the tracks, or query playing.\n\
- playlist_delete / playlist_rename: text the playlist, query the new name when renaming.\n\
- count: how many tracks a filter finds. top: what=artists|tracks|genres they played most, \
query week|month|year|all.\n\
- why: why the playing track was picked. now: what plays now.\n\
- open: what one of home, search, library, likes, playlists, albums, reposts, followings, \
stations, history, later, diary, stats, settings, artist, playlist, track, now_playing, lyrics, \
queue; query the name for search, artist, playlist; for settings query one of look, sound, ai, \
app, storage, about.\n\
- setting: what one of night (night mode), level (same loudness), crossfade, equaliser, preset \
(query: an equaliser preset name), drawing (query auto|full|light), mini (mini player); value 1 \
on, 0 off; crossfade value is seconds.\n\
- say: nothing to do (a question, small talk); the reply answers.\n\
\n\
Filters: from likes (when they liked it) or played (when they played it, from their diary); \
since and until are days YYYY-MM-DD, both included — \"in September 2025\" is since 2025-09-01 \
until 2025-09-30, \"last month\" counts from today's date in the context; artist, genre (lowercase \
English), title (words in it); neverFinished true for tracks they never heard to the end; \
longerThan / shorterThan minutes; limit at most this many, the newest unless oldest is true. \
Steps run in order; up to 8. When a request is unclear, ask in the reply and give no steps.";

/// The question for one request.
pub fn prompt(request: &str, context: &Context, earlier: &[Turn]) -> Prompt {
    let earlier: Vec<Value> = earlier
        .iter()
        .rev()
        .take(TURNS)
        .rev()
        .map(|turn| {
            json!({
                "listener": clip(&turn.asked, REQUEST_CHARS),
                "you": clip(&turn.replied, REPLY_CHARS),
            })
        })
        .collect();
    let playlists: Vec<String> = context
        .playlists
        .iter()
        .take(PLAYLISTS)
        .map(|name| clip(name, TEXT_CHARS))
        .collect();
    let user = json!({
        "context": {
            "now": clip(&context.now, 60),
            "interfaceLanguage": clip(&context.language, 8),
            "playing": clip(&context.playing, 200),
            "playingFrom": clip(&context.playing_from, 120),
            "page": clip(&context.page, 60),
            "myPlaylists": playlists,
            "likes": context.likes,
            "genresTheyPlayMost": context.genres.iter().take(LIST_ITEMS).map(|g| clip(g, 40)).collect::<Vec<_>>(),
        },
        "earlier": earlier,
        "request": clip(request, REQUEST_CHARS),
    });
    Prompt {
        name: "assistant_plan",
        system: SYSTEM.into(),
        user: user.to_string(),
        schema: schema(),
        max_tokens: 2048,
    }
}

fn check_filter(filter: Filter) -> Result<Filter> {
    if !FROMS.contains(&filter.from.as_str()) {
        return Err(bad("a filter from nowhere"));
    }
    for day in [&filter.since, &filter.until].into_iter().flatten() {
        if !is_day(day) {
            return Err(bad("a day that is not YYYY-MM-DD"));
        }
    }
    if let (Some(since), Some(until)) = (&filter.since, &filter.until)
        && since > until
    {
        return Err(bad("a filter that ends before it starts"));
    }
    for minutes in [filter.longer_than, filter.shorter_than]
        .into_iter()
        .flatten()
    {
        if !minutes.is_finite() || !(0.0..=600.0).contains(&minutes) {
            return Err(bad("minutes out of range"));
        }
    }
    Ok(Filter {
        artist: named(filter.artist),
        genre: named(filter.genre).map(|genre| genre.to_lowercase()),
        title: named(filter.title),
        limit: filter.limit.filter(|&n| n > 0).map(|n| n.min(5000)),
        ..filter
    })
}

fn check_mix(mix: Mix) -> Result<Mix> {
    unit(mix.hard)?;
    unit(mix.dark)?;
    if let Some(newness) = mix.newness {
        unit(newness)?;
    }
    if let Some(activity) = &mix.activity
        && !ACTIVITIES.contains(&activity.as_str())
    {
        return Err(bad("an unknown activity"));
    }
    if let Some(tempo) = &mix.tempo
        && !TEMPOS.contains(&tempo.as_str())
    {
        return Err(bad("an unknown tempo"));
    }
    if mix
        .sources
        .all()
        .into_iter()
        .flatten()
        .any(|amount| !AMOUNTS.contains(&amount.as_str()))
    {
        return Err(bad("an unknown amount for a source"));
    }
    if mix.more && mix.less {
        return Err(bad("both more and less of the same track"));
    }
    let language = named(mix.language)
        .map(|language| language.to_lowercase())
        .filter(|language| language == "none" || language.len() == 2);
    Ok(Mix {
        genres: words(mix.genres),
        avoid_genres: words(mix.avoid_genres),
        tags: words(mix.tags),
        language,
        like: named(mix.like),
        hide_artist: named(mix.hide_artist),
        ..mix
    })
}

fn check_step(step: Step) -> Result<Step> {
    if !DOS.contains(&step.kind.as_str()) {
        return Err(bad("an unknown step"));
    }
    if let Some(value) = step.value
        && (!value.is_finite() || value.abs() > 100_000.0)
    {
        return Err(bad("a number out of range"));
    }
    let what = named(step.what).map(|what| what.to_lowercase());
    match (step.kind.as_str(), what.as_deref()) {
        ("play" | "queue_add", Some(what)) if !WHATS.contains(&what) => {
            return Err(bad("an unknown thing to play"));
        }
        ("open", Some(page)) if !PAGES.contains(&page) => return Err(bad("an unknown page")),
        ("open", None) => return Err(bad("a page to open is missing")),
        ("setting", Some(name)) if !SETTINGS.contains(&name) => {
            return Err(bad("an unknown setting"));
        }
        ("setting", None) => return Err(bad("a setting is missing")),
        ("top", Some(what)) if !TOPS.contains(&what) => return Err(bad("an unknown ranking")),
        _ => {}
    }
    let needs_filter = matches!(step.kind.as_str(), "count" | "play_filter");
    if needs_filter && step.filter.is_none() {
        return Err(bad("a step without its filter"));
    }
    if step.kind == "mix" && step.mix.is_none() {
        return Err(bad("a mix without its controls"));
    }
    Ok(Step {
        what,
        query: named(step.query),
        text: named(step.text),
        filter: step.filter.map(check_filter).transpose()?,
        mix: step.mix.map(check_mix).transpose()?,
        ..step
    })
}

/// The answer, checked: known steps, sane numbers, real days, short names.
pub fn read(value: Value) -> Result<Plan> {
    let plan: Plan =
        serde_json::from_value(value).map_err(|error| Error::Answer(error.to_string()))?;
    if plan.steps.len() > MOST_STEPS {
        return Err(bad("too many steps"));
    }
    let reply = clip(&plan.reply, REPLY_CHARS);
    let steps = plan
        .steps
        .into_iter()
        .map(check_step)
        .collect::<Result<Vec<_>>>()?;
    if reply.is_empty() && steps.is_empty() {
        return Err(bad("an empty answer"));
    }
    Ok(Plan { reply, steps })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::provider::parse_answer;

    fn step(kind: &str) -> Value {
        json!({
            "do": kind, "query": null, "what": null, "value": null, "text": null,
            "filter": null, "mix": null
        })
    }

    fn filter() -> Value {
        json!({
            "from": "likes", "since": "2025-09-01", "until": "2025-09-30", "artist": null,
            "genre": null, "title": null, "neverFinished": null, "longerThan": null,
            "shorterThan": null, "limit": null, "oldest": null
        })
    }

    fn mix() -> Value {
        json!({
            "hard": -0.4, "dark": 0.6, "activity": null, "newness": 0.3,
            "genres": ["Lo-Fi", "lo-fi", "jazz"], "avoidGenres": [], "tags": ["Rainy"],
            "only": false, "language": "EN", "tempo": "slow", "like": null, "more": false,
            "less": false, "hideArtist": null,
            "sources": { "likes": null, "history": null, "winter": null, "yearAgo": null,
                "stations": "more", "related": null }
        })
    }

    fn answer(steps: Vec<Value>) -> Value {
        json!({ "reply": "Готово", "steps": steps })
    }

    #[test]
    fn the_question_carries_the_request_the_context_and_the_last_turns() {
        let context = Context {
            now: "2026-12-11, Friday, 18:40".into(),
            playlists: vec!["Вечер".into()],
            ..Context::default()
        };
        let turns: Vec<Turn> = (0..10)
            .map(|i| Turn {
                asked: format!("q{i}"),
                replied: format!("a{i}"),
            })
            .collect();
        let prompt = prompt("удали лайки за сентябрь 2025", &context, &turns);
        let user: Value = serde_json::from_str(&prompt.user).unwrap();
        assert_eq!(user["request"], "удали лайки за сентябрь 2025");
        assert_eq!(user["context"]["myPlaylists"][0], "Вечер");
        let earlier = user["earlier"].as_array().unwrap();
        assert_eq!(earlier.len(), TURNS);
        assert_eq!(earlier.last().unwrap()["listener"], "q9");
    }

    #[test]
    fn reads_an_unlike_by_dates_and_a_rich_mix() {
        let prompt = prompt("x", &Context::default(), &[]);
        let mut unlike = step("unlike");
        unlike["filter"] = filter();
        let mut tune = step("mix");
        tune["mix"] = mix();
        let value = parse_answer(&answer(vec![unlike, tune]).to_string(), &prompt.schema).unwrap();
        let plan = read(value).unwrap();
        let filter = plan.steps[0].filter.as_ref().unwrap();
        assert_eq!(filter.since.as_deref(), Some("2025-09-01"));
        let mix = plan.steps[1].mix.as_ref().unwrap();
        assert_eq!(mix.genres, vec!["lo-fi", "jazz"]);
        assert_eq!(mix.tags, vec!["rainy"]);
        assert_eq!(mix.language.as_deref(), Some("en"));
        assert_eq!(mix.sources.stations.as_deref(), Some("more"));
    }

    #[test]
    fn refuses_what_does_not_fit() {
        let prompt = prompt("x", &Context::default(), &[]);
        // Not a step the app has.
        assert!(
            parse_answer(
                &answer(vec![step("format_disk")]).to_string(),
                &prompt.schema
            )
            .is_err()
        );
        // A day that does not exist.
        let mut unlike = step("unlike");
        let mut wrong = filter();
        wrong["until"] = json!("2025-09-31");
        unlike["filter"] = wrong;
        assert!(read(answer(vec![unlike])).is_err());
        // A count with no filter, a page the app does not have.
        assert!(read(answer(vec![step("count")])).is_err());
        let mut open = step("open");
        open["what"] = json!("bank");
        assert!(read(answer(vec![open])).is_err());
        // Too many steps.
        assert!(read(answer(vec![step("next"); 9])).is_err());
        // A mood off the scale.
        let mut tune = step("mix");
        let mut loud = mix();
        loud["hard"] = json!(4);
        tune["mix"] = loud;
        assert!(read(answer(vec![tune])).is_err());
    }

    #[test]
    fn a_reply_alone_is_an_answer() {
        let plan = read(json!({ "reply": "Какой плейлист?", "steps": [] })).unwrap();
        assert!(plan.steps.is_empty());
        assert!(read(json!({ "reply": " ", "steps": [] })).is_err());
    }

    #[test]
    fn knows_real_days() {
        assert!(is_day("2024-02-29"));
        assert!(!is_day("2025-02-29"));
        assert!(!is_day("2025-9-1x"));
        assert!(!is_day("25-09-01"));
    }
}
