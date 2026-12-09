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

/// A service the app knows, so its address, a model and its own key slot are
/// filled in. All of them speak OpenAI's `/chat/completions`; the ones on
/// this computer are free and take no key.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Service {
    #[serde(rename = "gemini")]
    Gemini,
    /// One key, models of every company, with their prices in `/models`.
    #[serde(rename = "openrouter")]
    OpenRouter,
    #[serde(rename = "deepseek")]
    DeepSeek,
    #[serde(rename = "mistral")]
    Mistral,
    /// Fast open models (Llama, Qwen, Kimi) and Whisper.
    #[serde(rename = "groq")]
    Groq,
    /// Kimi, by Moonshot AI.
    #[serde(rename = "moonshot")]
    Moonshot,
    /// Qwen in Alibaba Cloud (Model Studio, international).
    #[serde(rename = "qwen")]
    Qwen,
    /// YandexGPT in Yandex AI Studio: answers from Russia without a VPN.
    /// Its models live in a folder: `gpt://<folder>/<model>`.
    #[serde(rename = "yandex")]
    Yandex,
    /// LM Studio's local server: any downloaded model, Qwen and Bonsai too.
    #[serde(rename = "lmstudio")]
    LmStudio,
    /// `llama-server` from llama.cpp (or PrismML's fork, for 1-bit Bonsai).
    #[serde(rename = "llamacpp")]
    LlamaCpp,
}

impl Service {
    pub const ALL: [Self; 10] = [
        Self::Gemini,
        Self::OpenRouter,
        Self::DeepSeek,
        Self::Mistral,
        Self::Groq,
        Self::Moonshot,
        Self::Qwen,
        Self::Yandex,
        Self::LmStudio,
        Self::LlamaCpp,
    ];

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Gemini => "gemini",
            Self::OpenRouter => "openrouter",
            Self::DeepSeek => "deepseek",
            Self::Mistral => "mistral",
            Self::Groq => "groq",
            Self::Moonshot => "moonshot",
            Self::Qwen => "qwen",
            Self::Yandex => "yandex",
            Self::LmStudio => "lmstudio",
            Self::LlamaCpp => "llamacpp",
        }
    }

    pub fn base(self) -> &'static str {
        match self {
            Self::Gemini => "https://generativelanguage.googleapis.com/v1beta/openai",
            Self::OpenRouter => "https://openrouter.ai/api/v1",
            Self::DeepSeek => "https://api.deepseek.com/v1",
            Self::Mistral => "https://api.mistral.ai/v1",
            Self::Groq => "https://api.groq.com/openai/v1",
            Self::Moonshot => "https://api.moonshot.ai/v1",
            Self::Qwen => "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
            Self::Yandex => "https://llm.api.cloud.yandex.net/v1",
            Self::LmStudio => "http://localhost:1234/v1",
            Self::LlamaCpp => "http://localhost:8080/v1",
        }
    }

    /// A small, cheap model that is likely still there; «Проверить» lists the rest.
    pub fn default_model(self) -> &'static str {
        match self {
            Self::Gemini => "gemini-flash-lite-latest",
            Self::OpenRouter => "openai/gpt-4o-mini",
            Self::DeepSeek => "deepseek-chat",
            Self::Mistral => "mistral-small-latest",
            Self::Groq => "llama-3.1-8b-instant",
            Self::Moonshot => "kimi-latest",
            Self::Qwen => "qwen-flash",
            Self::Yandex => "yandexgpt-lite/latest",
            Self::LmStudio => "qwen/qwen3-4b",
            // `llama-server` answers with whatever model it was started with.
            Self::LlamaCpp => "local",
        }
    }

    /// On this computer: free, no key, nothing leaves it.
    pub fn local(self) -> bool {
        matches!(self, Self::LmStudio | Self::LlamaCpp)
    }

    /// The model `/audio/transcriptions` is asked with, where the service has one.
    pub fn transcribe_model(self) -> Option<&'static str> {
        match self {
            Self::Groq => Some("whisper-large-v3-turbo"),
            _ => None,
        }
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
    /// A known OpenAI-compatible service; `None` with `OpenAi`: one typed in by hand.
    pub service: Option<Service>,
    /// Yandex AI Studio's folder id, the models' home (`gpt://<folder>/…`).
    pub folder: String,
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
            service: None,
            folder: String::new(),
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
        self.folder = self.folder.trim().to_owned();
        if self.kind != Some(Kind::OpenAi) {
            self.service = None;
        }
        if self.service != Some(Service::Yandex) {
            self.folder.clear();
        }
        if let Some(kind) = self.kind {
            let (base, model) = match self.service {
                Some(service) => (service.base(), service.default_model()),
                None => (kind.default_base(), kind.default_model()),
            };
            if self.base_url.is_empty() || kind == Kind::Anthropic {
                self.base_url = base.into();
            }
            if self.model.is_empty() {
                self.model = model.into();
            }
        }
        // OpenAI's own name is the default; a service with another Whisper says its own.
        let own = self.service.and_then(Service::transcribe_model);
        if self.transcribe_model.is_empty()
            || (own.is_some() && self.transcribe_model == "whisper-1")
        {
            self.transcribe_model = self
                .service
                .and_then(Service::transcribe_model)
                .unwrap_or("whisper-1")
                .into();
        }
        self.cap_usd = if self.cap_usd.is_finite() {
            self.cap_usd.clamp(0.0, MAX_CAP_USD)
        } else {
            1.0
        };
        self.prices = if self.service.is_some_and(Service::local) {
            Prices {
                input_per_million: 0.0,
                output_per_million: 0.0,
                audio_per_minute: 0.0,
            }
        } else {
            Prices {
                input_per_million: price(self.prices.input_per_million),
                output_per_million: price(self.prices.output_per_million),
                audio_per_minute: price(self.prices.audio_per_minute),
            }
        };
        self
    }

    /// Whether the provider refuses to answer without a key.
    pub fn needs_key(&self) -> bool {
        match self.kind {
            Some(Kind::Anthropic) => true,
            Some(Kind::OpenAi) => self.service.is_some_and(|service| !service.local()),
            _ => false,
        }
    }

    /// Whether the provider takes a key at all (Ollama does not).
    pub fn takes_key(&self) -> bool {
        matches!(self.kind, Some(Kind::Anthropic | Kind::OpenAi))
    }

    /// Where this provider's key is kept: each service has its own, so
    /// switching between them never loses one. `None`: no key at all.
    pub fn key_slot(&self) -> Option<&'static str> {
        match (self.kind, self.service) {
            (Some(Kind::Anthropic), _) => Some("anthropic"),
            (Some(Kind::OpenAi), Some(service)) => Some(service.as_str()),
            (Some(Kind::OpenAi), None) => Some("openai"),
            _ => None,
        }
    }

    /// Whether the provider can hear audio (`/audio/transcriptions`).
    pub fn transcribes(&self) -> bool {
        self.kind.is_some_and(Kind::transcribes)
            && self
                .service
                .is_none_or(|service| service.transcribe_model().is_some())
    }

    /// The model's name as the provider wants it. Yandex keeps its models in
    /// the person's folder: `yandexgpt-lite/latest` becomes `gpt://<folder>/yandexgpt-lite/latest`.
    pub fn wire_model(&self) -> String {
        if self.service == Some(Service::Yandex) && !self.model.contains("://") {
            format!("gpt://{}/{}", self.folder, self.model)
        } else {
            self.model.clone()
        }
    }

    /// Headers the provider needs besides the key: Yandex names the folder.
    pub fn headers(&self) -> Vec<(&'static str, String)> {
        match self.service {
            Some(Service::Yandex) if !self.folder.is_empty() => {
                vec![("OpenAI-Project", self.folder.clone())]
            }
            _ => Vec::new(),
        }
    }

    /// What is still missing before a request can go out, besides the key.
    pub fn missing_folder(&self) -> bool {
        self.service == Some(Service::Yandex)
            && self.folder.is_empty()
            && !self.model.contains("://")
    }

    /// Whether answers cost money, so the monthly cap applies.
    pub fn paid(&self) -> bool {
        match self.kind {
            None | Some(Kind::Ollama) => false,
            Some(Kind::Anthropic) => true,
            Some(Kind::OpenAi) if self.service.is_some_and(Service::local) => false,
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
    fn a_known_service_fills_in_its_own_address_and_model() {
        let config = Config {
            kind: Some(Kind::OpenAi),
            service: Some(Service::Groq),
            ..Config::default()
        }
        .sane();
        assert_eq!(config.base_url, "https://api.groq.com/openai/v1");
        assert_eq!(config.model, "llama-3.1-8b-instant");
        assert_eq!(config.transcribe_model, "whisper-large-v3-turbo");
        assert!(config.needs_key() && config.transcribes() && config.paid());
        assert_eq!(config.key_slot(), Some("groq"));
        let gemini = Config {
            service: Some(Service::Gemini),
            ..config.clone()
        };
        assert!(!gemini.transcribes());
    }

    #[test]
    fn a_local_server_is_free_and_needs_no_key() {
        let config = Config {
            kind: Some(Kind::OpenAi),
            service: Some(Service::LmStudio),
            ..Config::default()
        }
        .sane();
        assert_eq!(config.base_url, "http://localhost:1234/v1");
        assert!(!config.needs_key() && !config.paid());
        assert_eq!(config.prices.input_per_million, 0.0);
    }

    #[test]
    fn yandex_asks_in_the_persons_folder() {
        let mut config = Config {
            kind: Some(Kind::OpenAi),
            service: Some(Service::Yandex),
            ..Config::default()
        }
        .sane();
        assert!(config.missing_folder());
        config.folder = " b1gabc ".into();
        let config = config.sane();
        assert!(!config.missing_folder());
        assert_eq!(config.wire_model(), "gpt://b1gabc/yandexgpt-lite/latest");
        assert_eq!(
            config.headers(),
            vec![("OpenAI-Project", "b1gabc".to_owned())]
        );
    }

    #[test]
    fn a_service_belongs_only_to_openai_compatible() {
        let config = Config {
            kind: Some(Kind::Anthropic),
            service: Some(Service::Groq),
            folder: "x".into(),
            ..Config::default()
        }
        .sane();
        assert_eq!(config.service, None);
        assert!(config.folder.is_empty());
        assert_eq!(config.key_slot(), Some("anthropic"));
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
