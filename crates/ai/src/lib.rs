//! An optional language model the person brings — a local Ollama (the
//! preferred one: nothing leaves the computer), any OpenAI-compatible
//! service, or Anthropic — and the few jobs the app gives it.
//!
//! The model only reads and describes language: it turns «что-то грустное
//! под дождь» into the selection's own controls, guesses a re-upload's real
//! artist and title, describes a fresh track in a few numbers, and writes
//! down the words it hears. What to play and what to show stays with the
//! app's ordinary code, which treats every answer as a suggestion.
//!
//! Every answer must be JSON of one strict shape (`schema.rs`), checked here
//! after the provider's own constrained decoding; anything else is a bad
//! answer, and the caller quietly goes back to its rules. Nothing here
//! stores the key or logs it: the caller hands it in for each client.

#![forbid(unsafe_code)]

pub mod assistant;
mod cache;
mod ledger;
mod provider;
mod schema;
mod settings;
pub mod tasks;

pub use cache::Cache;
pub use ledger::{Ledger, anthropic_price, cost, month_now};
pub use provider::{Client, Model, Prompt, PullStep, Tokens, parse_answer, stays_here};
pub use schema::validate;
pub use settings::{Config, Consent, Kind, Prices, Service, Task};

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("the AI provider could not be reached: {0}")]
    Network(String),
    /// 401 / 403: the key is wrong, expired or has no access to the model.
    #[error("the AI provider did not accept the key")]
    Key,
    #[error("the AI provider asks to wait")]
    RateLimited,
    #[error("the AI provider answered {0}: {1}")]
    Status(u16, String),
    /// The answer was not JSON of the asked shape, was cut off or refused.
    #[error("the model's answer did not fit: {0}")]
    Answer(String),
    /// This provider cannot do it (Anthropic and Ollama do not transcribe audio).
    #[error("this provider cannot do that")]
    Unsupported,
    /// A key would travel unencrypted to another machine.
    #[error("a key is never sent over plain http to {0}")]
    Insecure(String),
    #[error("the address does not work: {0}")]
    Address(String),
    #[error("the AI cache: {0}")]
    Cache(String),
}

impl Error {
    /// The frontend's word for why the rules took over.
    pub fn reason(&self) -> &'static str {
        match self {
            Self::Network(_) => "network",
            Self::Key => "key",
            Self::RateLimited => "rate-limited",
            Self::Status(..) => "api",
            Self::Answer(_) => "answer",
            Self::Unsupported => "unsupported",
            Self::Insecure(_) => "insecure",
            Self::Address(_) => "address",
            Self::Cache(_) => "storage",
        }
    }
}

impl From<rusqlite::Error> for Error {
    fn from(error: rusqlite::Error) -> Self {
        Self::Cache(error.to_string())
    }
}

pub type Result<T> = std::result::Result<T, Error>;
