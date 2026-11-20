//! The Dock's icon: «Ночь» (the bundle's own) or «День», picked in the account
//! menu. macOS only, and only the Dock while the app runs: the Finder and
//! Launchpad keep the bundle's icon, because changing the bundle itself would
//! break its signature. The pictures are drawn by scripts/icon.

use serde::Deserialize;

use crate::error::CommandResult;

/// Mirrored by `DockIcon` in `src/api/app.ts`.
#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DockIcon {
    Night,
    Day,
}

#[cfg(target_os = "macos")]
pub fn set(app: &tauri::AppHandle, icon: DockIcon) -> CommandResult<()> {
    use objc2::AllocAnyThread;
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSApplication, NSImage};
    use objc2_foundation::NSData;

    use crate::error::CommandError;

    let bytes: &'static [u8] = match icon {
        DockIcon::Night => include_bytes!("../icons/dock/night.png"),
        DockIcon::Day => include_bytes!("../icons/dock/day.png"),
    };
    app.run_on_main_thread(move || {
        let Some(main) = MainThreadMarker::new() else {
            return;
        };
        let data = NSData::with_bytes(bytes);
        let Some(image) = NSImage::initWithData(NSImage::alloc(), &data) else {
            return;
        };
        // SAFETY: called on the main thread with a valid image; AppKit keeps its own reference.
        unsafe { NSApplication::sharedApplication(main).setApplicationIconImage(Some(&image)) };
    })
    .map_err(|error| CommandError::App(format!("the Dock icon did not change: {error}")))
}

/// Elsewhere there is no Dock: nothing to do.
#[cfg(not(target_os = "macos"))]
pub fn set(_app: &tauri::AppHandle, _icon: DockIcon) -> CommandResult<()> {
    Ok(())
}
