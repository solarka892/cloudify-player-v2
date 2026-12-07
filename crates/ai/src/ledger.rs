//! What the model cost this calendar month, so a paid provider stops at the
//! person's cap. Counted from the token counts each answer reports, at the
//! provider's prices: Anthropic's are known here, an OpenAI-compatible
//! service's are the person's to set, Ollama costs nothing.

use serde::{Deserialize, Serialize};

use crate::provider::Tokens;
use crate::settings::{Config, Kind};

/// This month's use. Mirrored by `AiUsage` in `src/api/ai.ts`.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Ledger {
    /// `2026-12`, by the local calendar.
    pub month: String,
    pub requests: u32,
    pub input_tokens: u64,
    pub output_tokens: u64,
    pub audio_seconds: f64,
    /// US dollars, worked out from the counts above.
    pub cost_usd: f64,
}

impl Ledger {
    /// This ledger if it is `month`'s, else an empty one for `month`.
    pub fn for_month(self, month: &str) -> Self {
        if self.month == month {
            self
        } else {
            Self {
                month: month.to_owned(),
                ..Self::default()
            }
        }
    }

    pub fn add(&mut self, tokens: Tokens, audio_seconds: f64, cost_usd: f64) {
        self.requests = self.requests.saturating_add(1);
        self.input_tokens = self.input_tokens.saturating_add(tokens.input);
        self.output_tokens = self.output_tokens.saturating_add(tokens.output);
        if audio_seconds.is_finite() && audio_seconds > 0.0 {
            self.audio_seconds += audio_seconds;
        }
        if cost_usd.is_finite() && cost_usd > 0.0 {
            self.cost_usd += cost_usd;
        }
    }

    /// Whether one more request expected to cost `next` stays within `cap`.
    /// A cap of zero lets nothing paid through.
    pub fn allows(&self, cap_usd: f64, next: f64) -> bool {
        cap_usd > 0.0 && self.cost_usd + next.max(0.0) <= cap_usd
    }
}

/// Anthropic's prices per million input and output tokens, in US dollars
/// (first-party API rates). An unknown model counts at the dearest known
/// price, so the cap never lets more through than it should.
pub fn anthropic_price(model: &str) -> (f64, f64) {
    const PRICES: &[(&str, f64, f64)] = &[
        ("claude-haiku-5-5", 0.10, 0.50),
        ("claude-haiku-4-5", 1.0, 5.0),
        ("claude-sonnet-5-5", 2.0, 10.0),
        ("claude-sonnet-5", 2.0, 10.0),
        ("claude-sonnet-4-6", 3.0, 15.0),
        ("claude-opus-5-5", 4.0, 20.0),
        ("claude-opus-5", 5.0, 25.0),
        ("claude-opus-4-8", 5.0, 25.0),
        ("claude-opus-4-7", 5.0, 25.0),
        ("claude-opus-4-6", 5.0, 25.0),
        ("claude-fable-5-2", 8.0, 40.0),
        ("claude-mythos-5-2", 8.0, 40.0),
        ("claude-fable-5-1", 10.0, 50.0),
        ("claude-mythos-5-1", 10.0, 50.0),
        ("claude-fable-5", 10.0, 50.0),
    ];
    PRICES
        .iter()
        .find(|(id, ..)| *id == model)
        .map_or((10.0, 50.0), |(_, input, output)| (*input, *output))
}

/// What a request cost, in US dollars.
pub fn cost(config: &Config, tokens: Tokens, audio_seconds: f64) -> f64 {
    let per_million = |count: u64, price: f64| count as f64 * price / 1_000_000.0;
    match config.kind {
        None | Some(Kind::Ollama) => 0.0,
        Some(Kind::Anthropic) => {
            let (input, output) = anthropic_price(&config.model);
            per_million(tokens.input, input) + per_million(tokens.output, output)
        }
        Some(Kind::OpenAi) => {
            let prices = config.prices;
            per_million(tokens.input, prices.input_per_million)
                + per_million(tokens.output, prices.output_per_million)
                + audio_seconds.max(0.0) / 60.0 * prices.audio_per_minute
        }
    }
}

/// This month by the local calendar: `2026-12`.
pub fn month_now() -> String {
    chrono::Local::now().format("%Y-%m").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::Prices;

    fn config(kind: Kind, model: &str) -> Config {
        Config {
            kind: Some(kind),
            model: model.into(),
            ..Config::default()
        }
    }

    #[test]
    fn counts_anthropic_by_its_prices() {
        let spent = cost(
            &config(Kind::Anthropic, "claude-haiku-5-5"),
            Tokens {
                input: 1_000_000,
                output: 200_000,
            },
            0.0,
        );
        assert!((spent - 0.20).abs() < 1e-9);
        // Unknown: the dearest price.
        assert_eq!(anthropic_price("claude-something-new"), (10.0, 50.0));
    }

    #[test]
    fn counts_audio_by_the_minute_and_ollama_as_free() {
        let mut openai = config(Kind::OpenAi, "gpt-4o-mini");
        openai.prices = Prices {
            input_per_million: 0.0,
            output_per_million: 0.0,
            audio_per_minute: 0.006,
        };
        assert!((cost(&openai, Tokens::default(), 180.0) - 0.018).abs() < 1e-9);
        let ollama = config(Kind::Ollama, "llama3.2");
        let free = cost(
            &ollama,
            Tokens {
                input: 10_000_000,
                output: 1,
            },
            60.0,
        );
        assert_eq!(free, 0.0);
    }

    #[test]
    fn a_new_month_starts_from_zero_and_the_cap_holds() {
        let mut ledger = Ledger::default().for_month("2026-11");
        ledger.add(
            Tokens {
                input: 10,
                output: 5,
            },
            0.0,
            0.9,
        );
        assert!(ledger.allows(1.0, 0.05));
        assert!(!ledger.allows(1.0, 0.2));
        assert!(!ledger.allows(0.0, 0.0));
        let same = ledger.clone().for_month("2026-11");
        assert_eq!(same.requests, 1);
        let next = ledger.for_month("2026-12");
        assert_eq!(next.requests, 0);
        assert_eq!(next.cost_usd, 0.0);
        assert_eq!(next.month, "2026-12");
    }
}
