//! Keeping Cloudify alike on several computers through a folder that a
//! cloud's own app (iCloud Drive, Google Drive, Dropbox, OneDrive, Box,
//! Yandex Disk…) already keeps in sync. Cloudify never signs in to the cloud
//! and needs no keys: it writes files, and the cloud's app carries them.
//!
//! - [`clouds`]: where each cloud's folder lies on macOS, Windows and Linux;
//! - [`folder`]: the shared folder's layout — every computer writes only its
//!   own files, content-named blobs for audio and covers;
//! - [`merge`]: last-write-wins per item with tombstones, and what this
//!   computer should change to match;
//! - [`lines`]: the diary's append-only files and the plays taken out.
//!
//! Nothing here knows about SoundCloud, the window or the app's databases.
//! What the settings, the Later list or the own files *are* is the app's
//! business; this crate only moves JSON values by key.
//!
//! Secrets never come here: the SoundCloud sign-in and the AI key live only
//! in the system's keychain, and the app hands this crate nothing from it.

#![forbid(unsafe_code)]

pub mod clouds;
pub mod folder;
pub mod lines;
pub mod merge;

pub use clouds::{CloudKind, Os, Place};
pub use folder::{Blob, Device, Folder};
pub use merge::{Change, Collection, Entry, Known, Outcome, reconcile};
