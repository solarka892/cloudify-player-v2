//! The weather now, only when the person turned it on. Asked of Open-Meteo
//! (open-meteo.com: free, no key) for the city they named — a tenth of a
//! degree, never a precise place — at most every half hour; without a
//! network the selection simply goes on without it.

use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};

use crate::downloads::now_ms;
use crate::error::{CommandError, CommandResult};

const BASE: &str = "https://api.open-meteo.com/v1/forecast";
const USER_AGENT: &str = "Cloudify (desktop music player)";
/// An answer is good for this long.
const FRESH_MS: i64 = 30 * 60_000;

/// The weather as the selection reads it. Mirrored by `Weather` in `src/api/weather.ts`.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Weather {
    /// `clear`, `clouds`, `rain`, `snow`, `fog` or `storm`.
    pub kind: &'static str,
    /// °C.
    pub temp: f64,
}

#[derive(Deserialize)]
struct Answer {
    current: Option<Current>,
}

#[derive(Deserialize)]
struct Current {
    weather_code: Option<u32>,
    temperature_2m: Option<f64>,
}

pub struct WeatherState {
    http: Option<reqwest::Client>,
    last: Mutex<Option<(i64, i64, i64, Weather)>>,
}

impl WeatherState {
    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(Duration::from_secs(15))
            .build()
            .ok();
        Self {
            http,
            last: Mutex::new(None),
        }
    }

    pub async fn now(&self, lat: f64, lon: f64) -> CommandResult<Weather> {
        // A tenth of a degree: enough for the weather, too little to find a house.
        let (lat10, lon10) = ((lat * 10.0).round() as i64, (lon * 10.0).round() as i64);
        if let Ok(last) = self.last.lock()
            && let Some((a, b, at, weather)) = last.as_ref()
            && *a == lat10
            && *b == lon10
            && now_ms() - at < FRESH_MS
        {
            return Ok(weather.clone());
        }
        let http = self
            .http
            .as_ref()
            .ok_or_else(|| CommandError::App("no connection for the weather".into()))?;
        let url = format!(
            "{BASE}?latitude={:.1}&longitude={:.1}&current=weather_code,temperature_2m",
            lat10 as f64 / 10.0,
            lon10 as f64 / 10.0
        );
        let answer: Answer = http
            .get(url)
            .send()
            .await
            .and_then(reqwest::Response::error_for_status)
            .map_err(|error| CommandError::App(format!("the weather: {}", error.without_url())))?
            .json()
            .await
            .map_err(|error| CommandError::App(format!("the weather: {}", error.without_url())))?;
        let current = answer
            .current
            .ok_or_else(|| CommandError::App("the weather came without «current»".into()))?;
        let weather = Weather {
            kind: kind_of(current.weather_code.unwrap_or(0)),
            temp: current.temperature_2m.unwrap_or_default(),
        };
        if let Ok(mut last) = self.last.lock() {
            *last = Some((lat10, lon10, now_ms(), weather.clone()));
        }
        Ok(weather)
    }
}

/// WMO weather codes, as Open-Meteo sends them, in six words.
fn kind_of(code: u32) -> &'static str {
    match code {
        0 | 1 => "clear",
        2 | 3 => "clouds",
        45 | 48 => "fog",
        51..=67 | 80..=82 => "rain",
        71..=77 | 85 | 86 => "snow",
        95..=99 => "storm",
        _ => "clouds",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_weather_codes_in_six_words() {
        assert_eq!(kind_of(0), "clear");
        assert_eq!(kind_of(3), "clouds");
        assert_eq!(kind_of(61), "rain");
        assert_eq!(kind_of(81), "rain");
        assert_eq!(kind_of(73), "snow");
        assert_eq!(kind_of(48), "fog");
        assert_eq!(kind_of(96), "storm");
    }
}
