//! The weather now, when the person turned it on. Twin: `src/api/weather.ts`.

use tauri::State;

use crate::error::CommandResult;
use crate::weather::{Weather, WeatherState};

/// The weather at the city the person named (to a tenth of a degree).
#[tauri::command]
pub async fn weather_now(
    lat: f64,
    lon: f64,
    weather: State<'_, WeatherState>,
) -> CommandResult<Weather> {
    weather.now(lat, lon).await
}
