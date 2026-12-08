//! Sign-in through the person's own browser.
//!
//! soundcloud.com opens in a browser they pick; once they are signed in there,
//! the session cookie (`oauth_token`) is read from that browser's cookie file
//! on this computer, checked with SoundCloud and stored like any other
//! sign-in. Nothing is read before the person picks this way in, and only
//! soundcloud.com's `oauth_token` is ever looked at.
//!
//! Which browsers can do it depends on how they keep cookies (`Store`):
//! Firefox and its relatives keep a plain SQLite file per profile; Safari
//! keeps one binary file that macOS shows only with Full Disk Access; every
//! Chromium-based browser (Chrome, Yandex, Edge, Brave, Arc, Opera, Vivaldi)
//! encrypts the values, so those are listed only to say they will not work.

mod catalog;
mod firefox;
mod safari;

use std::collections::{HashMap, HashSet};
use std::io;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant, SystemTime};

use serde::Serialize;
use soundcloud::{Client, Me, Token};

use catalog::{Access, Store};
pub use catalog::{BrowserId, Os, Places};

use crate::error::{CommandError, CommandResult};
use crate::signin::{self, SIGN_IN_PAGE, Tried};

/// How often the cookie files are looked at while waiting.
const POLL: Duration = Duration::from_millis(1500);
/// How long a wait lasts before it gives up by itself.
const PATIENCE: Duration = Duration::from_secs(10 * 60);

/// A session cookie found in a browser.
#[derive(Debug, Clone)]
pub struct Found {
    pub value: String,
    /// When the browser made it, in seconds since 1970: the newest is tried first.
    pub created: f64,
}

#[derive(Debug)]
pub enum ReadError {
    /// The system keeps the file from this app (Safari without Full Disk Access).
    Refused,
    /// Not there (yet).
    Missing,
    /// There, but not what a cookie file looks like.
    Damaged(String),
    /// Any other trouble reading it, such as a file in the middle of being written.
    Io(io::Error),
}

impl From<io::Error> for ReadError {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::PermissionDenied => Self::Refused,
            io::ErrorKind::NotFound => Self::Missing,
            _ => Self::Io(error),
        }
    }
}

impl std::fmt::Display for ReadError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Refused => f.write_str("the system does not let Cloudify read it"),
            Self::Missing => f.write_str("it is not there"),
            Self::Damaged(what) => f.write_str(what),
            Self::Io(error) => write!(f, "{error}"),
        }
    }
}

/// What a browser can do for sign-in on this computer. Mirrored by
/// `BrowserState` in `src/api/types.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum BrowserState {
    /// Its cookies can be read: this way in works.
    Ready,
    /// macOS keeps the browser's files from Cloudify until it has Full Disk
    /// Access: always Safari's, and on recent macOS other apps' data too.
    NeedsAccess,
    /// Installed, but with no profile yet: it has never been opened.
    NeverOpened,
    /// It encrypts its cookies: this way in cannot work with it.
    Encrypted,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserInfo {
    pub id: BrowserId,
    pub state: BrowserState,
}

/// How the sign-in window is likely to fare on this system. Mirrored by `WindowWay`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum WindowWay {
    /// macOS and Windows: SoundCloud's own page passes its bot check in a webview.
    Works,
    /// Linux: WebKitGTK tends to get a captcha that cannot be solved.
    CaptchaLikely,
}

/// Every way in, judged before any is tried. Mirrored by `SignInWays`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SignInWays {
    pub window: WindowWay,
    /// The browsers on this computer, the ones that can sign in first.
    pub browsers: Vec<BrowserInfo>,
}

/// Looks at which browsers are here and what each can do. Reads no cookie.
pub fn ways(places: &Places) -> SignInWays {
    let mut browsers: Vec<BrowserInfo> = BrowserId::ALL
        .iter()
        .filter_map(|&id| state_of(places, id).map(|state| BrowserInfo { id, state }))
        .collect();
    // Stable: within a state, the catalog's order.
    browsers.sort_by_key(|browser| browser.state as u8);
    SignInWays {
        window: if places.os == Os::Linux {
            WindowWay::CaptchaLikely
        } else {
            WindowWay::Works
        },
        browsers,
    }
}

fn state_of(places: &Places, id: BrowserId) -> Option<BrowserState> {
    match id.store() {
        Store::Firefox => {
            let profiles = catalog::firefox_profiles(&places.data_dirs(id));
            if !profiles.files.is_empty() {
                Some(BrowserState::Ready)
            } else if profiles.refused {
                Some(BrowserState::NeedsAccess)
            } else {
                places.has(id).then_some(BrowserState::NeverOpened)
            }
        }
        Store::Safari => (places.os == Os::Mac).then(|| match safari_access(places) {
            (_, Access::Refused) => BrowserState::NeedsAccess,
            // A Safari that has no cookie file yet will have one once it signs in.
            _ => BrowserState::Ready,
        }),
        Store::Encrypted => places.has(id).then_some(BrowserState::Encrypted),
    }
}

/// Safari's cookie file and whether it can be read: the first one there, or
/// the modern place when neither is.
fn safari_access(places: &Places) -> (PathBuf, Access) {
    let [modern, old] = places.safari_cookies();
    match catalog::access(&modern) {
        Access::Missing if catalog::access(&old) == Access::Readable => (old, Access::Readable),
        access => (modern, access),
    }
}

/// Bumped by every wait that starts and by every stop, so only the newest
/// wait goes on.
static TURN: AtomicU64 = AtomicU64::new(0);

/// Calls off the wait in progress, if there is one.
pub fn stop() {
    TURN.fetch_add(1, Ordering::SeqCst);
}

/// Signs in with browser `id`'s session: at once when it is already signed in
/// to soundcloud.com, else after opening the sign-in page in it and waiting
/// for the session to appear (up to ten minutes). `None` when the wait was
/// called off or ran out.
pub async fn sign_in(client: &Client, places: Places, id: BrowserId) -> CommandResult<Option<Me>> {
    if id.store() == Store::Encrypted {
        return Err(CommandError::App(format!(
            "{id:?} encrypts its cookies, so Cloudify cannot read its sign-in"
        )));
    }
    let turn = TURN.fetch_add(1, Ordering::SeqCst) + 1;
    let mut look = Look::new(id, places.clone());
    // Already signed in there: no page needed.
    if let Some(me) = look.check(client).await? {
        return Ok(Some(me));
    }
    let opened = tokio::task::spawn_blocking(move || catalog::open(&places, id, SIGN_IN_PAGE))
        .await
        .map_err(|_| CommandError::App("opening the browser stopped".into()))?;
    if let Err(error) = opened {
        return Err(CommandError::App(format!(
            "the browser did not open: {error}"
        )));
    }
    let started = Instant::now();
    loop {
        tokio::time::sleep(POLL).await;
        if TURN.load(Ordering::SeqCst) != turn || started.elapsed() > PATIENCE {
            return Ok(None);
        }
        if let Some(me) = look.check(client).await? {
            return Ok(Some(me));
        }
    }
}

/// One browser's cookie files, looked at again and again while waiting.
struct Look {
    id: BrowserId,
    places: Places,
    /// Each file as it was when last read, so an unchanged file is not read again.
    seen: HashMap<PathBuf, Stamp>,
    /// Sessions SoundCloud already refused (stale ones): never tried twice.
    refused: HashSet<String>,
    /// Problems already printed, so a file that stays unreadable is told about once.
    told: HashSet<String>,
}

/// A file's size and modification time, with its write-ahead log's.
type Stamp = [Option<(u64, Option<SystemTime>)>; 2];

fn stamp(file: &std::path::Path) -> Stamp {
    let of = |path: &std::path::Path| {
        std::fs::metadata(path)
            .ok()
            .map(|meta| (meta.len(), meta.modified().ok()))
    };
    [of(file), of(&firefox::wal_of(file))]
}

impl Look {
    fn new(id: BrowserId, places: Places) -> Self {
        Self {
            id,
            places,
            seen: HashMap::new(),
            refused: HashSet::new(),
            told: HashSet::new(),
        }
    }

    /// Tries every new session cookie, newest first; the first one SoundCloud
    /// accepts signs in.
    async fn check(&mut self, client: &Client) -> CommandResult<Option<Me>> {
        let (id, places, mut seen) = (self.id, self.places.clone(), std::mem::take(&mut self.seen));
        let (found, seen, problems) = tokio::task::spawn_blocking(move || {
            let mut problems = Vec::new();
            let found = read_changed(id, &places, &mut seen, &mut problems);
            (found, seen, problems)
        })
        .await
        .map_err(|_| CommandError::App("reading the browser's cookies stopped".into()))?;
        self.seen = seen;
        for problem in problems {
            // Paths and reasons only: a cookie's value never gets here.
            if self.told.insert(problem.clone()) {
                eprintln!("cloudify: {:?} sign-in: {problem}", self.id);
            }
        }
        let found = match found {
            Ok(found) => found,
            Err(ReadError::Refused) => {
                return Err(CommandError::App(format!(
                    "macOS keeps {:?}'s files from Cloudify: it needs Full Disk Access",
                    self.id
                )));
            }
            // Nothing readable this time (a file mid-write): the next look may do.
            Err(error) => {
                if self.told.insert(error.to_string()) {
                    eprintln!("cloudify: {:?} sign-in: {error}", self.id);
                }
                return Ok(None);
            }
        };
        for cookie in found {
            if self.refused.contains(&cookie.value) {
                continue;
            }
            let Ok(token) = Token::new(&cookie.value) else {
                self.refused.insert(cookie.value);
                continue;
            };
            match signin::try_cookie(client, token).await? {
                Tried::SignedIn(me) => return Ok(Some(*me)),
                Tried::Refused => {
                    self.refused.insert(cookie.value);
                }
            }
        }
        Ok(None)
    }
}

/// The session cookies in browser `id`'s files that changed since `seen`,
/// newest first, each value once. A profile that cannot be read this time is
/// skipped and named in `problems`.
fn read_changed(
    id: BrowserId,
    places: &Places,
    seen: &mut HashMap<PathBuf, Stamp>,
    problems: &mut Vec<String>,
) -> Result<Vec<Found>, ReadError> {
    let mut found = Vec::new();
    match id.store() {
        Store::Firefox => {
            let profiles = catalog::firefox_profiles(&places.data_dirs(id));
            if profiles.files.is_empty() && profiles.refused {
                return Err(ReadError::Refused);
            }
            for file in profiles.files {
                let now = stamp(&file);
                if seen.get(&file) == Some(&now) {
                    continue;
                }
                match firefox::read(&file) {
                    Ok(mut cookies) => {
                        seen.insert(file, now);
                        found.append(&mut cookies);
                    }
                    // Mid-write or gone: this profile is looked at again next time.
                    Err(error) => problems.push(format!("{}: {error}", file.display())),
                }
            }
        }
        Store::Safari => {
            let (file, access) = safari_access(places);
            match access {
                Access::Refused => return Err(ReadError::Refused),
                Access::Missing => {}
                Access::Readable => {
                    let now = stamp(&file);
                    if seen.get(&file) != Some(&now) {
                        let mut cookies = safari::read(&file)?;
                        seen.insert(file, now);
                        found.append(&mut cookies);
                    }
                }
            }
        }
        Store::Encrypted => {}
    }
    found.sort_by(|a, b| b.created.total_cmp(&a.created));
    let mut once = HashSet::new();
    found.retain(|cookie| once.insert(cookie.value.clone()));
    Ok(found)
}

/// Opens the pane of System Settings where Full Disk Access is given (macOS).
pub fn open_disk_access_settings() -> io::Result<()> {
    if !cfg!(target_os = "macos") {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "Full Disk Access is a macOS setting",
        ));
    }
    let status = std::process::Command::new("open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles")
        .status()?;
    if status.success() {
        Ok(())
    } else {
        Err(io::Error::other(format!("open exited with {status}")))
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    use super::*;

    struct Home {
        root: PathBuf,
    }

    impl Home {
        fn new(name: &str) -> Self {
            let root = std::env::temp_dir()
                .join(format!("cloudify-browsers-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&root);
            fs::create_dir_all(&root).unwrap();
            Self { root }
        }

        fn places(&self, os: Os) -> Places {
            Places {
                os,
                home: self.root.join("home"),
                roaming: self.root.join("roaming"),
                local: self.root.join("local"),
                programs: vec![self.root.join("programs")],
            }
        }

        fn dir(&self, path: &Path) -> PathBuf {
            fs::create_dir_all(path).unwrap();
            path.to_path_buf()
        }
    }

    impl Drop for Home {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.root);
        }
    }

    fn profile_with(dir: &Path, cookies: &[(&str, &str, i64)]) {
        fs::create_dir_all(dir).unwrap();
        let db = firefox::tests::cookie_db(&dir.join("cookies.sqlite"));
        for (value, host, created) in cookies {
            firefox::tests::add(&db, "oauth_token", value, host, *created);
        }
    }

    fn listed(ways: &SignInWays) -> Vec<(BrowserId, BrowserState)> {
        ways.browsers.iter().map(|b| (b.id, b.state)).collect()
    }

    #[test]
    fn a_mac_lists_what_works_first_and_says_what_cannot() {
        let home = Home::new("mac");
        let places = home.places(Os::Mac);
        let programs = &places.programs[0];
        for app in [
            "Google Chrome.app",
            "Yandex.app",
            "LibreWolf.app",
            "Safari.app",
        ] {
            home.dir(&programs.join(app));
        }
        profile_with(
            &places
                .home
                .join("Library/Application Support/Firefox/Profiles/x.default-release"),
            &[],
        );
        let ways = ways(&places);
        assert_eq!(ways.window, WindowWay::Works);
        assert_eq!(
            listed(&ways),
            [
                (BrowserId::Firefox, BrowserState::Ready),
                (BrowserId::Safari, BrowserState::Ready),
                (BrowserId::Librewolf, BrowserState::NeverOpened),
                (BrowserId::Chrome, BrowserState::Encrypted),
                (BrowserId::Yandex, BrowserState::Encrypted),
            ]
        );
    }

    #[test]
    fn linux_profiles_sit_right_in_the_folder_and_the_window_may_meet_a_captcha() {
        let home = Home::new("linux");
        let places = home.places(Os::Linux);
        profile_with(&places.home.join(".mozilla/firefox/abc.default"), &[]);
        home.dir(&places.home.join(".config/yandex-browser"));
        let ways = ways(&places);
        assert_eq!(ways.window, WindowWay::CaptchaLikely);
        assert_eq!(
            listed(&ways),
            [
                (BrowserId::Firefox, BrowserState::Ready),
                (BrowserId::Yandex, BrowserState::Encrypted),
            ]
        );
    }

    #[test]
    fn windows_keeps_firefox_in_roaming_and_chrome_in_local() {
        let home = Home::new("windows");
        let places = home.places(Os::Windows);
        profile_with(
            &places.roaming.join("Mozilla/Firefox/Profiles/p.default"),
            &[],
        );
        home.dir(&places.local.join("Google/Chrome/User Data"));
        assert_eq!(
            listed(&ways(&places)),
            [
                (BrowserId::Firefox, BrowserState::Ready),
                (BrowserId::Chrome, BrowserState::Encrypted),
            ]
        );
        // Neither Safari nor Arc is looked for here.
        assert!(
            listed(&ways(&places))
                .iter()
                .all(|(id, _)| *id != BrowserId::Safari)
        );
    }

    #[cfg(unix)]
    #[test]
    fn a_guarded_firefox_folder_needs_access_rather_than_never_opened() {
        use std::os::unix::fs::PermissionsExt;
        let home = Home::new("guarded");
        let places = home.places(Os::Mac);
        home.dir(&places.programs[0].join("Firefox.app"));
        let data = home.dir(&places.home.join("Library/Application Support/Firefox"));
        profile_with(&data.join("Profiles/x.default-release"), &[]);
        fs::set_permissions(&data, fs::Permissions::from_mode(0o000)).unwrap();
        let readable_anyway = fs::read_dir(&data).is_ok(); // root reads everything
        let state = ways(&places)
            .browsers
            .iter()
            .find(|b| b.id == BrowserId::Firefox)
            .map(|b| b.state);
        let read = read_changed(
            BrowserId::Firefox,
            &places,
            &mut HashMap::new(),
            &mut Vec::new(),
        );
        fs::set_permissions(&data, fs::Permissions::from_mode(0o755)).unwrap();
        if readable_anyway {
            return;
        }
        assert_eq!(state, Some(BrowserState::NeedsAccess));
        assert!(matches!(read, Err(ReadError::Refused)));
    }

    #[test]
    fn reads_the_newest_session_once_and_skips_unchanged_files() {
        let home = Home::new("read");
        let places = home.places(Os::Mac);
        let support = places
            .home
            .join("Library/Application Support/Firefox/Profiles");
        profile_with(
            &support.join("a.default"),
            &[
                ("2-1-old", ".soundcloud.com", 100),
                ("2-1-same", ".soundcloud.com", 150),
            ],
        );
        profile_with(
            &support.join("b.work"),
            &[
                ("2-1-new", "soundcloud.com", 200),
                ("2-1-same", ".soundcloud.com", 120),
            ],
        );
        let mut seen = HashMap::new();
        let found = read_changed(BrowserId::Firefox, &places, &mut seen, &mut Vec::new()).unwrap();
        let values: Vec<&str> = found.iter().map(|f| f.value.as_str()).collect();
        assert_eq!(values, ["2-1-new", "2-1-same", "2-1-old"]);
        // Nothing changed since: nothing is read again.
        assert!(
            read_changed(BrowserId::Firefox, &places, &mut seen, &mut Vec::new())
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn safari_is_read_from_its_container() {
        let home = Home::new("safari");
        let places = home.places(Os::Mac);
        let [modern, _] = places.safari_cookies();
        fs::create_dir_all(modern.parent().unwrap()).unwrap();
        fs::write(
            &modern,
            safari::tests::file(&[&[(".soundcloud.com", "oauth_token", "2-1-s", 1.7e9)]]),
        )
        .unwrap();
        let found = read_changed(
            BrowserId::Safari,
            &places,
            &mut HashMap::new(),
            &mut Vec::new(),
        )
        .unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].value, "2-1-s");
    }

    #[test]
    fn browsers_open_themselves_first_then_the_default_one() {
        let home = Home::new("open");
        let mac = home.places(Os::Mac);
        home.dir(&mac.programs[0].join("Firefox.app"));
        let plans = mac.launches(BrowserId::Firefox, SIGN_IN_PAGE);
        assert_eq!(plans.len(), 2);
        assert_eq!(plans[0][..2], ["open", "-a"]);
        assert_eq!(plans[1], ["open", SIGN_IN_PAGE]);

        let linux = home.places(Os::Linux);
        let plans = linux.launches(BrowserId::Zen, SIGN_IN_PAGE);
        assert_eq!(plans[0], ["zen-browser", SIGN_IN_PAGE]);
        assert_eq!(plans.last().unwrap(), &["xdg-open", SIGN_IN_PAGE]);

        let windows = home.places(Os::Windows);
        let plans = windows.launches(BrowserId::Firefox, SIGN_IN_PAGE);
        assert_eq!(plans, [["cmd", "/C", "start", "", SIGN_IN_PAGE]]);
    }

    #[test]
    fn ids_and_states_are_spelled_for_the_frontend() {
        let ways = SignInWays {
            window: WindowWay::CaptchaLikely,
            browsers: vec![
                BrowserInfo {
                    id: BrowserId::Librewolf,
                    state: BrowserState::NeedsAccess,
                },
                BrowserInfo {
                    id: BrowserId::Yandex,
                    state: BrowserState::NeverOpened,
                },
            ],
        };
        assert_eq!(
            serde_json::to_value(&ways).unwrap(),
            serde_json::json!({
                "window": "captcha-likely",
                "browsers": [
                    { "id": "librewolf", "state": "needs-access" },
                    { "id": "yandex", "state": "never-opened" }
                ]
            })
        );
        let id: BrowserId = serde_json::from_value(serde_json::json!("firefox")).unwrap();
        assert_eq!(id, BrowserId::Firefox);
    }
}

#[cfg(test)]
mod this_computer {
    use super::*;

    /// Which browsers this computer has and what each can do. Reads no cookie:
    /// `cargo test -p cloudify this_computer -- --ignored --nocapture`.
    #[test]
    #[ignore = "looks at this computer's own folders"]
    fn lists_this_computers_browsers() {
        let home = std::env::var_os("HOME")
            .or_else(|| std::env::var_os("USERPROFILE"))
            .map(PathBuf::from)
            .expect("a home folder");
        let os = Os::current();
        let env = |name: &str| std::env::var_os(name).map(PathBuf::from);
        let places = Places {
            os,
            roaming: env("APPDATA").unwrap_or_else(|| home.clone()),
            local: env("LOCALAPPDATA").unwrap_or_else(|| home.clone()),
            programs: match os {
                Os::Mac => vec![PathBuf::from("/Applications"), home.join("Applications")],
                Os::Windows => ["ProgramFiles", "ProgramFiles(x86)"]
                    .into_iter()
                    .filter_map(env)
                    .collect(),
                Os::Linux => Vec::new(),
            },
            home,
        };
        let ways = ways(&places);
        println!("window: {:?}", ways.window);
        for browser in &ways.browsers {
            println!("{:?}: {:?}", browser.id, browser.state);
        }
    }
}
