//! The jobs: what each one sends, the one shape its answer must have, and
//! the checks an answer passes before anything reads it (ranges, the items
//! it was asked about, sane lengths). A model only ever sees what is written
//! here; tracks are numbered 1, 2, 3… in the question, never by their id.

use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::provider::Prompt;
use crate::{Error, Result};

const NAME_CHARS: usize = 200;
const TAG_CHARS: usize = 40;
const TAGS: usize = 6;

fn bad(why: &str) -> Error {
    Error::Answer(why.to_owned())
}

fn unit(value: f64, low: f64) -> Result<f64> {
    if value.is_finite() && (low..=1.0).contains(&value) {
        Ok(value)
    } else {
        Err(bad("a number out of range"))
    }
}

fn clip(text: &str, chars: usize) -> String {
    text.trim().chars().take(chars).collect()
}

/// The item numbers an answer names: each one asked about, none twice.
fn numbers(answer: &[u64], asked: usize) -> Result<()> {
    let mut seen = HashSet::new();
    for &n in answer {
        if n == 0 || n as usize > asked || !seen.insert(n) {
            return Err(bad("an item that was not asked about"));
        }
    }
    Ok(())
}

// --- «Подборка по словам» ---------------------------------------------------------

pub mod words {
    use super::*;

    /// Activities the selection knows; anything else is not one.
    pub const ACTIVITIES: [&str; 5] = ["work", "reading", "running", "road", "sleep"];
    /// The selection's sources, as its panel names them.
    pub const SOURCES: [&str; 6] = [
        "likes", "history", "winter", "yearAgo", "stations", "related",
    ];
    /// What can be done to one source: off, less often, as usual, more often.
    pub const AMOUNTS: [&str; 4] = ["off", "less", "usual", "more"];
    /// «Этот» — the track playing now, its artist or its genre.
    pub const PLAYING: &str = "playing";
    const TEXT_CHARS: usize = 300;
    const NAME_CHARS: usize = 100;

    /// What to do to each source; `None`: not said.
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

    /// What the person asked for, as the selection's own controls. Mirrored by
    /// `WordsIntent` in `src/api/ai.ts`. The model only turns these knobs; the
    /// selection's own code still picks every track.
    #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
    #[serde(rename_all = "camelCase")]
    pub struct Intent {
        /// −1 calmer … +1 harder.
        pub hard: f64,
        /// −1 lighter … +1 darker.
        pub dark: f64,
        pub activity: Option<String>,
        /// −1 only familiar … +1 only new; `None`: not said.
        pub newness: Option<f64>,
        /// Start the selection from this track or artist, by name, or `playing`.
        #[serde(default)]
        pub like: Option<String>,
        /// «Больше такого» on the playing track.
        #[serde(default)]
        pub more: bool,
        /// «Не то»: skip the playing track and less of what is like it.
        #[serde(default)]
        pub less: bool,
        /// An artist to leave out for today, by name, or `playing`.
        #[serde(default)]
        pub hide_artist: Option<String>,
        /// A genre to leave out for today, by name, or `playing`.
        #[serde(default)]
        pub hide_genre: Option<String>,
        #[serde(default)]
        pub sources: Sources,
        /// Forget this session's presses and settings and start over (the app asks first).
        #[serde(default)]
        pub reset: bool,
        /// The words were about music at all.
        pub understood: bool,
    }

    pub fn prompt(text: &str) -> Prompt {
        let amount = json!({ "anyOf": [
            { "type": "string", "enum": AMOUNTS },
            { "type": "null" }
        ] });
        let name = json!({ "anyOf": [{ "type": "string" }, { "type": "null" }] });
        let sources: serde_json::Map<String, Value> = SOURCES
            .iter()
            .map(|source| ((*source).to_owned(), amount.clone()))
            .collect();
        Prompt {
            name: "selection_controls",
            system: "You set the controls of a music player's endless personal selection from a \
                listener's short request, written in any language, as they would say it to a friend. \
                You never pick tracks yourself: you only move these controls. \
                hard, from -1 (calmer, softer, slower) to 1 (harder, more energetic, louder), 0 when not said; \
                dark, from -1 (lighter, happier, sunnier) to 1 (darker, sadder, gloomier), 0 when not said; \
                activity, one of work, reading, running, road, sleep, only when the request names \
                that activity, else null — never guess one; \
                newness, from -1 (only music they already love) to 1 (only music new to them), \
                null when not said; \
                like, the track or artist name to build the selection from when they ask for music \
                like something (\"like Radiohead\", \"similar to Creep\"), \"playing\" for \
                \"like this one\", else null — keep the name as written; \
                more, true when they want more like the playing track; \
                less, true when they dislike the playing track (\"not this\", \"skip, not my thing\"); \
                hideArtist, an artist to leave out for today, by name, \"playing\" for \"this artist\", else null; \
                hideGenre, a genre to leave out for today, by name in lowercase English, \
                \"playing\" for \"this genre\", else null; \
                sources, for each source of the selection (likes: their liked tracks; history: \
                what they played lately; winter: what they played last winter; yearAgo: what they \
                played this week a year ago; stations: radio stations grown from their tracks; \
                related: tracks related to theirs) one of off, less, usual, more, or null when not said; \
                reset, true when they ask to reset or start the selection over; \
                understood, false when the request is not about what music to play. \
                Weather, places and feelings set the mood: rain and autumn lean dark and calm, \
                a party leans hard and light. Use moderate values (about 0.5) unless the request is strong. \
                Leave every control they did not mention at 0, null or false."
                .into(),
            user: clip(text, TEXT_CHARS),
            schema: json!({
                "type": "object",
                "properties": {
                    "hard": { "type": "number" },
                    "dark": { "type": "number" },
                    "activity": { "anyOf": [
                        { "type": "string", "enum": ACTIVITIES },
                        { "type": "null" }
                    ] },
                    "newness": { "anyOf": [{ "type": "number" }, { "type": "null" }] },
                    "like": name.clone(),
                    "more": { "type": "boolean" },
                    "less": { "type": "boolean" },
                    "hideArtist": name.clone(),
                    "hideGenre": name,
                    "sources": {
                        "type": "object",
                        "properties": sources,
                        "required": SOURCES,
                        "additionalProperties": false
                    },
                    "reset": { "type": "boolean" },
                    "understood": { "type": "boolean" }
                },
                "required": [
                    "hard", "dark", "activity", "newness", "like", "more", "less",
                    "hideArtist", "hideGenre", "sources", "reset", "understood"
                ],
                "additionalProperties": false
            }),
            max_tokens: 1024,
        }
    }

    /// A name from the answer, trimmed and short; an empty one is no name.
    fn named(name: Option<String>) -> Option<String> {
        name.map(|name| clip(&name, NAME_CHARS))
            .filter(|name| !name.is_empty())
    }

    pub fn read(value: Value) -> Result<Intent> {
        let mut intent: Intent =
            serde_json::from_value(value).map_err(|error| Error::Answer(error.to_string()))?;
        unit(intent.hard, -1.0)?;
        unit(intent.dark, -1.0)?;
        if let Some(newness) = intent.newness {
            unit(newness, -1.0)?;
        }
        if let Some(activity) = &intent.activity
            && !ACTIVITIES.contains(&activity.as_str())
        {
            return Err(bad("an unknown activity"));
        }
        if intent
            .sources
            .all()
            .into_iter()
            .flatten()
            .any(|amount| !AMOUNTS.contains(&amount.as_str()))
        {
            return Err(bad("an unknown amount for a source"));
        }
        if intent.more && intent.less {
            return Err(bad("both more and less of the same track"));
        }
        intent.like = named(intent.like);
        intent.hide_artist = named(intent.hide_artist);
        intent.hide_genre = named(intent.hide_genre).map(|genre| genre.to_lowercase());
        Ok(intent)
    }
}

// --- «Настоящие имена» ---------------------------------------------------------------

pub mod names {
    use super::*;

    /// One upload to name: only its title and who uploaded it leave the app.
    #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
    #[serde(rename_all = "camelCase")]
    pub struct Ask {
        pub track_id: u64,
        pub title: String,
        pub uploader: String,
    }

    impl Ask {
        /// What the answer depends on: a renamed upload is asked again.
        pub fn asked(&self) -> String {
            format!("{}\u{1f}{}", self.title, self.uploader)
        }
    }

    /// The model's guess at the real name. Mirrored by `AiName` in `src/api/ai.ts`.
    #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
    #[serde(rename_all = "camelCase")]
    pub struct Guess {
        pub track_id: u64,
        pub artist: String,
        pub title: String,
        pub tags: Vec<String>,
        /// 0 … 1: how sure it is. The app shows a guess only above its own threshold.
        pub confidence: f64,
    }

    #[derive(Deserialize)]
    struct Answer {
        names: Vec<Named>,
    }

    #[derive(Deserialize)]
    struct Named {
        n: u64,
        artist: String,
        title: String,
        tags: Vec<String>,
        confidence: f64,
    }

    pub fn prompt(asks: &[Ask]) -> Prompt {
        let items: Vec<Value> = asks
            .iter()
            .enumerate()
            .map(|(i, ask)| {
                json!({
                    "n": i + 1,
                    "title": clip(&ask.title, NAME_CHARS),
                    "uploader": clip(&ask.uploader, NAME_CHARS),
                })
            })
            .collect();
        Prompt {
            name: "real_names",
            system: "Each item is a track on SoundCloud, often re-uploaded by someone who is not \
                the artist, with a messy title. For each, give the real performing artist and the \
                song's title as the official release writes them, and up to 5 short lowercase \
                genre or style tags. Keep version words (remix, slowed, sped up, live, cover, \
                feat.) in the title. Do not translate or transliterate names: keep the alphabet \
                the artist uses. confidence is 0 to 1; below 0.5 when guessing. Leave out an item \
                you know nothing about."
                .into(),
            user: Value::Array(items).to_string(),
            schema: json!({
                "type": "object",
                "properties": {
                    "names": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "n": { "type": "integer" },
                                "artist": { "type": "string" },
                                "title": { "type": "string" },
                                "tags": { "type": "array", "items": { "type": "string" } },
                                "confidence": { "type": "number" }
                            },
                            "required": ["n", "artist", "title", "tags", "confidence"],
                            "additionalProperties": false
                        }
                    }
                },
                "required": ["names"],
                "additionalProperties": false
            }),
            max_tokens: 4096,
        }
    }

    /// The guesses, each for the upload it was asked about. Items left out have none.
    pub fn read(value: Value, asks: &[Ask]) -> Result<Vec<Guess>> {
        let answer: Answer =
            serde_json::from_value(value).map_err(|error| Error::Answer(error.to_string()))?;
        numbers(
            &answer.names.iter().map(|named| named.n).collect::<Vec<_>>(),
            asks.len(),
        )?;
        let mut guesses = Vec::with_capacity(answer.names.len());
        for named in answer.names {
            let artist = clip(&named.artist, NAME_CHARS);
            let title = clip(&named.title, NAME_CHARS);
            if artist.is_empty() || title.is_empty() {
                return Err(bad("an empty name"));
            }
            let mut tags: Vec<String> = named
                .tags
                .iter()
                .map(|tag| clip(&tag.to_lowercase(), TAG_CHARS))
                .filter(|tag| !tag.is_empty())
                .collect();
            tags.dedup();
            tags.truncate(TAGS);
            guesses.push(Guess {
                track_id: asks[named.n as usize - 1].track_id,
                artist,
                title,
                tags,
                confidence: unit(named.confidence, 0.0)?,
            });
        }
        Ok(guesses)
    }
}

// --- «Описание треков» -----------------------------------------------------------------

pub mod describe {
    use super::*;

    const DESCRIPTION_CHARS: usize = 400;
    pub const MOODS: [&str; 9] = [
        "happy",
        "sad",
        "calm",
        "dark",
        "angry",
        "romantic",
        "dreamy",
        "energetic",
        "neutral",
    ];

    /// A fresh track to describe: what SoundCloud says about it, nothing about the listener.
    #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
    #[serde(rename_all = "camelCase")]
    pub struct Ask {
        pub track_id: u64,
        pub title: String,
        pub uploader: String,
        pub genre: Option<String>,
        #[serde(default)]
        pub tags: Vec<String>,
        pub description: Option<String>,
    }

    impl Ask {
        pub fn asked(&self) -> String {
            format!("{}\u{1f}{}", self.title, self.uploader)
        }
    }

    /// A short description from the words around a track (not its sound).
    /// Mirrored by `TrackDescription` in `src/api/ai.ts`.
    #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
    #[serde(rename_all = "camelCase")]
    pub struct Description {
        pub track_id: u64,
        /// 0 calm … 1 intense.
        pub energy: f64,
        /// 0 light, happy … 1 dark, sad.
        pub darkness: f64,
        /// ISO 639-1 (`ru`, `en`), `none` for no words, `unknown`.
        pub language: String,
        /// The model's genre guess, lowercase.
        pub genre: String,
        pub mood: String,
        pub confidence: f64,
    }

    #[derive(Deserialize)]
    struct Answer {
        tracks: Vec<Described>,
    }

    #[derive(Deserialize)]
    struct Described {
        n: u64,
        energy: f64,
        darkness: f64,
        language: String,
        genre: String,
        mood: String,
        confidence: f64,
    }

    pub fn prompt(asks: &[Ask]) -> Prompt {
        let items: Vec<Value> = asks
            .iter()
            .enumerate()
            .map(|(i, ask)| {
                json!({
                    "n": i + 1,
                    "title": clip(&ask.title, NAME_CHARS),
                    "uploader": clip(&ask.uploader, NAME_CHARS),
                    "genre": ask.genre.as_deref().map(|genre| clip(genre, TAG_CHARS)),
                    "tags": ask.tags.iter().take(10).map(|tag| clip(tag, TAG_CHARS)).collect::<Vec<_>>(),
                    "description": ask.description.as_deref().map(|text| clip(text, DESCRIPTION_CHARS)),
                })
            })
            .collect();
        Prompt {
            name: "track_descriptions",
            system:
                "Each item is a new track on SoundCloud with what its uploader wrote about it. \
                From the title, uploader, genre, tags and description only, describe how it \
                probably sounds: energy 0 (calm) to 1 (intense); darkness 0 (light, happy) to 1 \
                (dark, sad); language of the lyrics as an ISO 639-1 code, \"none\" when it is \
                instrumental, \"unknown\" when you cannot tell; genre as one short lowercase word \
                or two; mood as one word from the list; confidence 0 to 1, low when the words say \
                little. Leave out an item you cannot describe."
                    .into(),
            user: Value::Array(items).to_string(),
            schema: json!({
                "type": "object",
                "properties": {
                    "tracks": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "n": { "type": "integer" },
                                "energy": { "type": "number" },
                                "darkness": { "type": "number" },
                                "language": { "type": "string" },
                                "genre": { "type": "string" },
                                "mood": { "type": "string", "enum": MOODS },
                                "confidence": { "type": "number" }
                            },
                            "required": ["n", "energy", "darkness", "language", "genre", "mood", "confidence"],
                            "additionalProperties": false
                        }
                    }
                },
                "required": ["tracks"],
                "additionalProperties": false
            }),
            max_tokens: 4096,
        }
    }

    fn language(code: &str) -> Result<String> {
        let code = code.trim().to_lowercase();
        let iso = code.len() == 2 && code.chars().all(|c| c.is_ascii_lowercase());
        if iso || code == "none" || code == "unknown" {
            Ok(code)
        } else {
            Err(bad("not a language code"))
        }
    }

    pub fn read(value: Value, asks: &[Ask]) -> Result<Vec<Description>> {
        let answer: Answer =
            serde_json::from_value(value).map_err(|error| Error::Answer(error.to_string()))?;
        numbers(
            &answer.tracks.iter().map(|one| one.n).collect::<Vec<_>>(),
            asks.len(),
        )?;
        answer
            .tracks
            .into_iter()
            .map(|one| {
                Ok(Description {
                    track_id: asks[one.n as usize - 1].track_id,
                    energy: unit(one.energy, 0.0)?,
                    darkness: unit(one.darkness, 0.0)?,
                    language: language(&one.language)?,
                    genre: clip(&one.genre.to_lowercase(), TAG_CHARS),
                    mood: one.mood,
                    confidence: unit(one.confidence, 0.0)?,
                })
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::provider::parse_answer;

    #[test]
    fn reads_a_mood_and_refuses_one_out_of_range() {
        let prompt = words::prompt("что-то грустное под дождь");
        assert_eq!(prompt.user, "что-то грустное под дождь");
        let value = parse_answer(
            r#"{"hard":-0.4,"dark":0.7,"activity":null,"newness":null,"like":null,"more":false,"less":false,"hideArtist":null,"hideGenre":null,"sources":{"likes":null,"history":null,"winter":null,"yearAgo":null,"stations":null,"related":null},"reset":false,"understood":true}"#,
            &prompt.schema,
        )
        .unwrap();
        let intent = words::read(value).unwrap();
        assert_eq!(intent.dark, 0.7);
        assert_eq!(intent.activity, None);
        let wild =
            json!({"hard": 3, "dark": 0, "activity": null, "newness": null, "understood": true});
        assert!(words::read(wild).is_err());
        assert!(
            parse_answer(
                r#"{"hard":0,"dark":0,"activity":"dancing","newness":null,"understood":true}"#,
                &prompt.schema
            )
            .is_err()
        );
    }

    #[test]
    fn reads_the_steering_knobs_and_refuses_ones_that_do_not_fit() {
        let prompt = words::prompt("без этого артиста на сегодня, и поменьше лайков");
        let value = parse_answer(
            r#"{"hard":0,"dark":0,"activity":null,"newness":null,"like":"  Radiohead ","more":false,"less":false,"hideArtist":"playing","hideGenre":"Drum & Bass","sources":{"likes":"less","history":null,"winter":null,"yearAgo":"off","stations":null,"related":null},"reset":false,"understood":true}"#,
            &prompt.schema,
        )
        .unwrap();
        let intent = words::read(value).unwrap();
        assert_eq!(intent.like.as_deref(), Some("Radiohead"));
        assert_eq!(intent.hide_artist.as_deref(), Some(words::PLAYING));
        assert_eq!(intent.hide_genre.as_deref(), Some("drum & bass"));
        assert_eq!(intent.sources.likes.as_deref(), Some("less"));
        assert_eq!(intent.sources.year_ago.as_deref(), Some("off"));
        // A source amount it does not know, and «more» with «less» together, are not answers.
        let odd = json!({"hard": 0, "dark": 0, "activity": null, "newness": null,
            "sources": {"likes": "lots"}, "understood": true});
        assert!(words::read(odd).is_err());
        let both = json!({"hard": 0, "dark": 0, "activity": null, "newness": null,
            "more": true, "less": true, "understood": true});
        assert!(words::read(both).is_err());
        // An answer kept from before the knobs were there still reads, with none of them turned.
        let old =
            json!({"hard": 0.2, "dark": 0, "activity": null, "newness": null, "understood": true});
        let intent = words::read(old).unwrap();
        assert!(
            !intent.reset && intent.like.is_none() && intent.sources == words::Sources::default()
        );
    }

    fn asks() -> Vec<names::Ask> {
        vec![
            names::Ask {
                track_id: 501,
                title: "Bаста - Вязки (ПРЕМЬЕРА) [HQ]".into(),
                uploader: "music lover 2019".into(),
            },
            names::Ask {
                track_id: 777,
                title: "грустный трек под дождь".into(),
                uploader: "vibes channel".into(),
            },
        ]
    }

    #[test]
    fn names_go_out_numbered_without_ids() {
        let prompt = names::prompt(&asks());
        assert!(!prompt.user.contains("501") && !prompt.user.contains("777"));
        assert!(prompt.user.contains("music lover 2019"));
    }

    #[test]
    fn reads_names_for_the_uploads_asked_about() {
        let answer = json!({ "names": [{
            "n": 1, "artist": " Баста ", "title": "Вязки",
            "tags": ["Rap", "russian hip-hop", "rap", "", "a", "b", "c", "d"], "confidence": 0.93
        }] });
        let guesses = names::read(answer, &asks()).unwrap();
        assert_eq!(guesses.len(), 1);
        assert_eq!(guesses[0].track_id, 501);
        assert_eq!(guesses[0].artist, "Баста");
        assert_eq!(guesses[0].tags.len(), 6);
        assert_eq!(guesses[0].tags[0], "rap");
    }

    #[test]
    fn refuses_names_for_what_was_not_asked() {
        for answer in [
            json!({ "names": [{ "n": 3, "artist": "a", "title": "b", "tags": [], "confidence": 0.9 }] }),
            json!({ "names": [
                { "n": 1, "artist": "a", "title": "b", "tags": [], "confidence": 0.9 },
                { "n": 1, "artist": "a", "title": "b", "tags": [], "confidence": 0.9 }
            ] }),
            json!({ "names": [{ "n": 1, "artist": " ", "title": "b", "tags": [], "confidence": 0.9 }] }),
            json!({ "names": [{ "n": 1, "artist": "a", "title": "b", "tags": [], "confidence": 1.5 }] }),
        ] {
            assert!(names::read(answer, &asks()).is_err());
        }
    }

    #[test]
    fn describes_a_fresh_track() {
        let asks = vec![describe::Ask {
            track_id: 9,
            title: "rainy night".into(),
            uploader: "someone".into(),
            genre: Some("Lo-fi".into()),
            tags: vec!["chill".into()],
            description: Some("x".repeat(2000)),
        }];
        let prompt = describe::prompt(&asks);
        assert!(prompt.user.len() < 1000, "the description is cut");
        let value = parse_answer(
            r#"{"tracks":[{"n":1,"energy":0.2,"darkness":0.6,"language":"none","genre":"Lo-Fi","mood":"calm","confidence":0.7}]}"#,
            &prompt.schema,
        )
        .unwrap();
        let described = describe::read(value, &asks).unwrap();
        assert_eq!(described[0].track_id, 9);
        assert_eq!(described[0].genre, "lo-fi");
        assert_eq!(described[0].language, "none");
        let bad_language = json!({"tracks":[{"n":1,"energy":0.2,"darkness":0.6,"language":"Russian","genre":"x","mood":"calm","confidence":0.7}]});
        assert!(describe::read(bad_language, &asks).is_err());
    }
}
