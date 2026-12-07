//! Where clouds' own apps keep the folder they sync, on macOS, Windows and
//! Linux. Paths are only data here, and the disk is asked through [`Disk`],
//! so tests check every system on any computer.
//!
//! Cloudify never signs in to a cloud itself: it writes into the folder the
//! cloud's app (iCloud, Google Drive, Dropbox…) already keeps in sync, and
//! that app carries the files to the other computers.

use std::path::{Path, PathBuf};

use serde::Serialize;

/// The operating system, for where each cloud's folder lies.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Os {
    Mac,
    Windows,
    Linux,
}

impl Os {
    /// The system this was built for (Android and the rest count as Linux).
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

/// What the detection needs of the disk.
pub trait Disk {
    fn is_dir(&self, path: &Path) -> bool;
    /// The names inside a folder (empty when it is not there).
    fn names(&self, path: &Path) -> Vec<String>;
}

/// The real disk.
pub struct RealDisk;

impl Disk for RealDisk {
    fn is_dir(&self, path: &Path) -> bool {
        path.is_dir()
    }

    fn names(&self, path: &Path) -> Vec<String> {
        let mut names: Vec<String> = std::fs::read_dir(path)
            .map(|entries| {
                entries
                    .filter_map(Result::ok)
                    .map(|entry| entry.file_name().to_string_lossy().into_owned())
                    .collect()
            })
            .unwrap_or_default();
        names.sort();
        names
    }
}

/// A cloud Cloudify knows the folder of.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum CloudKind {
    Icloud,
    GoogleDrive,
    Dropbox,
    Onedrive,
    Box,
    YandexDisk,
}

impl CloudKind {
    pub const ALL: [CloudKind; 6] = [
        Self::Icloud,
        Self::GoogleDrive,
        Self::Dropbox,
        Self::Onedrive,
        Self::Box,
        Self::YandexDisk,
    ];

    /// The cloud's name as its maker writes it (the same in every language).
    pub fn name(self) -> &'static str {
        match self {
            Self::Icloud => "iCloud Drive",
            Self::GoogleDrive => "Google Drive",
            Self::Dropbox => "Dropbox",
            Self::Onedrive => "OneDrive",
            Self::Box => "Box",
            Self::YandexDisk => "Яндекс Диск",
        }
    }

    /// Whether the cloud has an app for this system at all.
    pub fn exists_on(self, os: Os) -> bool {
        match self {
            Self::Icloud => os != Os::Linux,
            Self::GoogleDrive | Self::Box => os != Os::Linux,
            Self::Dropbox | Self::Onedrive | Self::YandexDisk => true,
        }
    }
}

/// One cloud's folder on this computer, or where it would be.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Place {
    pub kind: CloudKind,
    /// The name to show: the cloud's, with the account when there are several.
    pub name: String,
    /// The synced folder; `None` when the cloud's app is not here.
    pub path: Option<PathBuf>,
}

/// Every cloud this system can have, found or not: found ones first (each
/// account of a cloud on its own), then the rest with no path.
pub fn detect(
    os: Os,
    home: &Path,
    env: &dyn Fn(&str) -> Option<String>,
    disk: &dyn Disk,
) -> Vec<Place> {
    let mut found: Vec<Place> = Vec::new();
    for kind in CloudKind::ALL {
        if !kind.exists_on(os) {
            continue;
        }
        let mut paths = candidates(kind, os, home, env, disk);
        paths.retain(|(path, _)| disk.is_dir(path));
        paths.dedup_by(|a, b| a.0 == b.0);
        let several = paths.len() > 1;
        if paths.is_empty() {
            found.push(Place {
                kind,
                name: kind.name().to_owned(),
                path: None,
            });
        }
        for (path, account) in paths {
            let name = match account {
                Some(account) if several || kind == CloudKind::GoogleDrive => {
                    format!("{} · {account}", kind.name())
                }
                _ => kind.name().to_owned(),
            };
            found.push(Place {
                kind,
                name,
                path: Some(path),
            });
        }
    }
    found.sort_by_key(|place| place.path.is_none());
    found
}

/// Where a cloud's folder may be, with the account it belongs to when the name says.
fn candidates(
    kind: CloudKind,
    os: Os,
    home: &Path,
    env: &dyn Fn(&str) -> Option<String>,
    disk: &dyn Disk,
) -> Vec<(PathBuf, Option<String>)> {
    // macOS's File Provider clouds: `~/Library/CloudStorage/<Prefix>-<account>`.
    let storage = home.join("Library").join("CloudStorage");
    let in_storage = |prefix: &str| -> Vec<(PathBuf, Option<String>)> {
        disk.names(&storage)
            .into_iter()
            .filter(|name| name == prefix || name.starts_with(&format!("{prefix}-")))
            .map(|name| {
                let account = name
                    .strip_prefix(&format!("{prefix}-"))
                    .map(str::to_owned)
                    .filter(|account| !account.is_empty());
                (storage.join(&name), account)
            })
            .collect()
    };
    let at = |path: PathBuf| vec![(path, None)];
    match (kind, os) {
        (CloudKind::Icloud, Os::Mac) => at(home
            .join("Library")
            .join("Mobile Documents")
            .join("com~apple~CloudDocs")),
        (CloudKind::Icloud, Os::Windows) => at(home.join("iCloudDrive")),
        (CloudKind::GoogleDrive, Os::Mac) => {
            let mut all: Vec<_> = in_storage("GoogleDrive")
                .into_iter()
                .map(|(path, account)| (my_drive(&path, disk), account))
                .collect();
            all.extend(at(home.join("Google Drive")));
            all
        }
        (CloudKind::GoogleDrive, Os::Windows) => {
            // Drive for desktop mounts a drive letter, G: unless it was taken.
            let mut all = Vec::new();
            for letter in ['G', 'H', 'I', 'J'] {
                let root = PathBuf::from(format!("{letter}:\\"));
                for name in ["My Drive", "Мой диск"] {
                    all.push((root.join(name), None));
                }
            }
            all.extend(at(home.join("Google Drive")));
            all
        }
        (CloudKind::Dropbox, Os::Mac) => {
            let mut all = in_storage("Dropbox");
            all.extend(at(home.join("Dropbox")));
            all
        }
        (CloudKind::Dropbox, _) => at(home.join("Dropbox")),
        (CloudKind::Onedrive, Os::Mac) => {
            let mut all = in_storage("OneDrive");
            all.extend(at(home.join("OneDrive")));
            all
        }
        (CloudKind::Onedrive, Os::Windows) => {
            let mut all: Vec<_> = ["OneDrive", "OneDriveConsumer", "OneDriveCommercial"]
                .into_iter()
                .filter_map(env)
                .map(|path| (PathBuf::from(path), None))
                .collect();
            all.extend(at(home.join("OneDrive")));
            all
        }
        (CloudKind::Onedrive, Os::Linux) => at(home.join("OneDrive")),
        (CloudKind::Box, Os::Mac) => {
            let mut all = in_storage("Box");
            all.extend(at(home.join("Box")));
            all
        }
        (CloudKind::Box, _) => at(home.join("Box")),
        (CloudKind::YandexDisk, Os::Mac) => {
            let mut all = in_storage("YandexDisk");
            all.extend(at(home.join("Yandex.Disk.localized")));
            all.extend(at(home.join("Yandex.Disk")));
            all
        }
        (CloudKind::YandexDisk, Os::Windows) => {
            let mut all = at(home.join("YandexDisk"));
            all.extend(at(home.join("Yandex.Disk")));
            all
        }
        (CloudKind::YandexDisk, Os::Linux) => at(home.join("Yandex.Disk")),
        _ => Vec::new(),
    }
}

/// Inside a Google Drive account's folder, the part that is the person's own
/// drive («My Drive», named in the system's language), not shared drives.
fn my_drive(account: &Path, disk: &dyn Disk) -> PathBuf {
    let names = disk.names(account);
    for wanted in ["My Drive", "Мой диск"] {
        if names.iter().any(|name| name == wanted) {
            return account.join(wanted);
        }
    }
    names
        .iter()
        .find(|name| {
            !name.starts_with('.')
                && !matches!(
                    name.as_str(),
                    "Shared drives" | "Other computers" | "Общие диски" | "Компьютеры"
                )
                && disk.is_dir(&account.join(name))
        })
        .map_or_else(|| account.join("My Drive"), |name| account.join(name))
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::*;

    /// A disk of folders only.
    struct FakeDisk(BTreeMap<PathBuf, Vec<String>>);

    impl FakeDisk {
        fn new(folders: &[&str]) -> Self {
            let mut tree: BTreeMap<PathBuf, Vec<String>> = BTreeMap::new();
            for folder in folders {
                let path = PathBuf::from(folder);
                tree.entry(path.clone()).or_default();
                let mut child = path.clone();
                while let Some(parent) = child.parent() {
                    if parent.as_os_str().is_empty() {
                        break;
                    }
                    let name = child.file_name().unwrap().to_string_lossy().into_owned();
                    let names = tree.entry(parent.to_path_buf()).or_default();
                    if !names.contains(&name) {
                        names.push(name);
                    }
                    child = parent.to_path_buf();
                }
            }
            Self(tree)
        }
    }

    impl Disk for FakeDisk {
        fn is_dir(&self, path: &Path) -> bool {
            self.0.contains_key(path)
        }
        fn names(&self, path: &Path) -> Vec<String> {
            let mut names = self.0.get(path).cloned().unwrap_or_default();
            names.sort();
            names
        }
    }

    fn no_env(_: &str) -> Option<String> {
        None
    }

    #[test]
    fn a_mac_with_icloud_and_two_google_accounts() {
        let disk = FakeDisk::new(&[
            "/Users/me/Library/Mobile Documents/com~apple~CloudDocs",
            "/Users/me/Library/CloudStorage/GoogleDrive-a@gmail.com/My Drive",
            "/Users/me/Library/CloudStorage/GoogleDrive-b@work.org/Мой диск",
            "/Users/me/Library/CloudStorage/GoogleDrive-b@work.org/Общие диски",
        ]);
        let places = detect(Os::Mac, Path::new("/Users/me"), &no_env, &disk);
        let found: Vec<_> = places.iter().filter(|p| p.path.is_some()).collect();
        assert_eq!(found.len(), 3);
        assert_eq!(found[0].kind, CloudKind::Icloud);
        assert_eq!(found[1].name, "Google Drive · a@gmail.com");
        assert_eq!(
            found[2].path.as_deref(),
            Some(Path::new(
                "/Users/me/Library/CloudStorage/GoogleDrive-b@work.org/Мой диск"
            ))
        );
        // The rest are named, greyed out, with no path.
        let missing: Vec<_> = places
            .iter()
            .filter(|p| p.path.is_none())
            .map(|p| p.kind)
            .collect();
        assert_eq!(
            missing,
            vec![
                CloudKind::Dropbox,
                CloudKind::Onedrive,
                CloudKind::Box,
                CloudKind::YandexDisk
            ]
        );
    }

    #[test]
    fn a_mac_dropbox_in_cloud_storage_and_yandex_in_home() {
        let disk = FakeDisk::new(&[
            "/Users/me/Library/CloudStorage/Dropbox",
            "/Users/me/Library/CloudStorage/OneDrive-Personal",
            "/Users/me/Yandex.Disk.localized",
        ]);
        let places = detect(Os::Mac, Path::new("/Users/me"), &no_env, &disk);
        let path = |kind| {
            places
                .iter()
                .find(|p| p.kind == kind)
                .and_then(|p| p.path.clone())
        };
        assert_eq!(
            path(CloudKind::Dropbox),
            Some("/Users/me/Library/CloudStorage/Dropbox".into())
        );
        assert_eq!(
            path(CloudKind::Onedrive),
            Some("/Users/me/Library/CloudStorage/OneDrive-Personal".into())
        );
        assert_eq!(
            path(CloudKind::YandexDisk),
            Some("/Users/me/Yandex.Disk.localized".into())
        );
        assert_eq!(path(CloudKind::Icloud), None);
    }

    #[test]
    fn windows_onedrive_from_the_environment() {
        let disk = FakeDisk::new(&["C:/Users/me/OneDrive - Work", "C:/Users/me/Dropbox"]);
        let env = |name: &str| {
            (name == "OneDriveCommercial").then(|| "C:/Users/me/OneDrive - Work".to_owned())
        };
        let places = detect(Os::Windows, Path::new("C:/Users/me"), &env, &disk);
        let found: Vec<_> = places
            .iter()
            .filter_map(|p| p.path.clone().map(|path| (p.kind, path)))
            .collect();
        assert_eq!(
            found,
            vec![
                (CloudKind::Dropbox, "C:/Users/me/Dropbox".into()),
                (CloudKind::Onedrive, "C:/Users/me/OneDrive - Work".into()),
            ]
        );
    }

    #[test]
    fn linux_knows_only_clouds_with_a_linux_app() {
        let disk = FakeDisk::new(&["/home/me/Yandex.Disk"]);
        let places = detect(Os::Linux, Path::new("/home/me"), &no_env, &disk);
        let kinds: Vec<_> = places.iter().map(|p| p.kind).collect();
        assert_eq!(
            kinds,
            vec![
                CloudKind::YandexDisk,
                CloudKind::Dropbox,
                CloudKind::Onedrive
            ]
        );
    }
}
