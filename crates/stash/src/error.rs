/// The stash could not be read or written.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("the stash's database: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("the stash's folder: {0}")]
    Io(#[from] std::io::Error),
    #[error("a value in the stash: {0}")]
    Json(#[from] serde_json::Error),
    /// A newer Cloudify wrote the file; this one leaves it alone.
    #[error("the stash was written by a newer Cloudify (schema {0})")]
    Newer(i32),
}

pub type Result<T> = std::result::Result<T, Error>;
