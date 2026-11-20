//! Who was signed in last, kept in the app's data folder (`me.json`): the
//! public profile and the plan, never the token. With it the app opens
//! without a network — the library of saved tracks plays, and the window
//! says the network is missing instead of asking to sign in.

use std::fs;
use std::path::PathBuf;

use soundcloud::Me;
use tauri::{AppHandle, Manager};

pub const FILE: &str = "me.json";

fn path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|folder| folder.join(FILE))
}

/// Keeps who is signed in; a failure only costs the offline start.
pub fn remember(app: &AppHandle, me: &Me) {
    let Some(path) = path(app) else {
        return;
    };
    let written = serde_json::to_vec(me)
        .map_err(std::io::Error::other)
        .and_then(|bytes| {
            if let Some(folder) = path.parent() {
                fs::create_dir_all(folder)?;
            }
            let fresh = path.with_extension("json.new");
            fs::write(&fresh, bytes)?;
            fs::rename(fresh, &path)
        });
    if let Err(error) = written {
        eprintln!("cloudify: could not remember who is signed in: {error}");
    }
}

/// Who was signed in last, if anyone was.
pub fn recall(app: &AppHandle) -> Option<Me> {
    let bytes = fs::read(path(app)?).ok()?;
    serde_json::from_slice(&bytes).ok()
}

pub fn forget(app: &AppHandle) {
    if let Some(path) = path(app) {
        let _ = fs::remove_file(path);
    }
}
