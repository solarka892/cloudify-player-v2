//! The optional AI layer. Twins: `src/api/ai.ts`.
//!
//! A job that cannot go to the model (nothing set up, no consent, the cap
//! reached, a bad answer…) is not an error: it comes back as a fallback with
//! its reason, and the frontend quietly keeps to its rules.

use ai::assistant;
use ai::tasks::{describe, names, words};
use ai::{Config, Ledger, Task};
use serde::Serialize;
use serde_json::Value;
use tauri::State;
use tauri::ipc::Channel;

use crate::ai_audio::{Audio, audio_of};
use crate::ai_state::{AiState, Fallback};
use crate::downloads::{DownloadsState, now_ms};
use crate::error::CommandResult;
use crate::local_files::LocalFilesState;
use crate::state::AppState;

/// Uploads named per request, and per call at most.
const NAMES_PER_REQUEST: usize = 20;
const NAMES_PER_CALL: usize = 60;
/// Tracks described per request, and per call at most.
const DESCRIBED_PER_REQUEST: usize = 10;
const DESCRIBED_PER_CALL: usize = 30;

/// An answer, or why the rules take over. Mirrored by `AiOutcome` in `src/api/ai.ts`.
#[derive(Debug, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum Outcome<T> {
    Ok {
        value: T,
    },
    Fallback {
        reason: &'static str,
        detail: String,
    },
}

impl<T> From<Fallback> for Outcome<T> {
    fn from(fallback: Fallback) -> Self {
        Self::Fallback {
            reason: fallback.reason,
            detail: fallback.detail,
        }
    }
}

/// The settings screen's view. Never the key: only whether there is one.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiView {
    config: Config,
    has_key: bool,
    usage: Ledger,
    /// The monthly cap applies.
    paid: bool,
    /// The provider can hear audio («Текст по звуку»).
    transcribes: bool,
    /// The provider refuses without a key.
    needs_key: bool,
    /// The provider takes a key at all (Ollama does not).
    takes_key: bool,
    /// The provider is this computer: nothing leaves it.
    stays_here: bool,
    /// Where requests go, as a host name.
    host: String,
    /// Answers kept on this computer.
    kept: u64,
}

async fn view(ai: &AiState) -> CommandResult<AiView> {
    let config = ai.config();
    // A provider that takes no key is not asked about one: the keychain stays closed.
    let has_key = config.takes_key() && ai.key().await?.is_some();
    let host = url::Url::parse(&config.base_url)
        .ok()
        .and_then(|url| url.host_str().map(str::to_owned))
        .unwrap_or_default();
    Ok(AiView {
        paid: config.paid(),
        transcribes: config.transcribes(),
        needs_key: config.needs_key(),
        takes_key: config.takes_key(),
        stays_here: config.kind.is_some() && ai::stays_here(&config.base_url),
        host,
        usage: ai.usage(),
        kept: ai.cache(ai::Cache::count).unwrap_or(0),
        has_key,
        config,
    })
}

#[tauri::command]
pub async fn ai_settings(ai: State<'_, AiState>) -> CommandResult<AiView> {
    view(&ai).await
}

#[tauri::command]
pub async fn ai_save_settings(config: Config, ai: State<'_, AiState>) -> CommandResult<AiView> {
    ai.save_config(config)?;
    view(&ai).await
}

/// Puts the key in the keychain; an empty one deletes it.
#[tauri::command]
pub async fn ai_set_key(key: String, ai: State<'_, AiState>) -> CommandResult<AiView> {
    ai.set_key(&key).await?;
    view(&ai).await
}

/// What «Проверить» found: the provider answered, with these models.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Check {
    models: Vec<String>,
    /// What the models cost, where the provider says (OpenRouter): US dollars per million tokens.
    prices: Vec<ai::Model>,
    /// The chosen model is among them.
    model_found: bool,
}

/// Asks the provider for its models: the key works, the address is right, the model is there.
#[tauri::command]
pub async fn ai_check(ai: State<'_, AiState>) -> CommandResult<Outcome<Check>> {
    let (client, config) = match ai.client(None).await {
        Ok(found) => found,
        Err(fallback) => return Ok(fallback.into()),
    };
    match client.models().await {
        Ok(found) => {
            let prices: Vec<ai::Model> = found
                .iter()
                .filter(|model| {
                    model.input_per_million.is_some() || model.output_per_million.is_some()
                })
                .cloned()
                .collect();
            let models: Vec<String> = found.into_iter().map(|model| model.id).collect();
            // Ollama names a model with its tag: `llama3.2` is `llama3.2:latest`.
            let model_found = models.iter().any(|name| {
                name == &config.model
                    || name
                        .strip_prefix(config.model.as_str())
                        .is_some_and(|tag| tag.starts_with(':'))
            });
            Ok(Outcome::Ok {
                value: Check {
                    models,
                    prices,
                    model_found,
                },
            })
        }
        Err(error) => Ok(Fallback::from(error).into()),
    }
}

/// «Скачать»: downloads `model` into the local Ollama, step by step on `progress`.
#[tauri::command]
pub async fn ai_pull(
    model: String,
    progress: Channel<ai::PullStep>,
    ai: State<'_, AiState>,
) -> CommandResult<Outcome<()>> {
    let config = ai.config();
    if config.kind != Some(ai::Kind::Ollama) {
        return Ok(Fallback::new("unsupported").into());
    }
    let client = match ai::Client::new(ai::Kind::Ollama, &config.base_url, None, &model) {
        Ok(client) => client,
        Err(error) => return Ok(Fallback::from(error).into()),
    };
    Ok(
        match client
            .pull(&model, |step| {
                // A closed window only stops the telling, not the download.
                let _ = progress.send(step);
            })
            .await
        {
            Ok(()) => Outcome::Ok { value: () },
            Err(error) => Fallback::from(error).into(),
        },
    )
}

/// «Подборка по словам»: the selection's controls for what the person wrote.
#[tauri::command]
pub async fn ai_words(
    text: String,
    ai: State<'_, AiState>,
) -> CommandResult<Outcome<words::Intent>> {
    let prompt = words::prompt(&text);
    Ok(match ai.ask(Task::Words, &prompt, false).await {
        Ok(value) => match words::read(value) {
            Ok(intent) => Outcome::Ok { value: intent },
            Err(error) => Fallback::from(error).into(),
        },
        Err(fallback) => fallback.into(),
    })
}

/// «Помощник»: a request in words becomes steps the app knows how to do.
/// Asks under the «words» consent: the request, the last turns and the short
/// context the frontend gathered leave the app, nothing else.
#[tauri::command]
pub async fn ai_assistant(
    request: String,
    context: assistant::Context,
    earlier: Vec<assistant::Turn>,
    ai: State<'_, AiState>,
) -> CommandResult<Outcome<assistant::Plan>> {
    let prompt = assistant::prompt(&request, &context, &earlier);
    Ok(match ai.ask(Task::Words, &prompt, false).await {
        Ok(value) => match assistant::read(value) {
            Ok(plan) => Outcome::Ok { value: plan },
            Err(error) => Fallback::from(error).into(),
        },
        Err(fallback) => fallback.into(),
    })
}

/// «Настоящие имена»: the model's guesses for uploads the rules are unsure
/// about, kept answers first; only the titles and uploaders go out.
#[tauri::command]
pub async fn ai_names(
    items: Vec<names::Ask>,
    ai: State<'_, AiState>,
) -> CommandResult<Outcome<Vec<names::Guess>>> {
    if !ai.config().consent.allows(Task::Names) {
        return Ok(Fallback::new("consent").into());
    }
    let mut found = Vec::new();
    let mut missing = Vec::new();
    for ask in items.into_iter().take(NAMES_PER_CALL) {
        let key = ask.track_id.to_string();
        match ai.cache(|cache| cache.get(Task::Names, &key, &ask.asked()))? {
            Some(Value::Null) => {}
            Some(kept) => match serde_json::from_value::<names::Guess>(kept) {
                Ok(guess) => found.push(guess),
                Err(_) => missing.push(ask),
            },
            None => missing.push(ask),
        }
    }
    for chunk in missing.chunks(NAMES_PER_REQUEST) {
        let answer = ai
            .ask(Task::Names, &names::prompt(chunk), true)
            .await
            .and_then(|value| names::read(value, chunk).map_err(Fallback::from));
        let guesses = match answer {
            Ok(guesses) => guesses,
            Err(fallback) if found.is_empty() => return Ok(fallback.into()),
            // What was found still counts; the rest is asked another time.
            Err(_) => break,
        };
        let at = now_ms();
        for ask in chunk {
            let guess = guesses.iter().find(|guess| guess.track_id == ask.track_id);
            let value = guess
                .and_then(|guess| serde_json::to_value(guess).ok())
                .unwrap_or(Value::Null);
            let key = ask.track_id.to_string();
            // A cache that cannot be written only means asking again next time.
            let _ = ai.cache(|cache| cache.put(Task::Names, &key, &ask.asked(), &value, at));
        }
        found.extend(guesses);
    }
    Ok(Outcome::Ok { value: found })
}

/// «Описание треков»: short descriptions of fresh tracks from what their
/// uploaders wrote, kept for the selection to read.
#[tauri::command]
pub async fn ai_describe(
    items: Vec<describe::Ask>,
    ai: State<'_, AiState>,
) -> CommandResult<Outcome<Vec<describe::Description>>> {
    if !ai.config().consent.allows(Task::Describe) {
        return Ok(Fallback::new("consent").into());
    }
    let mut found = Vec::new();
    let mut missing = Vec::new();
    for ask in items.into_iter().take(DESCRIBED_PER_CALL) {
        let key = ask.track_id.to_string();
        match ai.cache(|cache| cache.get(Task::Describe, &key, &ask.asked()))? {
            Some(Value::Null) => {}
            Some(kept) => match serde_json::from_value::<describe::Description>(kept) {
                Ok(described) => found.push(described),
                Err(_) => missing.push(ask),
            },
            None => missing.push(ask),
        }
    }
    for chunk in missing.chunks(DESCRIBED_PER_REQUEST) {
        let answer = ai
            .ask(Task::Describe, &describe::prompt(chunk), true)
            .await
            .and_then(|value| describe::read(value, chunk).map_err(Fallback::from));
        let described = match answer {
            Ok(described) => described,
            Err(fallback) if found.is_empty() => return Ok(fallback.into()),
            Err(_) => break,
        };
        let at = now_ms();
        for ask in chunk {
            let one = described.iter().find(|one| one.track_id == ask.track_id);
            let value = one
                .and_then(|one| serde_json::to_value(one).ok())
                .unwrap_or(Value::Null);
            let key = ask.track_id.to_string();
            let _ = ai.cache(|cache| cache.put(Task::Describe, &key, &ask.asked(), &value, at));
        }
        found.extend(described);
    }
    Ok(Outcome::Ok { value: found })
}

/// The kept descriptions of these tracks, read from this computer only — what
/// the selection can lean on, with no model and no network.
#[tauri::command]
pub fn ai_descriptions(
    track_ids: Vec<u64>,
    ai: State<'_, AiState>,
) -> CommandResult<Vec<describe::Description>> {
    ai.cache(|cache| {
        let mut found = Vec::new();
        for id in track_ids {
            if let Some(kept) = cache.latest(Task::Describe, &id.to_string())?
                && let Ok(one) = serde_json::from_value(kept)
            {
                found.push(one);
            }
        }
        Ok(found)
    })
}

/// Words a machine heard in a track. Mirrored by `Transcript` in `src/api/ai.ts`.
#[derive(Debug, Clone, Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Transcript {
    pub text: String,
    /// The model that listened.
    pub model: String,
    /// When, in ms since the epoch.
    pub at: i64,
}

/// The kept transcript of a track, if it was ever made.
#[tauri::command]
pub fn ai_transcript(track_id: u64, ai: State<'_, AiState>) -> CommandResult<Option<Transcript>> {
    ai.cache(|cache| {
        Ok(cache
            .latest(Task::Transcribe, &track_id.to_string())?
            .and_then(|kept| serde_json::from_value(kept).ok()))
    })
}

/// «Распознать по звуку»: only on the person's press, only the track's audio goes out.
#[tauri::command]
pub async fn ai_transcribe(
    track_id: u64,
    seconds: f64,
    ai: State<'_, AiState>,
    state: State<'_, AppState>,
    downloads: State<'_, DownloadsState>,
    local: State<'_, LocalFilesState>,
) -> CommandResult<Outcome<Transcript>> {
    // Every refusal before the audio is fetched, so nothing is downloaded for nothing.
    if let Err(fallback) = ai.client(Some(Task::Transcribe)).await {
        return Ok(fallback.into());
    }
    let client = state.client().await;
    let (bytes, file_name, mime) = match audio_of(client, &downloads, &local, track_id).await? {
        Audio::Ready {
            bytes,
            file_name,
            mime,
        } => (bytes, file_name, mime),
        Audio::TooBig => return Ok(Fallback::new("too-big").into()),
    };
    let seconds = if seconds.is_finite() {
        seconds.max(0.0)
    } else {
        0.0
    };
    match ai.transcribe(bytes, &file_name, mime, seconds).await {
        Ok((text, model)) => {
            let transcript = Transcript {
                text,
                model,
                at: now_ms(),
            };
            if let Ok(value) = serde_json::to_value(&transcript) {
                let key = track_id.to_string();
                let _ =
                    ai.cache(|cache| cache.put(Task::Transcribe, &key, "", &value, transcript.at));
            }
            Ok(Outcome::Ok { value: transcript })
        }
        Err(fallback) => Ok(fallback.into()),
    }
}

/// Forgets every answer the model gave; returns how many there were.
#[tauri::command]
pub fn ai_forget(ai: State<'_, AiState>) -> CommandResult<u64> {
    ai.cache(ai::Cache::forget)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn an_outcome_has_the_frontends_shape() {
        let ok: Outcome<u8> = Outcome::Ok { value: 3 };
        assert_eq!(
            serde_json::to_value(ok).unwrap(),
            json!({ "status": "ok", "value": 3 })
        );
        let fallback: Outcome<u8> = Fallback::new("cap").into();
        assert_eq!(
            serde_json::to_value(fallback).unwrap(),
            json!({ "status": "fallback", "reason": "cap", "detail": "" })
        );
    }
}
