//! How the person set the AI up: which provider, where, which model, the
//! monthly cap and which jobs it may do. Everything but the key, which only
//! ever lives in the system keychain. Mirrored by `AiConfig` in `src/api/ai.ts`.

use serde::{Deserialize, Serialize};

/// Who answers.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Kind {
    /// A local Ollama: free, and nothing leaves the computer.
    #[serde(rename = "ollama")]
    Ollama,
    /// Anything that speaks OpenAI's `/chat/completions`: OpenAI itself,
    /// OpenRouter, Groq, LM Studio, a local llama.cpp server…
    #[serde(rename = "openai")]
    OpenAi,
    #[serde(rename = "anthropic")]
    Anthropic,
}

impl Kind {
    pub fn default_base(self) -> &'static str {
        match self {
            Self::Ollama => "http://localhost:11434",
            Self::OpenAi => "https://api.openai.com/v1",
            Self::Anthropic => "https://api.anthropic.com",
        }
    }

    /// A small, cheap model for short structured answers. The person can pick any other.
    pub fn default_model(self) -> &'static str {
        match self {
            Self::Ollama => "llama3.2",
            Self::OpenAi => "gpt-4o-mini",
            // The current Haiku: the cheapest current Claude, enough for these short jobs.
            Self::Anthropic => "claude-haiku-5-5",
        }
    }

    /// Anthropic refuses without a key; the others may run without one (a local server).
    pub fn needs_key(self) -> bool {
        matches!(self, Self::Anthropic)
    }

    /// Only OpenAI-compatible services have `/audio/transcriptions`.
    pub fn transcribes(self) -> bool {
        matches!(self, Self::OpenAi)
    }
}

/// One job the app may give the model; each needs its own consent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Task {
    /// «Подборка по словам»: what the person wrote.
    Words,
    /// «Настоящие имена»: an upload's title and its uploader's name.
    Names,
    /// «Описание треков»: a fresh track's title, uploader, genre, tags and description.
    Describe,
    /// «Текст по звуку»: the track's audio.
    Transcribe,
}

impl Task {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Words => "words",
            Self::Names => "names",
            Self::Describe => "describe",
            Self::Transcribe => "transcribe",
        }
    }
}

/// Which jobs the person agreed to send. All off until switched on.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct Consent {
    pub words: bool,
    pub names: bool,
    pub describe: bool,
    pub transcribe: bool,
}

impl Consent {
    pub fn allows(&self, task: Task) -> bool {
        match task {
            Task::Words => self.words,
            Task::Names => self.names,
            Task::Describe => self.describe,
            Task::Transcribe => self.transcribe,
        }
    }
}

/// What an OpenAI-compatible service charges, in US dollars, to count
/// against the cap. Anthropic's prices are known (`ledger.rs`); Ollama is free.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Prices {
    pub input_per_million: f64,
    pub output_per_million: f64,
    pub audio_per_minute: f64,
}

impl Default for Prices {
    /// Rough, on the high side for small models, so the cap errs towards stopping early.
    fn default() -> Self {
        Self {
            input_per_million: 0.5,
            output_per_million: 2.0,
            audio_per_minute: 0.006,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Config {
    /// `None`: no AI at all, and the app plays by its rules.
    pub kind: Option<Kind>,
    /// Where the provider answers (Ollama and OpenAI-compatible; Anthropic's is fixed).
    pub base_url: String,
    pub model: String,
    /// The model `/audio/transcriptions` is asked with (OpenAI-compatible only).
    pub transcribe_model: String,
    pub prices: Prices,
    /// The most a paid provider may cost in a calendar month, in US dollars.
    pub cap_usd: f64,
    pub consent: Consent,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            kind: None,
            base_url: String::new(),
            model: String::new(),
            transcribe_model: "whisper-1".into(),
            prices: Prices::default(),
            cap_usd: 1.0,
            consent: Consent::default(),
        }
    }
}

const MAX_CAP_USD: f64 = 1000.0;
const MAX_PRICE: f64 = 1000.0;

fn price(value: f64) -> f64 {
    if value.is_finite() {
        value.clamp(0.0, MAX_PRICE)
    } else {
        0.0
    }
}

impl Config {
    /// The same setup with empty fields filled and numbers kept in range.
    pub fn sane(mut self) -> Self {
        self.base_url = self.base_url.trim().trim_end_matches('/').to_owned();
        self.model = self.model.trim().to_owned();
        self.transcribe_model = self.transcribe_model.trim().to_owned();
        if let Some(kind) = self.kind {
            if self.base_url.is_empty() || kind == Kind::Anthropic {
                self.base_url = kind.default_base().into();
            }
            if self.model.is_empty() {
                self.model = kind.default_model().into();
            }
        }
        if self.transcribe_model.is_empty() {
            self.transcribe_model = "whisper-1".into();
        }
        self.cap_usd = if self.cap_usd.is_finite() {
            self.cap_usd.clamp(0.0, MAX_CAP_USD)
        } else {
            1.0
        };
        self.prices = Prices {
            input_per_million: price(self.prices.input_per_million),
            output_per_million: price(self.prices.output_per_million),
            audio_per_minute: price(self.prices.audio_per_minute),
        };
        self
    }

    /// Whether answers cost money, so the monthly cap applies.
    pub fn paid(&self) -> bool {
        match self.kind {
            None | Some(Kind::Ollama) => false,
            Some(Kind::Anthropic) => true,
            Some(Kind::OpenAi) => {
                self.prices.input_per_million > 0.0
                    || self.prices.output_per_million > 0.0
                    || self.prices.audio_per_minute > 0.0
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fills_in_what_was_left_empty() {
        let config = Config {
            kind: Some(Kind::Ollama),
            base_url: " http://localhost:11434/ ".into(),
            cap_usd: f64::NAN,
            ..Config::default()
        }
        .sane();
        assert_eq!(config.base_url, "http://localhost:11434");
        assert_eq!(config.model, "llama3.2");
        assert_eq!(config.cap_usd, 1.0);
        assert!(!config.paid());
    }

    #[test]
    fn anthropic_always_answers_at_its_own_address() {
        let config = Config {
            kind: Some(Kind::Anthropic),
            base_url: "https://example.com".into(),
            ..Config::default()
        }
        .sane();
        assert_eq!(config.base_url, "https://api.anthropic.com");
        assert_eq!(config.model, "claude-haiku-5-5");
        assert!(config.paid());
    }

    #[test]
    fn a_free_openai_compatible_server_has_no_cap() {
        let mut config = Config {
            kind: Some(Kind::OpenAi),
            ..Config::default()
        }
        .sane();
        assert!(config.paid());
        config.prices = Prices {
            input_per_million: 0.0,
            output_per_million: 0.0,
            audio_per_minute: 0.0,
        };
        assert!(!config.paid());
    }

    #[test]
    fn reads_an_old_or_partial_file() {
        let config: Config = serde_json::from_str(r#"{"kind":"openai","consent":{"names":true}}"#)
            .expect("partial config");
        assert_eq!(config.kind, Some(Kind::OpenAi));
        assert!(config.consent.names && !config.consent.words);
        assert_eq!(config.transcribe_model, "whisper-1");
    }
}
