//! Keys that work while another app is in front: play or pause, the next and
//! the previous track, and the mini player. The system hears them, and each
//! press reaches the main window (where the music plays) as a `global-key`
//! event naming what to do: `play`, `next`, `previous` or `mini`. Twins:
//! `src/features/mini/link.ts` and the «Везде» group of the key help.
//!
//! The keys are fixed (Control + Option/Alt with space, ←, → and M), so they
//! stay out of the way of the window's own keys. A combination another app
//! already holds is skipped with a line in the log, never a failed start. On
//! Linux they need X11: under Wayland the system gives them to no app. They
//! can be turned off in the settings, and then the system gets them back.

/// The event the main window hears.
#[cfg_attr(mobile, allow(dead_code))]
pub const EVENT: &str = "global-key";

#[cfg(desktop)]
use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut, ShortcutState};

/// Each key and what it is called in the event.
#[cfg(desktop)]
fn keys() -> [(Shortcut, &'static str); 4] {
    let both = Some(Modifiers::CONTROL | Modifiers::ALT);
    [
        (Shortcut::new(both, Code::Space), "play"),
        (Shortcut::new(both, Code::ArrowRight), "next"),
        (Shortcut::new(both, Code::ArrowLeft), "previous"),
        (Shortcut::new(both, Code::KeyM), "mini"),
    ]
}

/// The plugin, with what a press does: tells the main window.
#[cfg(desktop)]
pub fn plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    use tauri::Emitter;
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, shortcut, event| {
            if event.state() != ShortcutState::Pressed {
                return;
            }
            if let Some((_, name)) = keys().into_iter().find(|(key, _)| key == shortcut) {
                let _ = app.emit_to("main", EVENT, name);
            }
        })
        .build()
}

/// Asks the system for the keys, one by one. Off the main thread: on macOS
/// the plugin hands each one to the main thread and waits for it.
#[cfg(desktop)]
pub fn register<R: tauri::Runtime>(app: &tauri::AppHandle<R>) {
    set(app, true);
}

/// Takes the keys (`on`) or gives them back to the system, so another app can
/// have them («Клавиши везде» in the settings; the window says the kept choice
/// at each start). One change at a time, in the order asked, so a start that
/// asks for the keys and a window that gives them back right after cannot
/// cross.
#[cfg(desktop)]
pub fn set<R: tauri::Runtime>(app: &tauri::AppHandle<R>, on: bool) {
    use std::sync::Mutex;
    use tauri_plugin_global_shortcut::GlobalShortcutExt;
    static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());
    let app = app.clone();
    std::thread::spawn(move || {
        let _turn = ONE_AT_A_TIME
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        let shortcuts = app.global_shortcut();
        for (key, name) in keys() {
            let held = shortcuts.is_registered(key);
            if on && !held {
                if let Err(error) = shortcuts.register(key) {
                    eprintln!("cloudify: the global key for «{name}» is taken: {error}");
                }
            } else if !on && held {
                let _ = shortcuts.unregister(key);
            }
        }
    });
}

#[cfg(all(test, desktop))]
mod tests {
    use super::*;

    #[test]
    fn every_key_is_different() {
        let keys = keys();
        for (i, (a, _)) in keys.iter().enumerate() {
            for (b, _) in &keys[i + 1..] {
                assert_ne!(a, b);
            }
        }
    }

    #[test]
    fn every_key_holds_control_and_alt() {
        for (key, _) in keys() {
            assert!(key.mods.contains(Modifiers::CONTROL | Modifiers::ALT));
        }
    }
}
