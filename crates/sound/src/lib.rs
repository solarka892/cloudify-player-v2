//! Audio files, knowing nothing about where they come from.
//!
//! - [`hls`] reads an HLS media playlist: the segments of one encoding of a
//!   track, in order.
//! - [`mp4`] turns fragmented MP4 segments (what HLS AAC is made of) into one
//!   ordinary `.m4a` that every player opens, with its tags and cover.
//! - [`id3`] tags an `.mp3` the same way, and retags one already saved.
//! - [`analyze`] measures how a track sounds: its loudness, brightness,
//!   tempo and energy.
//! - [`mono`] decodes a stretch of a track to one channel of plain samples,
//!   for listening to the sound itself.
//! - [`peaks`] draws a file's outline: how loud it is along its length.
//!
//! Nothing here touches the network or the disk by itself: callers hand in
//! bytes and get bytes back, so all of it is tested without either.

pub mod analyze;
mod decode;
pub mod error;
pub mod hls;
pub mod id3;
pub mod mono;
pub mod mp4;
pub mod peaks;
pub mod read;
pub mod tags;

pub use analyze::{ANALYSER_VERSION, Meter, SoundProfile, analyse_file, analyse_path};
pub use error::{Error, Result};
pub use hls::{MediaPlaylist, Segment, parse_media_playlist};
pub use mono::{
    EXCERPT_AT, EXCERPT_SECONDS, EXCERPT_UNKNOWN_FROM, Mono, mono_excerpt_path, mono_file,
};
pub use mp4::{Remuxer, SampleTable};
pub use peaks::{Peaks, peaks_path};
pub use read::{AUDIO_EXTENSIONS, FileTags, read_file};
pub use tags::{Cover, CoverKind, Tags};
