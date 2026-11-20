//! What a saved file says about itself: title, artist, cover…

/// The tags written into a saved track.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Tags {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    /// The year, four digits.
    pub year: Option<String>,
    pub genre: Option<String>,
    /// Where it came from (the track's link).
    pub comment: Option<String>,
    pub cover: Option<Cover>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Cover {
    pub kind: CoverKind,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CoverKind {
    Jpeg,
    Png,
}

impl Cover {
    /// A cover, if the bytes are a JPEG or a PNG.
    pub fn sniff(bytes: Vec<u8>) -> Option<Self> {
        let kind = if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
            CoverKind::Jpeg
        } else if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
            CoverKind::Png
        } else {
            return None;
        };
        Some(Self { kind, bytes })
    }

    pub fn mime(&self) -> &'static str {
        match self.kind {
            CoverKind::Jpeg => "image/jpeg",
            CoverKind::Png => "image/png",
        }
    }
}

/// Text fit for a tag: no control characters, not absurdly long.
pub(crate) fn clean(text: &str) -> Option<String> {
    let cleaned: String = text
        .chars()
        .filter(|c| !c.is_control())
        .take(1000)
        .collect();
    let trimmed = cleaned.trim();
    (!trimmed.is_empty()).then(|| trimmed.to_owned())
}

/// The four-digit year at the start of a date (`2019-04-12T10:22:33Z`).
pub fn year_of(date: &str) -> Option<String> {
    let year: String = date.chars().take(4).collect();
    (year.len() == 4 && year.chars().all(|c| c.is_ascii_digit())).then_some(year)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sniffs_covers() {
        assert_eq!(
            Cover::sniff(vec![0xFF, 0xD8, 0xFF, 0xE0]).map(|c| c.kind),
            Some(CoverKind::Jpeg)
        );
        assert_eq!(
            Cover::sniff(b"\x89PNG\r\n\x1a\nrest".to_vec()).map(|c| c.kind),
            Some(CoverKind::Png)
        );
        assert_eq!(Cover::sniff(b"<html>".to_vec()), None);
    }

    #[test]
    fn cleans_text_and_reads_years() {
        assert_eq!(clean("  Вязки\u{0007} \n"), Some("Вязки".to_owned()));
        assert_eq!(clean(" \t"), None);
        assert_eq!(year_of("2019-04-12T10:22:33Z").as_deref(), Some("2019"));
        assert_eq!(year_of("19"), None);
        assert_eq!(year_of("abcd-01"), None);
    }
}
