//! Which browsers there are on this computer, where each keeps its cookies,
//! and how to open a page in it.
//!
//! Every system's paths are plain data checked with `cfg!` at run time rather
//! than compiled out, so the tests can walk a pretend macOS, Windows or Linux
//! home on any machine.

use std::ffi::OsString;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use serde::{Deserialize, Serialize};

/// The browsers Cloudify can name. Mirrored by `BrowserId` in `src/api/types.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum BrowserId {
    Firefox,
    Librewolf,
    Waterfox,
    Zen,
    Floorp,
    Safari,
    Chrome,
    Yandex,
    Edge,
    Brave,
    Arc,
    Opera,
    Vivaldi,
    Chromium,
}

/// How a browser keeps its cookies, which decides whether they can be read.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Store {
    /// `cookies.sqlite` in each profile folder: plain SQLite.
    Firefox,
    /// One `Cookies.binarycookies` file in Safari's container.
    Safari,
    /// Values encrypted with a key in the system keychain or bound to the
    /// browser itself (every Chromium-based browser): out of reach.
    Encrypted,
}

impl BrowserId {
    /// In the order they are listed: the ones that can sign in first.
    pub const ALL: [Self; 14] = [
        Self::Firefox,
        Self::Librewolf,
        Self::Waterfox,
        Self::Zen,
        Self::Floorp,
        Self::Safari,
        Self::Chrome,
        Self::Yandex,
        Self::Edge,
        Self::Brave,
        Self::Arc,
        Self::Opera,
        Self::Vivaldi,
        Self::Chromium,
    ];

    pub fn store(self) -> Store {
        match self {
            Self::Firefox | Self::Librewolf | Self::Waterfox | Self::Zen | Self::Floorp => {
                Store::Firefox
            }
            Self::Safari => Store::Safari,
            Self::Chrome
            | Self::Yandex
            | Self::Edge
            | Self::Brave
            | Self::Arc
            | Self::Opera
            | Self::Vivaldi
            | Self::Chromium => Store::Encrypted,
        }
    }

    /// The app bundles it is installed as on macOS.
    fn mac_apps(self) -> &'static [&'static str] {
        match self {
            Self::Firefox => &[
                "Firefox.app",
                "Firefox Developer Edition.app",
                "Firefox Nightly.app",
            ],
            Self::Librewolf => &["LibreWolf.app"],
            Self::Waterfox => &["Waterfox.app"],
            Self::Zen => &["Zen.app", "Zen Browser.app"],
            Self::Floorp => &["Floorp.app"],
            Self::Safari => &["Safari.app"],
            Self::Chrome => &["Google Chrome.app"],
            Self::Yandex => &["Yandex.app"],
            Self::Edge => &["Microsoft Edge.app"],
            Self::Brave => &["Brave Browser.app"],
            Self::Arc => &["Arc.app"],
            Self::Opera => &["Opera.app"],
            Self::Vivaldi => &["Vivaldi.app"],
            Self::Chromium => &["Chromium.app"],
        }
    }

    /// Its own data folder on macOS, under `~/Library/Application Support`.
    fn mac_data(self) -> &'static [&'static str] {
        match self {
            Self::Firefox => &["Firefox"],
            Self::Librewolf => &["librewolf"],
            Self::Waterfox => &["Waterfox"],
            Self::Zen => &["zen"],
            Self::Floorp => &["Floorp"],
            _ => &[],
        }
    }

    /// Its data folders on Linux, under the home folder: the usual one, then
    /// the Snap and Flatpak ones.
    fn linux_data(self) -> &'static [&'static str] {
        match self {
            Self::Firefox => &[
                ".mozilla/firefox",
                ".config/mozilla/firefox",
                "snap/firefox/common/.mozilla/firefox",
                ".var/app/org.mozilla.firefox/.mozilla/firefox",
            ],
            Self::Librewolf => &[
                ".librewolf",
                ".var/app/io.gitlab.librewolf-community/.librewolf",
            ],
            Self::Waterfox => &[".waterfox"],
            Self::Zen => &[".zen", ".var/app/app.zen_browser.zen/.zen"],
            Self::Floorp => &[".floorp", ".var/app/one.ablaze.floorp/.floorp"],
            Self::Safari | Self::Arc => &[],
            Self::Chrome => &[".config/google-chrome"],
            Self::Yandex => &[".config/yandex-browser"],
            Self::Edge => &[".config/microsoft-edge"],
            Self::Brave => &[".config/BraveSoftware/Brave-Browser"],
            Self::Opera => &[".config/opera"],
            Self::Vivaldi => &[".config/vivaldi"],
            Self::Chromium => &[".config/chromium", "snap/chromium/common/chromium"],
        }
    }

    /// Its data folders on Windows: in the roaming or the local app data.
    fn windows_data(self) -> &'static [(Base, &'static str)] {
        match self {
            Self::Firefox => &[(Base::Roaming, "Mozilla/Firefox")],
            Self::Librewolf => &[(Base::Roaming, "librewolf")],
            Self::Waterfox => &[(Base::Roaming, "Waterfox")],
            Self::Zen => &[(Base::Roaming, "zen")],
            Self::Floorp => &[(Base::Roaming, "Floorp")],
            Self::Safari | Self::Arc => &[],
            Self::Chrome => &[(Base::Local, "Google/Chrome/User Data")],
            Self::Yandex => &[(Base::Local, "Yandex/YandexBrowser/User Data")],
            Self::Edge => &[(Base::Local, "Microsoft/Edge/User Data")],
            Self::Brave => &[(Base::Local, "BraveSoftware/Brave-Browser/User Data")],
            Self::Opera => &[(Base::Roaming, "Opera Software/Opera Stable")],
            Self::Vivaldi => &[(Base::Local, "Vivaldi/User Data")],
            Self::Chromium => &[(Base::Local, "Chromium/User Data")],
        }
    }

    /// Its program on Windows, under a `Program Files` folder.
    fn windows_programs(self) -> &'static [&'static str] {
        match self {
            Self::Firefox => &[
                "Mozilla Firefox/firefox.exe",
                "Firefox Developer Edition/firefox.exe",
                "Firefox Nightly/firefox.exe",
            ],
            Self::Librewolf => &["LibreWolf/librewolf.exe"],
            Self::Waterfox => &["Waterfox/waterfox.exe"],
            Self::Zen => &["Zen Browser/zen.exe"],
            Self::Floorp => &["Ablaze Floorp/floorp.exe"],
            _ => &[],
        }
    }

    /// The command that starts it on Linux.
    fn linux_commands(self) -> &'static [&'static str] {
        match self {
            Self::Firefox => &["firefox"],
            Self::Librewolf => &["librewolf"],
            Self::Waterfox => &["waterfox"],
            Self::Zen => &["zen-browser", "zen"],
            Self::Floorp => &["floorp"],
            _ => &[],
        }
    }
}

#[derive(Debug, Clone, Copy)]
enum Base {
    Roaming,
    Local,
}

/// The system a set of places belongs to.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Os {
    Mac,
    Windows,
    Linux,
}

impl Os {
    pub fn current() -> Self {
        if cfg!(target_os = "macos") {
            Self::Mac
        } else if cfg!(windows) {
            Self::Windows
        } else {
            Self::Linux
        }
    }
}

/// The folders browsers keep their files under: this computer's when the app
/// runs, a temporary folder in tests.
#[derive(Debug, Clone)]
pub struct Places {
    pub os: Os,
    pub home: PathBuf,
    /// Windows' roaming app data (`%APPDATA%`).
    pub roaming: PathBuf,
    /// Windows' local app data (`%LOCALAPPDATA%`).
    pub local: PathBuf,
    /// Where apps are installed: `/Applications` and `~/Applications` on
    /// macOS, the `Program Files` folders on Windows.
    pub programs: Vec<PathBuf>,
}

impl Places {
    /// Where a browser keeps its profiles (Firefox family) or its data.
    pub fn data_dirs(&self, id: BrowserId) -> Vec<PathBuf> {
        match self.os {
            Os::Mac => {
                let support = self.home.join("Library").join("Application Support");
                id.mac_data().iter().map(|dir| support.join(dir)).collect()
            }
            Os::Linux => id
                .linux_data()
                .iter()
                .map(|dir| self.home.join(dir))
                .collect(),
            Os::Windows => id
                .windows_data()
                .iter()
                .map(|(base, dir)| match base {
                    Base::Roaming => self.roaming.join(dir),
                    Base::Local => self.local.join(dir),
                })
                .collect(),
        }
    }

    /// The installed app (macOS) or program (Windows), if one is found.
    fn program(&self, id: BrowserId) -> Option<PathBuf> {
        let names = match self.os {
            Os::Mac => id.mac_apps(),
            Os::Windows => id.windows_programs(),
            Os::Linux => return None,
        };
        self.programs
            .iter()
            .flat_map(|folder| names.iter().map(move |name| folder.join(name)))
            .find(|path| path.exists())
    }

    /// Whether the browser is on this computer at all.
    pub fn has(&self, id: BrowserId) -> bool {
        self.program(id).is_some() || self.data_dirs(id).iter().any(|dir| dir.is_dir())
    }

    /// Safari's cookie file: inside its container since macOS 10.14, in
    /// `~/Library/Cookies` before that.
    pub fn safari_cookies(&self) -> [PathBuf; 2] {
        let library = self.home.join("Library");
        [
            library
                .join("Containers")
                .join("com.apple.Safari")
                .join("Data")
                .join("Library")
                .join("Cookies")
                .join("Cookies.binarycookies"),
            library.join("Cookies").join("Cookies.binarycookies"),
        ]
    }

    /// The command lines that open `url` in browser `id`, best first: the
    /// browser itself, then the system's default browser.
    pub fn launches(&self, id: BrowserId, url: &str) -> Vec<Vec<OsString>> {
        let url = OsString::from(url);
        let mut plans: Vec<Vec<OsString>> = Vec::new();
        match self.os {
            Os::Mac => {
                if let Some(app) = self.program(id) {
                    plans.push(vec!["open".into(), "-a".into(), app.into(), url.clone()]);
                }
                plans.push(vec!["open".into(), url]);
            }
            Os::Windows => {
                if let Some(program) = self.program(id) {
                    plans.push(vec![program.into(), url.clone()]);
                }
                // `start` is a command of cmd itself; the empty title keeps the address an address.
                plans.push(vec![
                    "cmd".into(),
                    "/C".into(),
                    "start".into(),
                    "".into(),
                    url,
                ]);
            }
            Os::Linux => {
                for command in id.linux_commands() {
                    plans.push(vec![(*command).into(), url.clone()]);
                }
                plans.push(vec!["xdg-open".into(), url]);
            }
        }
        plans
    }
}

/// Opens `url` in browser `id`, or in the default browser when that one will
/// not start. Blocks for as long as macOS's `open` takes (a moment).
pub fn open(places: &Places, id: BrowserId, url: &str) -> io::Result<()> {
    let mut last = io::Error::new(io::ErrorKind::NotFound, "no way to start a browser");
    for plan in places.launches(id, url) {
        let Some((program, args)) = plan.split_first() else {
            continue;
        };
        let mut command = Command::new(program);
        command
            .args(args)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        quiet(&mut command);
        let mut child = match command.spawn() {
            Ok(child) => child,
            Err(error) => {
                last = error;
                continue;
            }
        };
        if places.os == Os::Mac {
            // `open` hands the page over and exits; a refusal means the next plan.
            match child.wait() {
                Ok(status) if status.success() => return Ok(()),
                Ok(status) => {
                    last = io::Error::other(format!("open exited with {status}"));
                    continue;
                }
                Err(error) => {
                    last = error;
                    continue;
                }
            }
        }
        // A browser started directly keeps running; it is reaped on a thread of its own.
        std::thread::spawn(move || {
            let _ = child.wait();
        });
        return Ok(());
    }
    Err(last)
}

/// No console window flashing up on Windows.
fn quiet(command: &mut Command) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(windows))]
    let _ = command;
}

/// The Firefox-style profiles found under a browser's data folders.
#[derive(Debug, Default)]
pub struct Profiles {
    /// Every `cookies.sqlite`: in `Profiles/` on macOS and Windows, right in
    /// the data folder on Linux.
    pub files: Vec<PathBuf>,
    /// Whether the system kept a data folder from this app. Recent macOS
    /// guards other apps' data (Firefox's included) until Cloudify has Full
    /// Disk Access.
    pub refused: bool,
}

pub fn firefox_profiles(dirs: &[PathBuf]) -> Profiles {
    let mut found = Profiles::default();
    for dir in dirs {
        for holder in [dir.join("Profiles"), dir.clone()] {
            let entries = match fs::read_dir(&holder) {
                Ok(entries) => entries,
                Err(error) => {
                    found.refused |= error.kind() == io::ErrorKind::PermissionDenied;
                    continue;
                }
            };
            for entry in entries.flatten() {
                let file = entry.path().join("cookies.sqlite");
                if file.is_file() && !found.files.contains(&file) {
                    found.files.push(file);
                }
            }
        }
    }
    found.files.sort();
    found
}

/// Whether this app may read a file the system could be guarding (Safari's
/// container). `Missing` is a file that is simply not there yet.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Access {
    Readable,
    Missing,
    Refused,
}

pub fn access(file: &Path) -> Access {
    match fs::File::open(file) {
        Ok(_) => Access::Readable,
        Err(error) if error.kind() == io::ErrorKind::PermissionDenied => Access::Refused,
        Err(_) => {
            // A guarded folder hides even whether the file is there.
            match file.parent().map(fs::read_dir) {
                Some(Err(error)) if error.kind() == io::ErrorKind::PermissionDenied => {
                    Access::Refused
                }
                _ => Access::Missing,
            }
        }
    }
}
