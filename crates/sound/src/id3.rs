//! ID3v2.3 tags for a saved `.mp3`, and stripping the tags a stream carries.
//!
//! v2.3 rather than v2.4 because every player reads it; text goes as UTF-16
//! with a byte-order mark, which is how v2.3 holds Cyrillic.

use crate::tags::{Tags, clean, year_of};

/// The tag that goes in front of the MP3 frames.
pub fn id3v23(tags: &Tags) -> Vec<u8> {
    let mut frames = Vec::new();
    for (id, value) in [
        (b"TIT2", &tags.title),
        (b"TPE1", &tags.artist),
        (b"TALB", &tags.album),
        (b"TCON", &tags.genre),
    ] {
        if let Some(text) = value.as_deref().and_then(clean) {
            text_frame(&mut frames, id, &text);
        }
    }
    if let Some(year) = tags.year.as_deref().and_then(year_of) {
        text_frame(&mut frames, b"TYER", &year);
    }
    if let Some(comment) = tags.comment.as_deref().and_then(clean) {
        // Encoding, language, an empty description, then the text.
        let mut data = vec![1];
        data.extend_from_slice(b"eng");
        data.extend_from_slice(&utf16(""));
        data.extend_from_slice(&[0, 0]);
        data.extend_from_slice(&utf16(&comment));
        frame(&mut frames, b"COMM", &data);
    }
    if let Some(cover) = &tags.cover {
        // Latin-1 (nothing to encode), the type, «front cover», an empty description.
        let mut data = vec![0];
        data.extend_from_slice(cover.mime().as_bytes());
        data.push(0);
        data.push(3);
        data.push(0);
        data.extend_from_slice(&cover.bytes);
        frame(&mut frames, b"APIC", &data);
    }
    let mut tag = Vec::with_capacity(10 + frames.len());
    tag.extend_from_slice(b"ID3");
    tag.extend_from_slice(&[3, 0, 0]);
    tag.extend_from_slice(&synchsafe(frames.len()));
    tag.extend_from_slice(&frames);
    tag
}

/// The MP3 frames without the ID3v2 tags in front of them. HLS MP3 segments
/// each start with one (their timestamps); a saved file must not carry them
/// in the middle.
pub fn strip_id3(mut data: &[u8]) -> &[u8] {
    while data.len() >= 10 && data.starts_with(b"ID3") {
        let size_bytes = &data[6..10];
        if size_bytes.iter().any(|byte| byte & 0x80 != 0) {
            break;
        }
        let size = size_bytes
            .iter()
            .fold(0usize, |size, &byte| (size << 7) | usize::from(byte));
        let footer = if data[5] & 0x10 != 0 { 10 } else { 0 };
        let whole = 10 + size + footer;
        if whole > data.len() {
            break;
        }
        data = &data[whole..];
    }
    data
}

/// An `.mp3` with its tags replaced: the ID3v2 tags in front and an ID3v1
/// tag at the end go, a fresh v2.3 tag goes in front. The sound itself is
/// left byte for byte as it was.
pub fn retag_mp3(data: &[u8], tags: &Tags) -> Vec<u8> {
    let mut sound = strip_id3(data);
    if sound.len() >= 128 && sound[sound.len() - 128..].starts_with(b"TAG") {
        sound = &sound[..sound.len() - 128];
    }
    let mut out = id3v23(tags);
    out.extend_from_slice(sound);
    out
}

fn text_frame(out: &mut Vec<u8>, id: &[u8; 4], text: &str) {
    let mut data = vec![1];
    data.extend_from_slice(&utf16(text));
    frame(out, id, &data);
}

fn frame(out: &mut Vec<u8>, id: &[u8; 4], data: &[u8]) {
    out.extend_from_slice(id);
    // v2.3 frame sizes are plain big-endian; only the tag's own size is synchsafe.
    out.extend_from_slice(&u32::try_from(data.len()).unwrap_or(u32::MAX).to_be_bytes());
    out.extend_from_slice(&[0, 0]);
    out.extend_from_slice(data);
}

/// UTF-16 little-endian with its byte-order mark.
fn utf16(text: &str) -> Vec<u8> {
    let mut bytes = vec![0xFF, 0xFE];
    for unit in text.encode_utf16() {
        bytes.extend_from_slice(&unit.to_le_bytes());
    }
    bytes
}

/// Seven bits per byte, so the size never looks like an MP3 sync word.
fn synchsafe(size: usize) -> [u8; 4] {
    let size = u32::try_from(size).unwrap_or(u32::MAX).min(0x0FFF_FFFF);
    [
        ((size >> 21) & 0x7F) as u8,
        ((size >> 14) & 0x7F) as u8,
        ((size >> 7) & 0x7F) as u8,
        (size & 0x7F) as u8,
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tags::Cover;

    fn frames(tag: &[u8]) -> Vec<(String, Vec<u8>)> {
        let mut out = Vec::new();
        let mut at = 10;
        while at + 10 <= tag.len() {
            let id = String::from_utf8_lossy(&tag[at..at + 4]).into_owned();
            let size = u32::from_be_bytes(tag[at + 4..at + 8].try_into().unwrap()) as usize;
            out.push((id, tag[at + 10..at + 10 + size].to_vec()));
            at += 10 + size;
        }
        out
    }

    #[test]
    fn writes_text_cover_and_a_synchsafe_size() {
        let tags = Tags {
            title: Some("Вязки".into()),
            artist: Some("Баста".into()),
            year: Some("2019-04-12T00:00:00Z".into()),
            comment: Some("https://soundcloud.com/a/b".into()),
            cover: Cover::sniff(vec![0xFF, 0xD8, 0xFF, 1, 2, 3]),
            ..Tags::default()
        };
        let tag = id3v23(&tags);
        assert_eq!(&tag[..5], b"ID3\x03\x00");
        let size = tag[6..10]
            .iter()
            .fold(0usize, |s, &b| (s << 7) | usize::from(b));
        assert_eq!(size, tag.len() - 10);
        let found = frames(&tag);
        let ids: Vec<&str> = found.iter().map(|(id, _)| id.as_str()).collect();
        assert_eq!(ids, ["TIT2", "TPE1", "TYER", "COMM", "APIC"]);
        let title = &found[0].1;
        assert_eq!(&title[..3], &[1, 0xFF, 0xFE]);
        let units: Vec<u16> = title[3..]
            .chunks(2)
            .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
            .collect();
        assert_eq!(String::from_utf16(&units).unwrap(), "Вязки");
        let year = &found[2].1;
        assert!(year.ends_with(&utf16("2019")[2..]));
        let apic = &found[4].1;
        assert!(apic.starts_with(b"\0image/jpeg\0\x03\0"));
        assert!(apic.ends_with(&[0xFF, 0xD8, 0xFF, 1, 2, 3]));
    }

    #[test]
    fn retags_an_mp3_keeping_its_sound() {
        let sound = [0xFF, 0xFB, 0x90, 0x64, 1, 2, 3];
        let mut file = id3v23(&Tags {
            title: Some("old".into()),
            ..Tags::default()
        });
        file.extend_from_slice(&sound);
        let mut v1 = b"TAG".to_vec();
        v1.resize(128, b' ');
        file.extend_from_slice(&v1);
        let tags = Tags {
            title: Some("Новое".into()),
            ..Tags::default()
        };
        let out = retag_mp3(&file, &tags);
        let fresh = id3v23(&tags);
        assert_eq!(&out[..fresh.len()], &fresh[..]);
        assert_eq!(&out[fresh.len()..], &sound);
        // A file with no tags at all just gains one.
        let bare = retag_mp3(&sound, &tags);
        assert_eq!(&bare[fresh.len()..], &sound);
    }

    #[test]
    fn strips_every_tag_in_front() {
        let first = id3v23(&Tags {
            title: Some("a".into()),
            ..Tags::default()
        });
        let second = id3v23(&Tags::default());
        let mut data = first.clone();
        data.extend_from_slice(&second);
        data.extend_from_slice(&[0xFF, 0xFB, 0x90, 0x64]);
        assert_eq!(strip_id3(&data), &[0xFF, 0xFB, 0x90, 0x64]);
        // Not a tag, or a tag cut short: left alone.
        assert_eq!(strip_id3(&[0xFF, 0xFB]), &[0xFF, 0xFB]);
        assert_eq!(strip_id3(&first[..12]), &first[..12]);
    }
}
