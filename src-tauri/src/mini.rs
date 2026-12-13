//! The mini player: a small window without a frame that floats above every
//! other one. It is a second view of the same page (`index.html`), which draws
//! a tiny player instead of the app when its window is called `mini`. The
//! music never moves: it plays in the main window, which tells the mini one
//! what plays through events and hears its presses back. The mini window has
//! no SoundCloud of its own and only the permissions `capabilities/mini.json`
//! gives it: events and dragging itself around.
//!
//! Opening it puts the big window away (minimized, so the Dock or the taskbar
//! brings it back); «back to the big window» brings that back and closes the
//! mini one. Where it stood and how wide it was is kept by the main window
//! (`mini-place` events) and handed back on the next open.

// A phone has no mini window: there only the plain sums below are built.
#![cfg_attr(mobile, allow(dead_code))]

use serde::{Deserialize, Serialize};

pub const LABEL: &str = "mini";
/// Told to the main window as the mini one moves or is resized.
pub const PLACE_EVENT: &str = "mini-place";
/// Told to the main window when the mini one is gone.
pub const CLOSED_EVENT: &str = "mini-closed";

/// Its size, in points: only the width gives.
pub const HEIGHT: f64 = 96.0;
pub const WIDTH: f64 = 340.0;
pub const MIN_WIDTH: f64 = 300.0;
pub const MAX_WIDTH: f64 = 480.0;
/// How far from the screen's edges it first appears.
const MARGIN: f64 = 24.0;

/// Where the window stands, in points from the top-left of the screens.
/// Mirrored by `MiniPlace` in `src/api/mini.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Place {
    pub x: f64,
    pub y: f64,
    pub width: f64,
}

/// A screen's usable part, in points.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Screen {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// Where to open: the kept place while enough of it is on some screen (a
/// screen unplugged since must not leave it out of reach), else the top
/// right corner of `home`.
pub fn place_on(kept: Option<Place>, screens: &[Screen], home: Option<Screen>) -> Place {
    if let Some(kept) = kept {
        let width = kept.width.clamp(MIN_WIDTH, MAX_WIDTH);
        // Its middle and its top strip, the part one drags it by, must be on a screen.
        let (cx, cy) = (kept.x + width / 2.0, kept.y + 12.0);
        if screens
            .iter()
            .any(|s| cx >= s.x && cx <= s.x + s.width && cy >= s.y && cy <= s.y + s.height - 24.0)
        {
            return Place {
                x: kept.x,
                y: kept.y,
                width,
            };
        }
    }
    match home.or_else(|| screens.first().copied()) {
        Some(s) => Place {
            x: s.x + s.width - WIDTH - MARGIN,
            y: s.y + MARGIN,
            width: WIDTH,
        },
        None => Place {
            x: MARGIN,
            y: MARGIN,
            width: WIDTH,
        },
    }
}

#[cfg(desktop)]
mod window {
    use tauri::{AppHandle, Emitter, Manager, Monitor, WebviewUrl, WebviewWindowBuilder, Window};

    use super::*;
    use crate::error::{CommandError, CommandResult};

    fn screen_of(monitor: &Monitor) -> Screen {
        let scale = monitor.scale_factor();
        let area = monitor.work_area();
        let position = area.position.to_logical::<f64>(scale);
        let size = area.size.to_logical::<f64>(scale);
        Screen {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
        }
    }

    pub fn is_open(app: &AppHandle) -> bool {
        app.get_webview_window(LABEL).is_some()
    }

    /// Opens the mini window (or brings it forward) and puts the big one away.
    pub fn open(app: &AppHandle, kept: Option<Place>) -> CommandResult<()> {
        if let Some(mini) = app.get_webview_window(LABEL) {
            let _ = mini.show();
            let _ = mini.set_focus();
            return Ok(());
        }
        let main = app.get_webview_window("main");
        let screens: Vec<Screen> = app
            .available_monitors()
            .unwrap_or_default()
            .iter()
            .map(screen_of)
            .collect();
        let home = main
            .as_ref()
            .and_then(|main| main.current_monitor().ok().flatten())
            .or_else(|| app.primary_monitor().ok().flatten())
            .map(|monitor| screen_of(&monitor));
        let place = place_on(kept, &screens, home);
        let builder = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::default())
            .additional_browser_args(crate::window_output::args())
            .title("Cloudify")
            .inner_size(place.width, HEIGHT)
            .min_inner_size(MIN_WIDTH, HEIGHT)
            .max_inner_size(MAX_WIDTH, HEIGHT)
            .position(place.x, place.y)
            .decorations(false)
            .transparent(true)
            // macOS draws a shadow that follows the rounded body; elsewhere a frameless
            // see-through window would get a square one.
            .shadow(cfg!(target_os = "macos"))
            .always_on_top(true)
            .visible_on_all_workspaces(true)
            .skip_taskbar(true)
            .minimizable(false)
            .maximizable(false)
            // A press on it while another app is in front already presses the button.
            .accept_first_mouse(true);
        builder
            .build()
            .map_err(|error| CommandError::App(format!("the mini player did not open: {error}")))?;
        if let Some(main) = main {
            let _ = main.minimize();
        }
        Ok(())
    }

    /// Closes the mini window; the big one stays as it is.
    pub fn close(app: &AppHandle) {
        if let Some(mini) = app.get_webview_window(LABEL) {
            let _ = mini.close();
        }
    }

    /// Brings the big window back to the front and closes the mini one.
    pub fn back(app: &AppHandle) {
        if let Some(main) = app.get_webview_window("main") {
            let _ = main.unminimize();
            let _ = main.show();
            let _ = main.set_focus();
        }
        close(app);
    }

    /// Tells the main window where the mini one now stands, for the next time.
    pub fn moved(window: &Window) {
        let Ok(scale) = window.scale_factor() else {
            return;
        };
        let (Ok(position), Ok(size)) = (window.outer_position(), window.inner_size()) else {
            return;
        };
        let position = position.to_logical::<f64>(scale);
        let place = Place {
            x: position.x,
            y: position.y,
            width: size.to_logical::<f64>(scale).width,
        };
        let _ = window.emit_to("main", PLACE_EVENT, place);
    }

    pub fn closed(window: &Window) {
        let _ = window.emit_to("main", CLOSED_EVENT, ());
    }
}

#[cfg(desktop)]
pub use window::{back, close, closed, is_open, moved, open};

#[cfg(test)]
mod tests {
    use super::*;

    const LAPTOP: Screen = Screen {
        x: 0.0,
        y: 25.0,
        width: 1512.0,
        height: 920.0,
    };

    #[test]
    fn first_time_it_opens_at_the_top_right() {
        let place = place_on(None, &[LAPTOP], Some(LAPTOP));
        assert_eq!(place.x, 1512.0 - WIDTH - 24.0);
        assert_eq!(place.y, 25.0 + 24.0);
        assert_eq!(place.width, WIDTH);
    }

    #[test]
    fn a_kept_place_on_a_screen_is_kept() {
        let kept = Place {
            x: 100.0,
            y: 600.0,
            width: 420.0,
        };
        assert_eq!(place_on(Some(kept), &[LAPTOP], Some(LAPTOP)), kept);
    }

    #[test]
    fn a_place_on_an_unplugged_screen_comes_home() {
        let kept = Place {
            x: 2000.0,
            y: 100.0,
            width: 340.0,
        };
        let place = place_on(Some(kept), &[LAPTOP], Some(LAPTOP));
        assert_eq!(place.x, 1512.0 - WIDTH - 24.0);
    }

    #[test]
    fn a_kept_width_stays_within_its_limits() {
        let kept = Place {
            x: 10.0,
            y: 100.0,
            width: 2000.0,
        };
        assert_eq!(place_on(Some(kept), &[LAPTOP], None).width, MAX_WIDTH);
    }

    #[test]
    fn without_any_screen_it_still_opens() {
        let place = place_on(None, &[], None);
        assert_eq!((place.x, place.y), (24.0, 24.0));
    }
}
