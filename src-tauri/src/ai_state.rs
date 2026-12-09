//! The AI layer's side of the app: how it is set up (`ai/config.json`), what
//! it cost this month (`ai/usage.json`), the answers already given
//! (`ai/ai.sqlite3`) — all in the app's data folder — and the key, which
//! lives only in the system keychain and is read once per run.
//!
//! This is also the gate: nothing reaches a provider unless one is set up,
//! the person agreed to that job, a key is there when the provider needs
//! one, and a paid provider is still under this month's cap. Background jobs
//! (names, descriptions) take turns, one request at a time, so a local model
//! is never flooded and the person's own question never waits behind many.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use ai::{Cache, Client, Config, Ledger, Prompt, Task, Tokens};
use serde::Serialize;
use serde_json::Value;
use tokio::sync::Semaphore;

use crate::error::{CommandError, CommandResult};
use crate::keychain;

pub const FOLDER: &str = "ai";
const CONFIG_FILE: &str = "config.json";
const LEDGER_FILE: &str = "usage.json";
const CACHE_FILE: &str = "ai.sqlite3";
/// A request this cheap is always within the cap's last cent.
const SMALLEST_REQUEST_USD: f64 = 0.0001;

/// Why the model did not answer, so the app quietly used its rules. `detail`
/// never holds the key. Mirrored by `AiFallback` in `src/api/ai.ts`.
#[derive(Debug, Clone, Serialize)]
pub struct Fallback {
    pub reason: &'static str,
    pub detail: String,
}

impl Fallback {
    pub fn new(reason: &'static str) -> Self {
        Self {
            reason,
            detail: String::new(),
        }
    }
}

impl From<ai::Error> for Fallback {
    fn from(error: ai::Error) -> Self {
        Self {
            reason: error.reason(),
            detail: error.to_string(),
        }
    }
}

pub struct AiState {
    folder: Option<PathBuf>,
    config: Mutex<Config>,
    ledger: Mutex<Ledger>,
    cache: Result<Mutex<Cache>, String>,
    /// Each provider's key as read from the keychain, by slot; a slot not
    /// yet asked about is missing.
    keys: tokio::sync::Mutex<HashMap<&'static str, Option<String>>>,
    background: Semaphore,
}

fn read_json<T: serde::de::DeserializeOwned + Default>(path: &Path) -> T {
    fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

/// Written whole or not at all: next to it first, then moved over the old one.
fn write_json(path: &Path, value: &impl Serialize) -> std::io::Result<()> {
    let bytes = serde_json::to_vec_pretty(value).map_err(std::io::Error::other)?;
    let fresh = path.with_extension("json.new");
    fs::write(&fresh, bytes)?;
    fs::rename(&fresh, path)
}

impl AiState {
    /// The AI layer kept in `data/ai/`; without a data folder it still works for this run.
    pub fn open(data: Option<&Path>) -> Self {
        let folder = data.map(|data| data.join(FOLDER));
        let made = folder
            .as_ref()
            .map(|folder| fs::create_dir_all(folder).is_ok());
        let usable = folder.clone().filter(|_| made == Some(true));
        let config = usable
            .as_ref()
            .map(|folder| read_json::<Config>(&folder.join(CONFIG_FILE)).sane())
            .unwrap_or_default();
        let ledger = usable
            .as_ref()
            .map(|folder| read_json::<Ledger>(&folder.join(LEDGER_FILE)))
            .unwrap_or_default();
        let cache = match &usable {
            Some(folder) => Cache::open(&folder.join(CACHE_FILE)),
            None => Cache::in_memory(),
        }
        .map(Mutex::new)
        .map_err(|error| error.to_string());
        Self {
            folder: usable,
            config: Mutex::new(config),
            ledger: Mutex::new(ledger),
            cache,
            keys: tokio::sync::Mutex::new(HashMap::new()),
            background: Semaphore::new(1),
        }
    }

    pub fn config(&self) -> Config {
        self.config
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone()
    }

    pub fn save_config(&self, config: Config) -> CommandResult<Config> {
        let config = config.sane();
        if let Some(folder) = &self.folder {
            write_json(&folder.join(CONFIG_FILE), &config)
                .map_err(|error| CommandError::Storage(error.to_string()))?;
        }
        *self
            .config
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner()) = config.clone();
        Ok(config)
    }

    /// This month's use (an empty ledger once the month turned).
    pub fn usage(&self) -> Ledger {
        let month = ai::month_now();
        let mut ledger = self
            .ledger
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *ledger = std::mem::take(&mut *ledger).for_month(&month);
        ledger.clone()
    }

    fn charge(&self, config: &Config, tokens: Tokens, audio_seconds: f64) {
        let month = ai::month_now();
        let cost = ai::cost(config, tokens, audio_seconds);
        let mut ledger = self
            .ledger
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *ledger = std::mem::take(&mut *ledger).for_month(&month);
        ledger.add(tokens, audio_seconds, cost);
        if let Some(folder) = &self.folder {
            // A ledger that cannot be written only forgets this request's cost after a restart.
            let _ = write_json(&folder.join(LEDGER_FILE), &*ledger);
        }
    }

    /// The key of the provider as set up now (each provider has its own).
    pub async fn key(&self) -> CommandResult<Option<String>> {
        let Some(slot) = self.config().key_slot() else {
            return Ok(None);
        };
        let mut kept = self.keys.lock().await;
        if let Some(key) = kept.get(slot) {
            return Ok(key.clone());
        }
        let key = keychain::load_ai_key(slot).await?;
        kept.insert(slot, key.clone());
        Ok(key)
    }

    /// Stores the current provider's key in the keychain (an empty one deletes it).
    pub async fn set_key(&self, key: &str) -> CommandResult<()> {
        let Some(slot) = self.config().key_slot() else {
            return Ok(());
        };
        let key = key.trim();
        let mut kept = self.keys.lock().await;
        if key.is_empty() {
            keychain::forget_ai_key(slot).await?;
            kept.insert(slot, None);
        } else {
            keychain::save_ai_key(slot, key.to_owned()).await?;
            kept.insert(slot, Some(key.to_owned()));
        }
        Ok(())
    }

    pub fn cache<T>(&self, read: impl FnOnce(&Cache) -> ai::Result<T>) -> CommandResult<T> {
        let cache = self
            .cache
            .as_ref()
            .map_err(|reason| CommandError::Storage(reason.clone()))?;
        let cache = cache
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        read(&cache).map_err(|error| CommandError::Storage(error.to_string()))
    }

    /// A client for the provider as set up, when `task` may go to it. `None`: «проверить».
    pub async fn client(&self, task: Option<Task>) -> Result<(Client, Config), Fallback> {
        let config = self.config();
        let Some(kind) = config.kind else {
            return Err(Fallback::new("off"));
        };
        if let Some(task) = task {
            if !config.consent.allows(task) {
                return Err(Fallback::new("consent"));
            }
            if task == Task::Transcribe && !config.transcribes() {
                return Err(Fallback::new("unsupported"));
            }
        }
        if config.missing_folder() {
            return Err(Fallback::new("folder"));
        }
        let key = self.key().await.map_err(|error| Fallback {
            reason: "keychain",
            detail: error.to_string(),
        })?;
        if key.is_none() && config.needs_key() {
            return Err(Fallback::new("no-key"));
        }
        let client = Client::new(kind, &config.base_url, key, &config.wire_model())?
            .with_headers(config.headers());
        Ok((client, config))
    }

    fn within_cap(&self, config: &Config, next: f64) -> Result<(), Fallback> {
        if config.paid() && !self.usage().allows(config.cap_usd, next) {
            return Err(Fallback::new("cap"));
        }
        Ok(())
    }

    /// The model's answer to `prompt`, checked against its shape. Background
    /// jobs wait their turn; the person's own question does not.
    pub async fn ask(
        &self,
        task: Task,
        prompt: &Prompt,
        background: bool,
    ) -> Result<Value, Fallback> {
        let (client, config) = self.client(Some(task)).await?;
        let _turn = if background {
            Some(
                self.background
                    .acquire()
                    .await
                    .map_err(|_| Fallback::new("off"))?,
            )
        } else {
            None
        };
        self.within_cap(&config, SMALLEST_REQUEST_USD)?;
        let (text, tokens) = client.ask(prompt).await?;
        self.charge(&config, tokens, 0.0);
        Ok(ai::parse_answer(&text, &prompt.schema)?)
    }

    /// The words heard in `audio`, `seconds` long.
    pub async fn transcribe(
        &self,
        audio: Vec<u8>,
        file_name: &str,
        mime: &str,
        seconds: f64,
    ) -> Result<(String, String), Fallback> {
        let (client, config) = self.client(Some(Task::Transcribe)).await?;
        let expected = ai::cost(&config, Tokens::default(), seconds);
        self.within_cap(&config, expected.max(SMALLEST_REQUEST_USD))?;
        let text = client
            .transcribe(&config.transcribe_model, audio, file_name, mime)
            .await?;
        self.charge(&config, Tokens::default(), seconds);
        Ok((text, config.transcribe_model))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ai::{Consent, Kind};

    fn state(folder: &Path) -> AiState {
        AiState::open(Some(folder))
    }

    #[test]
    fn keeps_the_setup_between_runs() {
        let folder = std::env::temp_dir().join(format!("cloudify-ai-{}", std::process::id()));
        let _ = fs::remove_dir_all(&folder);
        let first = state(&folder);
        let saved = first
            .save_config(Config {
                kind: Some(Kind::Ollama),
                consent: Consent {
                    words: true,
                    ..Consent::default()
                },
                ..Config::default()
            })
            .unwrap();
        assert_eq!(saved.model, "llama3.2");
        let again = state(&folder);
        assert_eq!(again.config(), saved);
        let _ = fs::remove_dir_all(&folder);
    }

    #[tokio::test]
    async fn nothing_goes_out_without_a_provider_or_consent() {
        let ai = AiState::open(None);
        let prompt = ai::tasks::words::prompt("грустное");
        let off = ai.ask(Task::Words, &prompt, false).await.unwrap_err();
        assert_eq!(off.reason, "off");
        ai.save_config(Config {
            kind: Some(Kind::Ollama),
            ..Config::default()
        })
        .unwrap();
        let refused = ai.ask(Task::Words, &prompt, false).await.unwrap_err();
        assert_eq!(refused.reason, "consent");
    }

    #[test]
    fn a_paid_provider_stops_at_the_cap() {
        let ai = AiState::open(None);
        let config = ai
            .save_config(Config {
                kind: Some(Kind::Anthropic),
                cap_usd: 0.01,
                ..Config::default()
            })
            .unwrap();
        assert!(ai.within_cap(&config, SMALLEST_REQUEST_USD).is_ok());
        ai.charge(
            &config,
            Tokens {
                input: 50_000,
                output: 10_000,
            },
            0.0,
        );
        assert_eq!(
            ai.within_cap(&config, SMALLEST_REQUEST_USD)
                .unwrap_err()
                .reason,
            "cap"
        );
        let free = Config {
            kind: Some(Kind::Ollama),
            cap_usd: 0.0,
            ..Config::default()
        };
        assert!(ai.within_cap(&free, 1.0).is_ok());
    }
}
