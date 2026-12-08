//! The stash's file (`stash.sqlite3` in the app's data folder), open for
//! the whole run and shared by the downloads and the sound measurements.

use std::path::Path;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use stash::Stash;

pub const FILE: &str = "stash.sqlite3";

#[derive(Clone)]
pub struct SharedStash(Arc<Mutex<Stash>>);

impl SharedStash {
    /// Opens the file, or says why it would not open.
    pub fn open(data: &Path) -> Result<Self, String> {
        Stash::open(&data.join(FILE))
            .map(|stash| Self(Arc::new(Mutex::new(stash))))
            .map_err(|error| {
                eprintln!("cloudify: the stash did not open: {error}");
                error.to_string()
            })
    }

    /// The stash; a job that panicked left the connection as it was, so carry on with it.
    pub fn lock(&self) -> MutexGuard<'_, Stash> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}
