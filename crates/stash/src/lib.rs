//! What Cloudify keeps on this computer besides the listening diary, in one
//! SQLite file (`stash.sqlite3` in the app's data folder):
//!
//! - **downloads**: every saved track, its file and the track as the app
//!   last showed it, so the library of saved music reads without a network;
//! - **jobs**: downloads waiting, paused or cut off by a quit, with where
//!   each one stopped;
//! - **sounds**: what a track sounds like (loudness, tempo, energy…), worked
//!   out once from its audio;
//! - **locals**: the person's own files, the track each is shown as, and how
//!   each is played (its trim, fades and gain).
//!
//! Beside it, in a file of its own (`prints.sqlite3`), [`Prints`]: a
//! neural network's print of how each track sounds (see `prints.rs` for why
//! it is not a table here).
//!
//! Nothing here touches the network or knows about SoundCloud: tracks are
//! kept as the JSON the app hands in.

#![forbid(unsafe_code)]

mod error;
mod prints;
mod rows;
mod store;

pub use error::{Error, Result};
pub use prints::{Prints, StoredPrint};
pub use store::{Download, Job, Stash, StoredSound};
