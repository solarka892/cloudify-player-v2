//! Which names belong to the layout, and whose a file is. Every name that
//! comes from Drive passes through here before it becomes a local path, so
//! a remote name can never lead out of the mirror (`..`, `/`, `\`).

/// The endings of a device's own files, longest first.
const OWN_ENDINGS: [&str; 3] = [".gone.json", ".jsonl", ".json"];

fn safe_char(c: char) -> bool {
    c.is_ascii_alphanumeric() || matches!(c, '-' | '_')
}

/// A device id: 1–80 letters, digits, `-` and `_` (what `cloudsync` keeps of a name).
pub fn valid_device(device: &str) -> bool {
    !device.is_empty() && device.len() <= 80 && device.chars().all(safe_char)
}

/// A folder of `Cloudify/`: letters, digits, `-` and `_` only.
pub(crate) fn valid_folder(name: &str) -> bool {
    !name.is_empty() && name.len() <= 100 && name.chars().all(safe_char)
}

/// A blob: `<hash>` or `<hash>.<ext>`, no dot-files, nothing that leads out.
pub(crate) fn valid_blob(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 200
        && !name.starts_with('.')
        && !name.ends_with('.')
        && !name.contains("..")
        && name.chars().all(|c| safe_char(c) || c == '.')
}

/// Whose a collection or diary file is (`phone.json`, `phone.jsonl`,
/// `phone.gone.json` → `phone`); `None` for names outside the layout.
pub(crate) fn owner(name: &str) -> Option<&str> {
    let stem = OWN_ENDINGS
        .iter()
        .find_map(|ending| name.strip_suffix(ending))?;
    valid_device(stem).then_some(stem)
}

/// Whether a file of a folder other than `blobs` is this device's own.
pub fn is_own_file(name: &str, device: &str) -> bool {
    owner(name) == Some(device)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn owners_come_from_the_known_endings() {
        assert_eq!(owner("phone.json"), Some("phone"));
        assert_eq!(owner("phone.jsonl"), Some("phone"));
        assert_eq!(owner("phone.gone.json"), Some("phone"));
        assert_eq!(owner("notes.txt"), None);
        assert_eq!(owner(".phone.json.part"), None);
        assert_eq!(owner("../phone.json"), None);
        assert_eq!(owner("a/phone.json"), None);
        assert_eq!(owner("a\\phone.json"), None);
        assert!(is_own_file("phone.gone.json", "phone"));
        assert!(!is_own_file("mac.json", "phone"));
    }

    #[test]
    fn names_that_lead_out_are_refused() {
        for bad in [
            "..", ".", "", "../x", "a/b", "a\\b", ".hidden", "a..b", "x.",
        ] {
            assert!(!valid_blob(bad), "{bad}");
            assert!(!valid_folder(bad), "{bad}");
        }
        assert!(valid_blob("abc123.mp3"));
        assert!(valid_blob("abc123"));
        assert!(valid_folder("later-123"));
        assert!(!valid_device("a b"));
        assert!(!valid_device("../x"));
        assert!(valid_device("phone_1-a"));
    }
}
