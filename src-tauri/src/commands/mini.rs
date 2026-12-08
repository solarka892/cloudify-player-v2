//! The mini player's window: open it, close it, go back to the big one; and
//! the keys that work from anywhere, on or off. Twins: `src/api/mini.ts`. A
//! phone has neither: there these refuse or do nothing.

use tauri::AppHandle;

use crate::error::CommandResult;
use crate::mini::Place;

/// Opens the mini player where it stood last time (`place`, kept by the
/// window) and puts the big window away.
#[tauri::command]
pub fn mini_open(app: AppHandle, place: Option<Place>) -> CommandResult<()> {
    #[cfg(desktop)]
    {
        crate::mini::open(&app, place)
    }
    #[cfg(mobile)]
    {
        let _ = (app, place);
        Err(crate::error::CommandError::App(
            "a phone has no mini player".into(),
        ))
    }
}

/// Opens the mini player, or closes it when it is open; `true` when it is now open.
#[tauri::command]
pub fn mini_toggle(app: AppHandle, place: Option<Place>) -> CommandResult<bool> {
    #[cfg(desktop)]
    {
        if crate::mini::is_open(&app) {
            crate::mini::back(&app);
            Ok(false)
        } else {
            crate::mini::open(&app, place).map(|()| true)
        }
    }
    #[cfg(mobile)]
    {
        let _ = (app, place);
        Err(crate::error::CommandError::App(
            "a phone has no mini player".into(),
        ))
    }
}

/// Closes the mini player; the big window stays as it is.
#[tauri::command]
pub fn mini_close(app: AppHandle) {
    #[cfg(desktop)]
    crate::mini::close(&app);
    #[cfg(mobile)]
    let _ = app;
}

/// Brings the big window back and closes the mini player.
#[tauri::command]
pub fn mini_back(app: AppHandle) {
    #[cfg(desktop)]
    crate::mini::back(&app);
    #[cfg(mobile)]
    let _ = app;
}

/// Takes the keys that work from anywhere, or gives them back to the system
/// («Клавиши везде» in the settings).
#[tauri::command]
pub fn global_keys(app: AppHandle, on: bool) {
    #[cfg(desktop)]
    crate::global_keys::set(&app, on);
    #[cfg(mobile)]
    let _ = (app, on);
}
