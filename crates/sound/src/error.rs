use thiserror::Error;

pub type Result<T, E = Error> = std::result::Result<T, E>;

#[derive(Debug, Error)]
pub enum Error {
    /// The playlist is not one this app can save from.
    #[error("not a playlist this app can read: {0}")]
    Playlist(String),
    /// The stream is encrypted (DRM): there is no key, so nothing to save.
    #[error("the stream is encrypted")]
    Encrypted,
    /// The audio is not shaped the way this app reads it.
    #[error("the audio is not in a shape this app can read: {0}")]
    Mp4(String),
    #[error(transparent)]
    Io(#[from] std::io::Error),
    /// The audio could not be decoded for measuring.
    #[error("the audio did not decode: {0}")]
    Decode(String),
}

impl Error {
    pub(crate) fn playlist(why: &str) -> Self {
        Self::Playlist(why.to_owned())
    }

    pub(crate) fn mp4(why: &str) -> Self {
        Self::Mp4(why.to_owned())
    }
}
