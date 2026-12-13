//! How WebView2 puts its picture on the screen (Windows only; elsewhere this is not read).
//!
//! On the owner's laptop (RTX 4060 beside an Intel GPU) the page counted 75 frames a
//! second, yet the screen showed a new one only after a press: the step that hands the
//! finished frame to Windows was stuck. Which way of handing it over works differs from
//! machine to machine, so the person picks it in Settings → «Внешний вид» → «Вывод
//! картинки», and the app starts again with it. Kept in a small file in the app's config
//! folder, read once at start: every window must start WebView2 with the same arguments,
//! or WebView2 refuses the later ones.

use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

const FILE: &str = "window-output.txt";

/// wry's own defaults (giving any arguments replaces them), plus a window that is never
/// put to sleep for being thought covered (two graphics cards, several screens).
const BASE: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding";

/// Mirrored by `WindowOutput` in `src/api/app.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Mode {
    /// As WebView2 does it by itself.
    #[default]
    Usual,
    /// Without DirectComposition: frames go to the window the older way.
    Plain,
    /// The processor draws everything, the graphics card is left out.
    Processor,
}

impl Mode {
    fn word(self) -> &'static str {
        match self {
            Mode::Usual => "usual",
            Mode::Plain => "plain",
            Mode::Processor => "processor",
        }
    }

    fn from_word(word: &str) -> Mode {
        match word.trim() {
            "plain" => Mode::Plain,
            "processor" => Mode::Processor,
            _ => Mode::Usual,
        }
    }

    fn args(self) -> String {
        match self {
            Mode::Usual => BASE.to_owned(),
            Mode::Plain => format!("{BASE} --disable-direct-composition"),
            Mode::Processor => format!("{BASE} --disable-gpu --disable-gpu-compositing"),
        }
    }
}

static STARTED: OnceLock<(Mode, String)> = OnceLock::new();

fn file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join(FILE))
}

fn read(path: &Path) -> Mode {
    std::fs::read_to_string(path)
        .map(|text| Mode::from_word(&text))
        .unwrap_or_default()
}

/// Reads the chosen mode once, at start, before any window opens.
pub fn load(app: &AppHandle) {
    let mode = file(app).map(|path| read(&path)).unwrap_or_default();
    let _ = STARTED.set((mode, mode.args()));
}

/// The arguments every window starts WebView2 with.
pub fn args() -> &'static str {
    &STARTED.get_or_init(|| (Mode::Usual, Mode::Usual.args())).1
}

/// The mode this run started with.
pub fn current() -> Mode {
    STARTED.get().map(|(mode, _)| *mode).unwrap_or_default()
}

/// Keeps the choice for the next start.
pub fn save(app: &AppHandle, mode: Mode) -> Result<(), String> {
    let path = file(app).ok_or("no folder for the app's settings")?;
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    }
    std::fs::write(&path, mode.word()).map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_word_comes_back_as_its_mode_and_anything_else_is_usual() {
        for mode in [Mode::Usual, Mode::Plain, Mode::Processor] {
            assert_eq!(Mode::from_word(mode.word()), mode);
        }
        assert_eq!(Mode::from_word("plain\n"), Mode::Plain);
        assert_eq!(Mode::from_word("gpu-please"), Mode::Usual);
    }

    #[test]
    fn every_mode_keeps_wrys_defaults_and_the_window_awake() {
        for mode in [Mode::Usual, Mode::Plain, Mode::Processor] {
            let args = mode.args();
            assert!(args.starts_with(BASE), "{args}");
        }
    }
}
