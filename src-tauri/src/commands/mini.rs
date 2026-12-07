//! The mini player's window: open it, close it, go back to the big one. Twins:
//! `src/api/mini.ts`. A phone has no such window: there these refuse.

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
