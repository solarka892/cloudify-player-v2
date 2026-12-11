//! Talking to the provider: the models it has, one strict-JSON answer, and
//! (OpenAI-compatible services only) the words heard in a piece of audio.
//!
//! - **Ollama**: `POST /api/chat` with `format` set to the schema,
//!   `GET /api/tags` for the installed models, `POST /api/pull` to download
//!   one (its progress streamed line by line). No key.
//! - **OpenAI-compatible**: `POST {base}/chat/completions` with a
//!   `json_schema` response format (a server that does not know it gets
//!   one more try with plain `json_object`, then with no format at all), `GET {base}/models`,
//!   `POST {base}/audio/transcriptions`. The key, if any, as a bearer token.
//!   OpenRouter's `/models` also says what each model costs.
//! - **Anthropic**: `POST /v1/messages` with `output_config.format` (JSON
//!   outputs) and low effort, `GET /v1/models`; `x-api-key` and
//!   `anthropic-version: 2026-10-21`.
//!
//! Redirects are not followed, so the key never reaches another host, and a
//! key never travels over plain http except to this very computer.

use std::time::Duration;

use reqwest::{Method, RequestBuilder, StatusCode, redirect};
use serde_json::{Value, json};
use url::Url;

use crate::schema::validate;
use crate::settings::Kind;
use crate::{Error, Result};

const USER_AGENT: &str = "Cloudify (desktop music player)";
const ANTHROPIC_VERSION: &str = "2026-10-21";
const CONNECT: Duration = Duration::from_secs(10);
/// A local model may be loading into memory on its first question.
const LOCAL_ANSWER: Duration = Duration::from_secs(180);
const REMOTE_ANSWER: Duration = Duration::from_secs(90);
const TRANSCRIPTION: Duration = Duration::from_secs(300);
/// What a provider's error message may add to the reason, at most.
const DETAIL_CHARS: usize = 160;

/// Tokens a request used, as the provider counted them.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Tokens {
    pub input: u64,
    pub output: u64,
}

/// One model a provider offers, with its price where the provider says it
/// (OpenRouter does), in US dollars per million tokens.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Model {
    pub id: String,
    pub input_per_million: Option<f64>,
    pub output_per_million: Option<f64>,
}

/// How far a model's download into Ollama got. Mirrored by `AiPullStep` in `src/api/ai.ts`.
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PullStep {
    /// Ollama's own word: `pulling manifest`, `downloading …`, `success`.
    pub status: String,
    /// Bytes of the part being downloaded, when known.
    pub total: Option<u64>,
    pub completed: Option<u64>,
}

/// One question with a strict answer shape.
#[derive(Debug, Clone)]
pub struct Prompt {
    /// A short name for the shape (OpenAI's `json_schema.name`).
    pub name: &'static str,
    pub system: String,
    pub user: String,
    pub schema: Value,
    pub max_tokens: u32,
}

#[derive(Clone)]
pub struct Client {
    http: reqwest::Client,
    kind: Kind,
    base: Url,
    key: Option<String>,
    model: String,
    headers: Vec<(&'static str, String)>,
}

impl std::fmt::Debug for Client {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        // Never the key.
        f.debug_struct("Client")
            .field("kind", &self.kind)
            .field("base", &self.base.as_str())
            .field("model", &self.model)
            .finish_non_exhaustive()
    }
}

fn is_this_computer(url: &Url) -> bool {
    match url.host() {
        Some(url::Host::Domain(name)) => name.eq_ignore_ascii_case("localhost"),
        Some(url::Host::Ipv4(ip)) => ip.is_loopback(),
        Some(url::Host::Ipv6(ip)) => ip.is_loopback(),
        None => false,
    }
}

/// Whether the address is this very computer, so nothing leaves it.
pub fn stays_here(base: &str) -> bool {
    Url::parse(base.trim()).is_ok_and(|url| is_this_computer(&url))
}

impl Client {
    /// A client for `kind` at `base`. `key` is sent only to `base`, and only over
    /// https unless `base` is this computer.
    pub fn new(kind: Kind, base: &str, key: Option<String>, model: &str) -> Result<Self> {
        let base = Url::parse(base.trim()).map_err(|error| Error::Address(error.to_string()))?;
        if !matches!(base.scheme(), "http" | "https") || base.host().is_none() {
            return Err(Error::Address(base.to_string()));
        }
        let key = key
            .map(|key| key.trim().to_owned())
            .filter(|key| !key.is_empty());
        if key.is_some() && base.scheme() == "http" && !is_this_computer(&base) {
            return Err(Error::Insecure(
                base.host_str().unwrap_or_default().to_owned(),
            ));
        }
        let http = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .connect_timeout(CONNECT)
            .redirect(redirect::Policy::none())
            .build()
            .map_err(|error| Error::Network(error.to_string()))?;
        Ok(Self {
            http,
            kind,
            base,
            key,
            model: model.trim().to_owned(),
            headers: Vec::new(),
        })
    }

    /// The same client, sending these headers with every request too.
    #[must_use]
    pub fn with_headers(mut self, headers: Vec<(&'static str, String)>) -> Self {
        self.headers = headers;
        self
    }

    fn url(&self, path: &str) -> String {
        format!("{}/{}", self.base.as_str().trim_end_matches('/'), path)
    }

    fn request(&self, method: Method, path: &str) -> RequestBuilder {
        let mut request = self.http.request(method, self.url(path));
        for (name, value) in &self.headers {
            request = request.header(*name, value);
        }
        match (self.kind, &self.key) {
            (Kind::Anthropic, key) => request
                .header("x-api-key", key.as_deref().unwrap_or_default())
                .header("anthropic-version", ANTHROPIC_VERSION),
            (_, Some(key)) => request.bearer_auth(key),
            (_, None) => request,
        }
    }

    /// The body of a successful answer, or what went wrong in the provider's words.
    async fn send(&self, request: RequestBuilder) -> Result<String> {
        let response = request
            .send()
            .await
            .map_err(|error| Error::Network(error.without_url().to_string()))?;
        let status = response.status();
        let body = response
            .text()
            .await
            .map_err(|error| Error::Network(error.without_url().to_string()))?;
        if status.is_success() {
            return Ok(body);
        }
        Err(match status {
            StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => Error::Key,
            StatusCode::TOO_MANY_REQUESTS => Error::RateLimited,
            _ => Error::Status(status.as_u16(), self.detail(&body)),
        })
    }

    /// A provider's error message, short, and with the key blotted out should it be echoed.
    fn detail(&self, body: &str) -> String {
        let parsed: Option<Value> = serde_json::from_str(body).ok();
        let message = parsed
            .as_ref()
            .and_then(|value| {
                value
                    .pointer("/error/message")
                    .or_else(|| value.get("error"))
                    .or_else(|| value.get("message"))
            })
            .and_then(Value::as_str)
            .unwrap_or(body);
        let mut text: String = message.chars().take(DETAIL_CHARS).collect();
        if let Some(key) = &self.key {
            text = text.replace(key.as_str(), "•••");
        }
        text
    }

    /// The models the provider offers (for Ollama: the ones installed).
    pub async fn models(&self) -> Result<Vec<Model>> {
        let (path, list, field) = match self.kind {
            Kind::Ollama => ("api/tags", "/models", "name"),
            Kind::OpenAi => ("models", "/data", "id"),
            Kind::Anthropic => ("v1/models?limit=100", "/data", "id"),
        };
        let body = self
            .send(self.request(Method::GET, path).timeout(REMOTE_ANSWER))
            .await?;
        let value: Value =
            serde_json::from_str(&body).map_err(|error| Error::Answer(error.to_string()))?;
        let mut models: Vec<Model> = value
            .pointer(list)
            .and_then(Value::as_array)
            .ok_or_else(|| Error::Answer("no list of models".into()))?
            .iter()
            .filter_map(|model| {
                let id = model.get(field).and_then(Value::as_str)?.to_owned();
                Some(Model {
                    id,
                    input_per_million: per_million(model.pointer("/pricing/prompt")),
                    output_per_million: per_million(model.pointer("/pricing/completion")),
                })
            })
            .collect();
        models.sort_by(|a, b| a.id.cmp(&b.id));
        models.dedup_by(|a, b| a.id == b.id);
        Ok(models)
    }

    /// Downloads `model` into Ollama, telling `progress` each step. Done when
    /// Ollama says `success`; its own error otherwise.
    pub async fn pull(&self, model: &str, mut progress: impl FnMut(PullStep)) -> Result<()> {
        if self.kind != Kind::Ollama {
            return Err(Error::Unsupported);
        }
        let mut response = self
            .request(Method::POST, "api/pull")
            .json(&json!({ "model": model.trim(), "stream": true }))
            .send()
            .await
            .map_err(|error| Error::Network(error.without_url().to_string()))?;
        let status = response.status();
        if !status.is_success() {
            let body = response.text().await.unwrap_or_default();
            return Err(Error::Status(status.as_u16(), self.detail(&body)));
        }
        let mut pending: Vec<u8> = Vec::new();
        let mut done = false;
        loop {
            let chunk = response
                .chunk()
                .await
                .map_err(|error| Error::Network(error.without_url().to_string()))?;
            let at_end = chunk.is_none();
            if let Some(chunk) = chunk {
                pending.extend_from_slice(&chunk);
            } else if !pending.is_empty() {
                pending.push(b'\n');
            }
            while let Some(end) = pending.iter().position(|&byte| byte == b'\n') {
                let line: Vec<u8> = pending.drain(..=end).collect();
                let Ok(value) = serde_json::from_slice::<Value>(&line) else {
                    continue;
                };
                if let Some(error) = value.get("error").and_then(Value::as_str) {
                    return Err(Error::Status(
                        status.as_u16(),
                        self.detail(&json!({ "error": error }).to_string()),
                    ));
                }
                let step = PullStep {
                    status: value
                        .get("status")
                        .and_then(Value::as_str)
                        .unwrap_or_default()
                        .to_owned(),
                    total: value.get("total").and_then(Value::as_u64),
                    completed: value.get("completed").and_then(Value::as_u64),
                };
                done |= step.status == "success";
                progress(step);
            }
            if at_end {
                break;
            }
        }
        if done {
            Ok(())
        } else {
            Err(Error::Answer("the download stopped".into()))
        }
    }

    /// The model's answer to `prompt` as raw text (meant to be JSON), with the tokens it took.
    /// Read it with [`parse_answer`]; the tokens count even when the answer is bad.
    pub async fn ask(&self, prompt: &Prompt) -> Result<(String, Tokens)> {
        match self.kind {
            Kind::Ollama => self.ask_ollama(prompt).await,
            Kind::OpenAi => self.ask_openai(prompt).await,
            Kind::Anthropic => self.ask_anthropic(prompt).await,
        }
    }

    async fn ask_ollama(&self, prompt: &Prompt) -> Result<(String, Tokens)> {
        let body = json!({
            "model": self.model,
            "messages": [
                { "role": "system", "content": system_with_shape(prompt) },
                { "role": "user", "content": prompt.user },
            ],
            "stream": false,
            "format": prompt.schema,
            "options": { "temperature": 0 },
        });
        let text = self
            .send(
                self.request(Method::POST, "api/chat")
                    .timeout(LOCAL_ANSWER)
                    .json(&body),
            )
            .await?;
        let value: Value =
            serde_json::from_str(&text).map_err(|error| Error::Answer(error.to_string()))?;
        let tokens = Tokens {
            input: count(&value, "/prompt_eval_count"),
            output: count(&value, "/eval_count"),
        };
        if value.get("done_reason").and_then(Value::as_str) == Some("length") {
            return Err(Error::Answer("cut off".into()));
        }
        let content = value
            .pointer("/message/content")
            .and_then(Value::as_str)
            .ok_or_else(|| Error::Answer("no message".into()))?;
        Ok((content.to_owned(), tokens))
    }

    async fn ask_openai(&self, prompt: &Prompt) -> Result<(String, Tokens)> {
        let messages = json!([
            { "role": "system", "content": system_with_shape(prompt) },
            { "role": "user", "content": prompt.user },
        ]);
        let strict = json!({
            "model": self.model,
            "messages": messages,
            "max_tokens": prompt.max_tokens,
            "response_format": {
                "type": "json_schema",
                "json_schema": { "name": prompt.name, "strict": true, "schema": prompt.schema },
            },
        });
        let timeout = if is_this_computer(&self.base) {
            LOCAL_ANSWER
        } else {
            REMOTE_ANSWER
        };
        let mut loose = strict.clone();
        loose["response_format"] = json!({ "type": "json_object" });
        let mut plain = strict.clone();
        if let Some(body) = plain.as_object_mut() {
            body.remove("response_format");
        }
        let post = |body: &Value| {
            self.request(Method::POST, "chat/completions")
                .timeout(timeout)
                .json(body)
        };
        // DeepSeek knows only `json_object`; asking it for a schema first is a wasted turn.
        let first = if knows_no_schema(&self.base) {
            &loose
        } else {
            &strict
        };
        let text = match self.send(post(first)).await {
            // A compatible server that does not know `json_schema` (servers refuse it with
            // 400, 422 or even 500): the shape is in the prompt; then without any format.
            Err(Error::Status(..)) => match self.send(post(&loose)).await {
                Err(Error::Status(..)) => self.send(post(&plain)).await?,
                other => other?,
            },
            other => other?,
        };
        let value: Value =
            serde_json::from_str(&text).map_err(|error| Error::Answer(error.to_string()))?;
        let tokens = Tokens {
            input: count(&value, "/usage/prompt_tokens"),
            output: count(&value, "/usage/completion_tokens"),
        };
        let choice = value
            .pointer("/choices/0")
            .ok_or_else(|| Error::Answer("no choice".into()))?;
        if choice.get("finish_reason").and_then(Value::as_str) == Some("length") {
            return Err(Error::Answer("cut off".into()));
        }
        if choice
            .pointer("/message/refusal")
            .is_some_and(|refusal| !refusal.is_null())
        {
            return Err(Error::Answer("refused".into()));
        }
        let content = choice
            .pointer("/message/content")
            .and_then(Value::as_str)
            .ok_or_else(|| Error::Answer("no message".into()))?;
        Ok((content.to_owned(), tokens))
    }

    async fn ask_anthropic(&self, prompt: &Prompt) -> Result<(String, Tokens)> {
        let mut output = json!({ "format": { "type": "json_schema", "schema": prompt.schema } });
        if takes_effort(&self.model) {
            // Short, structured answers: little thinking needed.
            output["effort"] = json!("low");
        }
        let body = json!({
            "model": self.model,
            "max_tokens": prompt.max_tokens,
            "system": prompt.system,
            "messages": [{ "role": "user", "content": prompt.user }],
            "output_config": output,
        });
        let text = self
            .send(
                self.request(Method::POST, "v1/messages")
                    .timeout(REMOTE_ANSWER)
                    .json(&body),
            )
            .await?;
        let value: Value =
            serde_json::from_str(&text).map_err(|error| Error::Answer(error.to_string()))?;
        let tokens = Tokens {
            input: count(&value, "/usage/input_tokens"),
            output: count(&value, "/usage/output_tokens"),
        };
        match value.get("stop_reason").and_then(Value::as_str) {
            Some("refusal") => return Err(Error::Answer("refused".into())),
            Some("max_tokens") => return Err(Error::Answer("cut off".into())),
            _ => {}
        }
        // Thinking blocks come first; the answer is the text block.
        let content = value
            .get("content")
            .and_then(Value::as_array)
            .and_then(|blocks| {
                blocks
                    .iter()
                    .find(|block| block.get("type").and_then(Value::as_str) == Some("text"))
            })
            .and_then(|block| block.get("text"))
            .and_then(Value::as_str)
            .ok_or_else(|| Error::Answer("no text".into()))?;
        Ok((content.to_owned(), tokens))
    }

    /// The words sung or spoken in `audio` (OpenAI-compatible `/audio/transcriptions`).
    pub async fn transcribe(
        &self,
        model: &str,
        audio: Vec<u8>,
        file_name: &str,
        mime: &str,
    ) -> Result<String> {
        if !self.kind.transcribes() {
            return Err(Error::Unsupported);
        }
        let part = reqwest::multipart::Part::bytes(audio)
            .file_name(file_name.to_owned())
            .mime_str(mime)
            .map_err(|error| Error::Answer(error.to_string()))?;
        let form = reqwest::multipart::Form::new()
            .part("file", part)
            .text("model", model.to_owned())
            .text("response_format", "json");
        let text = self
            .send(
                self.request(Method::POST, "audio/transcriptions")
                    .timeout(TRANSCRIPTION)
                    .multipart(form),
            )
            .await?;
        let value: Value =
            serde_json::from_str(&text).map_err(|error| Error::Answer(error.to_string()))?;
        let words = value
            .get("text")
            .and_then(Value::as_str)
            .map(str::trim)
            .ok_or_else(|| Error::Answer("no text".into()))?;
        Ok(words.to_owned())
    }
}

/// A price per token, as OpenRouter writes it (`"0.00000015"`), per million.
/// A router's `-1` and anything unreadable are no price at all.
fn per_million(value: Option<&Value>) -> Option<f64> {
    let per_token = match value? {
        Value::String(text) => text.trim().parse::<f64>().ok()?,
        Value::Number(number) => number.as_f64()?,
        _ => return None,
    };
    (per_token.is_finite() && per_token >= 0.0).then_some(per_token * 1_000_000.0)
}

fn count(value: &Value, pointer: &str) -> u64 {
    value.pointer(pointer).and_then(Value::as_u64).unwrap_or(0)
}

/// The system prompt with the shape written out, for providers that only
/// promise JSON and not this JSON.
/// Servers that refuse `json_schema` outright: they get `json_object` from the start.
fn knows_no_schema(base: &Url) -> bool {
    base.host_str()
        .is_some_and(|host| host.eq_ignore_ascii_case("api.deepseek.com"))
}

fn system_with_shape(prompt: &Prompt) -> String {
    format!(
        "{}\n\nAnswer with one JSON object and nothing else, matching this JSON Schema:\n{}",
        prompt.system, prompt.schema
    )
}

/// Whether an Anthropic model takes `output_config.effort` (the 4.5 Haiku
/// and Sonnet and anything older refuse it).
fn takes_effort(model: &str) -> bool {
    const TAKES: &[&str] = &[
        "claude-haiku-5",
        "claude-sonnet-5",
        "claude-opus-5",
        "claude-fable-",
        "claude-mythos-",
        "claude-opus-4-5",
        "claude-opus-4-6",
        "claude-opus-4-7",
        "claude-opus-4-8",
        "claude-sonnet-4-6",
    ];
    TAKES.iter().any(|prefix| model.starts_with(prefix))
}

/// The model's text as JSON of the asked shape. Local models like to wrap
/// JSON in a code fence; anything that still is not the shape is a bad answer.
pub fn parse_answer(text: &str, schema: &Value) -> Result<Value> {
    let trimmed = text.trim();
    let unfenced = trimmed
        .strip_prefix("```json")
        .or_else(|| trimmed.strip_prefix("```"))
        .and_then(|inner| inner.strip_suffix("```"))
        .unwrap_or(trimmed)
        .trim();
    let value: Value =
        serde_json::from_str(unfenced).map_err(|error| Error::Answer(error.to_string()))?;
    validate(schema, &value).map_err(Error::Answer)?;
    Ok(value)
}

#[cfg(test)]
mod tests {
    use super::*;
    use wiremock::matchers::{body_partial_json, header, header_exists, method, path};
    use wiremock::{Mock, MockServer, Request, ResponseTemplate};

    fn prompt() -> Prompt {
        Prompt {
            name: "mood",
            system: "Say the mood.".into(),
            user: "что-то грустное".into(),
            schema: json!({
                "type": "object",
                "properties": { "dark": { "type": "number" } },
                "required": ["dark"],
                "additionalProperties": false
            }),
            max_tokens: 512,
        }
    }

    #[tokio::test]
    async fn asks_ollama_with_the_schema_and_no_key() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/api/chat"))
            .and(body_partial_json(json!({
                "model": "llama3.2",
                "stream": false,
                "format": { "type": "object" }
            })))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "message": { "role": "assistant", "content": "```json\n{\"dark\": 0.7}\n```" },
                "done_reason": "stop",
                "prompt_eval_count": 40,
                "eval_count": 9
            })))
            .expect(1)
            .mount(&server)
            .await;
        let client = Client::new(Kind::Ollama, &server.uri(), None, "llama3.2").unwrap();
        let (text, tokens) = client.ask(&prompt()).await.unwrap();
        assert_eq!(
            tokens,
            Tokens {
                input: 40,
                output: 9
            }
        );
        assert_eq!(
            parse_answer(&text, &prompt().schema).unwrap(),
            json!({ "dark": 0.7 })
        );
        let sent: &Request = &server.received_requests().await.unwrap()[0];
        assert!(sent.headers.get("authorization").is_none());
    }

    #[tokio::test]
    async fn lists_what_ollama_has_installed() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/tags"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "models": [{ "name": "qwen2.5:7b" }, { "name": "llama3.2:latest" }]
            })))
            .mount(&server)
            .await;
        let client = Client::new(Kind::Ollama, &server.uri(), None, "llama3.2").unwrap();
        let ids: Vec<String> = client
            .models()
            .await
            .unwrap()
            .into_iter()
            .map(|model| model.id)
            .collect();
        assert_eq!(
            ids,
            vec!["llama3.2:latest".to_owned(), "qwen2.5:7b".to_owned()]
        );
    }

    #[tokio::test]
    async fn reads_openrouters_prices_per_million() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/models"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "data": [
                    { "id": "qwen/qwen3-8b", "pricing": { "prompt": "0.00000005", "completion": "0.0000002" } },
                    { "id": "openrouter/auto", "pricing": { "prompt": "-1", "completion": "-1" } },
                    { "id": "plain" }
                ]
            })))
            .mount(&server)
            .await;
        let client = Client::new(Kind::OpenAi, &server.uri(), None, "m").unwrap();
        let models = client.models().await.unwrap();
        let qwen = models
            .iter()
            .find(|model| model.id == "qwen/qwen3-8b")
            .unwrap();
        assert!((qwen.input_per_million.unwrap() - 0.05).abs() < 1e-9);
        assert!((qwen.output_per_million.unwrap() - 0.2).abs() < 1e-9);
        let auto = models
            .iter()
            .find(|model| model.id == "openrouter/auto")
            .unwrap();
        assert_eq!(auto.input_per_million, None);
        let plain = models.iter().find(|model| model.id == "plain").unwrap();
        assert_eq!(plain.output_per_million, None);
    }

    #[tokio::test]
    async fn pulls_a_model_into_ollama_step_by_step() {
        let server = MockServer::start().await;
        let lines = [
            json!({ "status": "pulling manifest" }),
            json!({ "status": "downloading", "total": 100, "completed": 40 }),
            json!({ "status": "downloading", "total": 100, "completed": 100 }),
            json!({ "status": "success" }),
        ]
        .iter()
        .map(Value::to_string)
        .collect::<Vec<_>>()
        .join("\n");
        Mock::given(method("POST"))
            .and(path("/api/pull"))
            .and(body_partial_json(
                json!({ "model": "qwen3:4b", "stream": true }),
            ))
            .respond_with(ResponseTemplate::new(200).set_body_string(lines))
            .expect(1)
            .mount(&server)
            .await;
        let client = Client::new(Kind::Ollama, &server.uri(), None, "qwen3:4b").unwrap();
        let mut steps = Vec::new();
        client
            .pull("qwen3:4b", |step| steps.push(step))
            .await
            .unwrap();
        assert_eq!(steps.len(), 4);
        assert_eq!(steps[1].completed, Some(40));
        assert_eq!(steps[3].status, "success");
    }

    #[tokio::test]
    async fn a_pull_ollama_refuses_says_why() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/api/pull"))
            .respond_with(
                ResponseTemplate::new(200)
                    .set_body_string("{\"status\":\"pulling manifest\"}\n{\"error\":\"pull model manifest: file does not exist\"}\n"),
            )
            .mount(&server)
            .await;
        let client = Client::new(Kind::Ollama, &server.uri(), None, "nope").unwrap();
        match client.pull("nope", |_| {}).await {
            Err(Error::Status(_, detail)) => assert!(detail.contains("does not exist"), "{detail}"),
            other => panic!("expected the refusal, got {other:?}"),
        }
    }

    #[tokio::test]
    async fn sends_the_services_own_headers() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/models"))
            .and(header("openai-project", "b1gfolder"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "data": [] })))
            .expect(1)
            .mount(&server)
            .await;
        let client = Client::new(Kind::OpenAi, &server.uri(), None, "m")
            .unwrap()
            .with_headers(vec![("OpenAI-Project", "b1gfolder".into())]);
        assert!(client.models().await.unwrap().is_empty());
    }

    #[tokio::test]
    async fn asks_an_openai_compatible_server_with_a_strict_schema() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/v1/chat/completions"))
            .and(header("authorization", "Bearer sk-test"))
            .and(body_partial_json(json!({
                "model": "gpt-4o-mini",
                "response_format": { "type": "json_schema", "json_schema": { "name": "mood", "strict": true } }
            })))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "choices": [{ "finish_reason": "stop", "message": { "content": "{\"dark\":0.4}" } }],
                "usage": { "prompt_tokens": 120, "completion_tokens": 8 }
            })))
            .expect(1)
            .mount(&server)
            .await;
        let base = format!("{}/v1", server.uri());
        let client =
            Client::new(Kind::OpenAi, &base, Some("sk-test".into()), "gpt-4o-mini").unwrap();
        let (text, tokens) = client.ask(&prompt()).await.unwrap();
        assert_eq!(text, "{\"dark\":0.4}");
        assert_eq!(tokens.input, 120);
    }

    #[tokio::test]
    async fn a_server_without_json_schema_gets_a_second_try() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/chat/completions"))
            .and(body_partial_json(
                json!({ "response_format": { "type": "json_schema" } }),
            ))
            .respond_with(ResponseTemplate::new(400).set_body_json(json!({
                "error": { "message": "response_format json_schema is not supported" }
            })))
            .mount(&server)
            .await;
        Mock::given(method("POST"))
            .and(path("/chat/completions"))
            .and(body_partial_json(
                json!({ "response_format": { "type": "json_object" } }),
            ))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "choices": [{ "finish_reason": "stop", "message": { "content": "{\"dark\":1}" } }]
            })))
            .expect(1)
            .mount(&server)
            .await;
        let client = Client::new(Kind::OpenAi, &server.uri(), None, "local").unwrap();
        let (text, _) = client.ask(&prompt()).await.unwrap();
        assert_eq!(text, "{\"dark\":1}");
    }

    #[tokio::test]
    async fn a_server_that_fails_both_formats_is_asked_with_none() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/chat/completions"))
            .and(body_partial_json(json!({ "response_format": {} })))
            .respond_with(ResponseTemplate::new(500).set_body_json(json!({
                "error": { "message": "unknown response_format" }
            })))
            .expect(2)
            .mount(&server)
            .await;
        Mock::given(method("POST"))
            .and(path("/chat/completions"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "choices": [{ "finish_reason": "stop", "message": { "content": "{\"dark\":1}" } }]
            })))
            .mount(&server)
            .await;
        let client = Client::new(Kind::OpenAi, &server.uri(), None, "local").unwrap();
        let (text, _) = client.ask(&prompt()).await.unwrap();
        assert_eq!(text, "{\"dark\":1}");
    }

    #[tokio::test]
    async fn asks_anthropic_for_json_output() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/v1/messages"))
            .and(header("x-api-key", "sk-ant-test"))
            .and(header("anthropic-version", "2026-10-21"))
            .and(body_partial_json(json!({
                "model": "claude-haiku-5-5",
                "output_config": { "effort": "low", "format": { "type": "json_schema" } }
            })))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "content": [
                    { "type": "thinking", "thinking": "" },
                    { "type": "text", "text": "{\"dark\":0.9}" }
                ],
                "stop_reason": "end_turn",
                "usage": { "input_tokens": 300, "output_tokens": 30 }
            })))
            .expect(1)
            .mount(&server)
            .await;
        let client = Client::new(
            Kind::Anthropic,
            &server.uri(),
            Some("sk-ant-test".into()),
            "claude-haiku-5-5",
        )
        .unwrap();
        let (text, tokens) = client.ask(&prompt()).await.unwrap();
        assert_eq!(text, "{\"dark\":0.9}");
        assert_eq!(
            tokens,
            Tokens {
                input: 300,
                output: 30
            }
        );
    }

    #[tokio::test]
    async fn an_anthropic_refusal_is_a_bad_answer() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/v1/messages"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "content": [], "stop_reason": "refusal",
                "usage": { "input_tokens": 10, "output_tokens": 0 }
            })))
            .mount(&server)
            .await;
        let client = Client::new(
            Kind::Anthropic,
            &server.uri(),
            Some("k".into()),
            "claude-haiku-4-5",
        )
        .unwrap();
        assert!(matches!(client.ask(&prompt()).await, Err(Error::Answer(_))));
    }

    #[tokio::test]
    async fn a_refused_key_says_so_without_the_key() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/v1/models"))
            .and(header_exists("x-api-key"))
            .respond_with(ResponseTemplate::new(401).set_body_json(json!({
                "type": "error", "error": { "type": "authentication_error", "message": "invalid x-api-key" }
            })))
            .mount(&server)
            .await;
        Mock::given(method("POST"))
            .and(path("/v1/messages"))
            .respond_with(ResponseTemplate::new(500).set_body_json(json!({
                "error": { "message": "something broke for key sk-ant-secret" }
            })))
            .mount(&server)
            .await;
        let client = Client::new(
            Kind::Anthropic,
            &server.uri(),
            Some("sk-ant-secret".into()),
            "claude-haiku-5-5",
        )
        .unwrap();
        assert!(matches!(client.models().await, Err(Error::Key)));
        match client.ask(&prompt()).await {
            Err(Error::Status(500, detail)) => {
                assert!(!detail.contains("sk-ant-secret"), "{detail}");
                assert!(detail.contains("•••"));
            }
            other => panic!("expected a 500, got {other:?}"),
        }
        assert!(!format!("{client:?}").contains("sk-ant-secret"));
    }

    #[tokio::test]
    async fn transcribes_through_audio_transcriptions() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/audio/transcriptions"))
            .and(header("authorization", "Bearer sk-test"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(json!({ "text": " Под дождём \n" })),
            )
            .expect(1)
            .mount(&server)
            .await;
        let client = Client::new(Kind::OpenAi, &server.uri(), Some("sk-test".into()), "x").unwrap();
        let text = client
            .transcribe("whisper-1", vec![0, 1, 2], "track.mp3", "audio/mpeg")
            .await
            .unwrap();
        assert_eq!(text, "Под дождём");
        let sent = &server.received_requests().await.unwrap()[0];
        let body = String::from_utf8_lossy(&sent.body);
        assert!(body.contains("name=\"model\"") && body.contains("whisper-1"));
        assert!(body.contains("filename=\"track.mp3\""));
    }

    #[tokio::test]
    async fn anthropic_and_ollama_do_not_transcribe() {
        for kind in [Kind::Anthropic, Kind::Ollama] {
            let client = Client::new(kind, "http://localhost:9", None, "m").unwrap();
            assert!(matches!(
                client
                    .transcribe("whisper-1", vec![], "a.mp3", "audio/mpeg")
                    .await,
                Err(Error::Unsupported)
            ));
        }
    }

    #[test]
    fn a_key_never_goes_over_plain_http_to_another_machine() {
        assert!(matches!(
            Client::new(Kind::OpenAi, "http://example.com/v1", Some("k".into()), "m"),
            Err(Error::Insecure(_))
        ));
        assert!(
            Client::new(
                Kind::OpenAi,
                "http://127.0.0.1:1234/v1",
                Some("k".into()),
                "m"
            )
            .is_ok()
        );
        assert!(Client::new(Kind::OpenAi, "http://example.com/v1", None, "m").is_ok());
        assert!(matches!(
            Client::new(Kind::OpenAi, "ftp://example.com", None, "m"),
            Err(Error::Address(_))
        ));
        assert!(stays_here("http://localhost:11434"));
        assert!(!stays_here("https://api.anthropic.com"));
    }

    #[test]
    fn a_bad_answer_is_refused() {
        let schema = prompt().schema;
        assert!(parse_answer("not json", &schema).is_err());
        assert!(parse_answer("{\"dark\":\"very\"}", &schema).is_err());
        assert!(parse_answer("{\"dark\":0.2,\"why\":\"rain\"}", &schema).is_err());
        assert!(parse_answer(" {\"dark\":0.2} ", &schema).is_ok());
    }

    #[test]
    fn only_newer_claude_models_get_effort() {
        assert!(takes_effort("claude-haiku-5-5"));
        assert!(takes_effort("claude-opus-4-6"));
        assert!(!takes_effort("claude-haiku-4-5"));
        assert!(!takes_effort("claude-sonnet-4-5"));
    }
}
