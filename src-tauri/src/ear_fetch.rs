//! Bringing the ear's model file (`ear::KNOWN_MODELS`) from where it is
//! published, at a pinned revision: Hugging Face, which answers with a
//! redirect to its CDN. A plain request — no sign-in, no cookies, no token —
//! through the system's proxy, as every other outside service the app asks
//! (`weather.rs`). The file is written to `<name>.part` next to its place,
//! hashed while it is written, and renamed into place only when its size and
//! SHA-256 are the ones the table names; anything else leaves no file behind.

use std::fs::File;
use std::io::{BufWriter, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

use ear::KnownModel;
use sha2::{Digest, Sha256};
use tokio::sync::Notify;

const USER_AGENT: &str = "Cloudify (desktop music player)";
/// What a file that is not the expected one is called, in every message.
pub const DAMAGED: &str = "the model file is damaged or is not the one expected";

/// Where a model comes from and what it must be.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Source {
    pub url: String,
    /// The file's name in the `ear` folder.
    pub file: String,
    pub bytes: u64,
    pub sha256: String,
}

impl Source {
    pub fn known(model: &KnownModel) -> Self {
        Self {
            url: model.url.to_owned(),
            file: model.file.to_owned(),
            bytes: model.bytes,
            sha256: model.sha256.to_owned(),
        }
    }
}

/// The host a model is downloaded from, as the window names it (`huggingface.co`).
pub fn host(model: &KnownModel) -> String {
    url::Url::parse(model.url)
        .ok()
        .and_then(|url| url.host_str().map(str::to_owned))
        .unwrap_or_default()
}

fn hex(digest: &[u8]) -> String {
    digest.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// Whether `size` bytes hashing to `found` are the file expected.
fn verdict(size: u64, found: &str, bytes: u64, sha256: &str) -> Result<(), String> {
    if size != bytes {
        return Err(format!("{DAMAGED} ({size} bytes, not {bytes})"));
    }
    if !found.eq_ignore_ascii_case(sha256) {
        return Err(format!("{DAMAGED} (its SHA-256 differs)"));
    }
    Ok(())
}

/// Whether the file on disk is the one the table of known models describes:
/// its size first (cheap), then its SHA-256. `Err` says why not, in plain words.
pub fn check_file(path: &Path, bytes: u64, sha256: &str) -> Result<(), String> {
    let unreadable = |error: std::io::Error| format!("the model file could not be read: {error}");
    let size = std::fs::metadata(path).map_err(unreadable)?.len();
    if size != bytes {
        return verdict(size, "", bytes, sha256);
    }
    let mut file = File::open(path).map_err(unreadable)?;
    let mut hasher = Sha256::new();
    let mut buffer = vec![0u8; 1 << 20];
    loop {
        let read = file.read(&mut buffer).map_err(unreadable)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    verdict(size, &hex(&hasher.finalize()), bytes, sha256)
}

/// A file being written beside its place (`<name>.part`), hashed as it is
/// written. Unless [`Part::finish`] puts it in place, it is deleted when dropped.
pub struct Part {
    path: PathBuf,
    file: Option<BufWriter<File>>,
    hasher: Sha256,
    written: u64,
}

impl Part {
    /// Starts `<folder>/<name>.part` afresh (a part left from before is overwritten).
    pub fn create(folder: &Path, name: &str) -> std::io::Result<Self> {
        std::fs::create_dir_all(folder)?;
        let path = folder.join(format!("{name}.part"));
        let file = File::create(&path)?;
        Ok(Self {
            path,
            file: Some(BufWriter::with_capacity(1 << 18, file)),
            hasher: Sha256::new(),
            written: 0,
        })
    }

    pub fn write(&mut self, bytes: &[u8]) -> std::io::Result<()> {
        if let Some(file) = self.file.as_mut() {
            file.write_all(bytes)?;
        }
        self.hasher.update(bytes);
        self.written += bytes.len() as u64;
        Ok(())
    }

    pub fn written(&self) -> u64 {
        self.written
    }

    /// Checks what was written against `bytes` and `sha256` and, if it is the
    /// file expected, renames it to `to` in one step. Otherwise the part is gone.
    pub fn finish(mut self, bytes: u64, sha256: &str, to: &Path) -> Result<(), String> {
        let found = hex(&std::mem::take(&mut self.hasher).finalize());
        verdict(self.written, &found, bytes, sha256)?;
        let file = self.file.take();
        let flushed = file
            .map(|mut file| file.flush().and_then(|()| file.get_ref().sync_all()))
            .transpose();
        flushed.map_err(|error| format!("the model file could not be written: {error}"))?;
        std::fs::rename(&self.path, to)
            .map_err(|error| format!("the model file could not be put in place: {error}"))?;
        // In place: nothing left to clean.
        self.path = PathBuf::new();
        Ok(())
    }
}

impl Drop for Part {
    fn drop(&mut self) {
        // Closed first: Windows does not delete an open file.
        drop(self.file.take());
        if !self.path.as_os_str().is_empty() {
            let _ = std::fs::remove_file(&self.path);
        }
    }
}

/// How a download ended other than in success.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Fetched {
    Cancelled,
    /// Why, in plain words.
    Failed(String),
}

/// A download's stop button: works even while the network is silent.
#[derive(Default)]
pub struct Cancel {
    flag: AtomicBool,
    notify: Notify,
}

impl Cancel {
    pub fn cancel(&self) {
        self.flag.store(true, Ordering::SeqCst);
        // Kept as a permit if nobody is waiting yet.
        self.notify.notify_one();
    }

    pub fn is_cancelled(&self) -> bool {
        self.flag.load(Ordering::SeqCst)
    }
}

/// Lets something through at most once per `every` (the progress the window hears).
pub struct Throttle {
    every: Duration,
    last: Option<Instant>,
}

impl Throttle {
    pub fn new(every: Duration) -> Self {
        Self { every, last: None }
    }

    pub fn due(&mut self, now: Instant) -> bool {
        match self.last {
            Some(last) if now.duration_since(last) < self.every => false,
            _ => {
                self.last = Some(now);
                true
            }
        }
    }
}

/// A plain client: the system's proxy, redirects followed, no cookies.
pub fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(60))
        .build()
        .map_err(|error| format!("could not prepare the download: {error}"))
}

/// Downloads `source` into `folder` (as `source.file`), telling `progress`
/// how many bytes have arrived after every piece. Returns the file's path.
pub async fn fetch(
    http: &reqwest::Client,
    source: &Source,
    folder: &Path,
    cancel: &Cancel,
    mut progress: impl FnMut(u64),
) -> Result<PathBuf, Fetched> {
    let broke = |error: reqwest::Error| Fetched::Failed(format!("the download broke off: {error}"));
    if cancel.is_cancelled() {
        return Err(Fetched::Cancelled);
    }
    let response = tokio::select! {
        sent = http.get(&source.url).send() => sent.map_err(broke)?,
        () = cancel.notify.notified() => return Err(Fetched::Cancelled),
    };
    let status = response.status();
    if !status.is_success() {
        return Err(Fetched::Failed(format!("the server answered {status}")));
    }
    let mut response = response;
    let written = |error: std::io::Error| {
        Fetched::Failed(format!("the model file could not be written: {error}"))
    };
    let mut part = Part::create(folder, &source.file).map_err(written)?;
    loop {
        if cancel.is_cancelled() {
            return Err(Fetched::Cancelled);
        }
        let piece = tokio::select! {
            piece = response.chunk() => piece.map_err(broke)?,
            () = cancel.notify.notified() => return Err(Fetched::Cancelled),
        };
        let Some(piece) = piece else { break };
        if part.written() + piece.len() as u64 > source.bytes {
            return Err(Fetched::Failed(format!(
                "{DAMAGED} (more than {} bytes)",
                source.bytes
            )));
        }
        part.write(&piece).map_err(written)?;
        progress(part.written());
    }
    let to = folder.join(&source.file);
    part.finish(source.bytes, &source.sha256, &to)
        .map_err(Fetched::Failed)?;
    Ok(to)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use std::io::{BufRead, BufReader};
    use std::net::TcpListener;

    /// SHA-256 of "abc".
    pub const ABC: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    pub fn folder(name: &str) -> PathBuf {
        let folder = std::env::temp_dir().join(format!("ear-fetch-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&folder);
        folder
    }

    /// A one-request-at-a-time HTTP server on 127.0.0.1 answering every
    /// request with `status` and `body` (a `/moved` path redirects to `/`).
    pub fn serve(status: u16, body: &'static [u8]) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let Ok(mut stream) = stream else { break };
                let mut first = String::new();
                let mut reader = BufReader::new(stream.try_clone().unwrap());
                reader.read_line(&mut first).unwrap();
                loop {
                    let mut line = String::new();
                    if reader.read_line(&mut line).unwrap_or(0) == 0 || line == "\r\n" {
                        break;
                    }
                }
                let head = if first.contains("/moved") {
                    "HTTP/1.1 302 Found\r\nLocation: /\r\nContent-Length: 0\r\n".to_owned()
                } else {
                    format!("HTTP/1.1 {status} X\r\nContent-Length: {}\r\n", body.len())
                };
                let _ = stream.write_all(format!("{head}Connection: close\r\n\r\n").as_bytes());
                if !first.contains("/moved") {
                    let _ = stream.write_all(body);
                }
            }
        });
        format!("http://{address}")
    }

    pub fn source(url: String, bytes: u64, sha256: &str) -> Source {
        Source {
            url,
            file: "model.onnx".into(),
            bytes,
            sha256: sha256.into(),
        }
    }

    fn plain() -> reqwest::Client {
        reqwest::Client::builder().no_proxy().build().unwrap()
    }

    #[test]
    fn a_part_is_hashed_as_it_is_written_and_put_in_place() {
        let folder = folder("part");
        let mut part = Part::create(&folder, "m.onnx").unwrap();
        part.write(b"a").unwrap();
        part.write(b"bc").unwrap();
        assert_eq!(part.written(), 3);
        assert!(folder.join("m.onnx.part").exists());
        part.finish(3, &ABC.to_uppercase(), &folder.join("m.onnx"))
            .unwrap();
        assert!(!folder.join("m.onnx.part").exists());
        assert_eq!(std::fs::read(folder.join("m.onnx")).unwrap(), b"abc");
        assert_eq!(check_file(&folder.join("m.onnx"), 3, ABC), Ok(()));
        std::fs::remove_dir_all(&folder).unwrap();
    }

    #[test]
    fn a_wrong_or_abandoned_part_leaves_nothing() {
        let folder = folder("wrong");
        let mut part = Part::create(&folder, "m.onnx").unwrap();
        part.write(b"abd").unwrap();
        let error = part.finish(3, ABC, &folder.join("m.onnx")).unwrap_err();
        assert!(error.starts_with(DAMAGED) && error.contains("SHA-256"));
        let mut part = Part::create(&folder, "m.onnx").unwrap();
        part.write(b"ab").unwrap();
        let error = part.finish(3, ABC, &folder.join("m.onnx")).unwrap_err();
        assert!(error.contains("2 bytes, not 3"));
        let mut part = Part::create(&folder, "m.onnx").unwrap();
        part.write(b"ab").unwrap();
        drop(part);
        assert_eq!(std::fs::read_dir(&folder).unwrap().count(), 0);
        std::fs::remove_dir_all(&folder).unwrap();
    }

    #[test]
    fn a_throttle_lets_through_ten_a_second() {
        let mut throttle = Throttle::new(Duration::from_millis(100));
        let start = Instant::now();
        assert!(throttle.due(start));
        assert!(!throttle.due(start + Duration::from_millis(50)));
        assert!(throttle.due(start + Duration::from_millis(100)));
        assert!(!throttle.due(start + Duration::from_millis(199)));
    }

    #[test]
    fn knows_where_the_model_comes_from() {
        let model = &ear::KNOWN_MODELS[0];
        assert_eq!(host(model), "huggingface.co");
        assert_eq!(Source::known(model).bytes, model.bytes);
    }

    #[tokio::test]
    async fn fetches_through_a_redirect_and_checks_the_file() {
        let base = serve(200, b"abc");
        let folder = folder("fetch");
        let mut seen = Vec::new();
        let got = fetch(
            &plain(),
            &source(format!("{base}/moved"), 3, ABC),
            &folder,
            &Cancel::default(),
            |received| seen.push(received),
        )
        .await
        .unwrap();
        assert_eq!(got, folder.join("model.onnx"));
        assert_eq!(seen.last(), Some(&3));
        assert_eq!(std::fs::read(&got).unwrap(), b"abc");
        std::fs::remove_dir_all(&folder).unwrap();
    }

    #[tokio::test]
    async fn a_bad_answer_leaves_no_file() {
        let folder = folder("bad");
        let other = serve(200, b"abd");
        let wrong = fetch(
            &plain(),
            &source(other, 3, ABC),
            &folder,
            &Cancel::default(),
            |_| {},
        )
        .await;
        assert!(matches!(wrong, Err(Fetched::Failed(reason)) if reason.contains("SHA-256")));
        let long = serve(200, b"abcd");
        let wrong = fetch(
            &plain(),
            &source(long, 3, ABC),
            &folder,
            &Cancel::default(),
            |_| {},
        )
        .await;
        assert!(matches!(wrong, Err(Fetched::Failed(reason)) if reason.contains("more than 3")));
        let missing = serve(404, b"");
        let wrong = fetch(
            &plain(),
            &source(missing, 3, ABC),
            &folder,
            &Cancel::default(),
            |_| {},
        )
        .await;
        assert!(matches!(wrong, Err(Fetched::Failed(reason)) if reason.contains("404")));
        assert_eq!(std::fs::read_dir(&folder).unwrap().count(), 0);
        let cancel = Cancel::default();
        cancel.cancel();
        let base = serve(200, b"abc");
        let stopped = fetch(&plain(), &source(base, 3, ABC), &folder, &cancel, |_| {}).await;
        assert_eq!(stopped, Err(Fetched::Cancelled));
        assert_eq!(std::fs::read_dir(&folder).unwrap().count(), 0);
        std::fs::remove_dir_all(&folder).unwrap();
    }
}
