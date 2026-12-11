//! Hearing a track with a small neural network.
//!
//! The network (the audio half of LAION's CLAP) listens to ten-second
//! windows of a track and describes each as 512 numbers; their mean, made
//! unit length, is the track's [`Print`]. Prints of tracks that sound alike
//! point the same way, so how alike two tracks sound is one dot product
//! ([`Print::cosine`]). The network only describes the sound: what to play
//! next is still chosen by ordinary rules ([`alike`]).
//!
//! - [`mel`]: CLAP's front-end, ten seconds of sound as a log-mel picture;
//! - [`resample`]: any sample rate to the 48 kHz it hears at;
//! - [`windows`]: which windows of a sample are heard;
//! - [`print`]: the print, stored as 2048 bytes;
//! - [`alike`]: likeness to a set of prints, the centre, twin uploads;
//! - [`known`]: the models known and the ear's version;
//! - `model` (feature `model`): [`Ear`], the network run with ONNX Runtime.
//!
//! Without the `model` feature nothing here needs more than plain Rust, so
//! the workspace's tests and the phones' builds never compile ONNX Runtime.

pub mod alike;
pub mod error;
pub mod known;
pub mod mel;
#[cfg(feature = "model")]
pub mod model;
pub mod print;
pub mod resample;
pub mod windows;

pub use alike::{Aggregate, Likeness, Member, TWIN_COSINE, TWIN_SECONDS, centre, likeness, twins};
pub use error::{Error, Result};
pub use known::{EAR_VERSION, KNOWN_MODELS, KnownModel, heard_by, identify, known_model};
pub use mel::LogMel;
#[cfg(feature = "model")]
pub use model::Ear;
pub use print::{Centre, DIMENSIONS, PRINT_BYTES, Print};
pub use windows::windows;
