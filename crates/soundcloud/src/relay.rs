//! Writes sent by someone else: the app's hidden browser window.
//!
//! DataDome, the bot filter in front of SoundCloud's writes, scores how a
//! program opens its encrypted connection. reqwest does not open it the way a
//! browser does, so DataDome refuses some of our likes and follows at random.
//! A relay sends the same request from a real browser engine on
//! soundcloud.com instead, where DataDome sees an ordinary visitor.
//!
//! The client still does everything around the request (the `client_id`, the
//! one retry, reading a refusal); the relay only carries it. When the relay
//! cannot carry it (no window, a timeout), the client sends the request itself.

use std::future::Future;
use std::pin::Pin;

use url::Url;

/// One write, ready to send. `url` is always on the API host and already
/// carries the `client_id`.
pub struct RelayRequest {
    pub method: String,
    pub url: Url,
    /// The `Authorization` value (`OAuth …`). Never log it.
    pub authorization: String,
    /// The JSON body (`{}` for likes, follows and reposts).
    pub body: String,
}

impl std::fmt::Debug for RelayRequest {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("RelayRequest")
            .field("method", &self.method)
            .field("path", &self.url.path())
            .finish_non_exhaustive()
    }
}

/// What SoundCloud answered through the relay.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RelayReply {
    pub status: u16,
    /// DataDome answered (its `x-datadome` header, or its captcha in the body).
    pub datadome: bool,
    pub body: Vec<u8>,
}

/// Why the relay could not carry a request. The client then sends it itself.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RelayFailed(pub String);

pub type RelayFuture<'a> =
    Pin<Box<dyn Future<Output = Result<RelayReply, RelayFailed>> + Send + 'a>>;

/// Something that sends a write the way a browser on soundcloud.com would.
pub trait WriteRelay: Send + Sync {
    fn send(&self, request: RelayRequest) -> RelayFuture<'_>;
}
