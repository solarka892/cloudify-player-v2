//! Safari's cookies: one `Cookies.binarycookies` file, which macOS shows to
//! other apps only once they have Full Disk Access.
//!
//! The layout: the magic `cook`, the number of pages and each page's size
//! (big-endian u32), then the pages one after another. A page starts with
//! `00 00 01 00`, then its number of cookies and each cookie's offset from
//! the page start (little-endian u32). A cookie record starts with its size;
//! at 16, 20, 24 and 28 are the offsets (from the record start) of its domain,
//! name, path and value, NUL-terminated strings; at 40 and 48 its expiry and
//! creation times (little-endian f64, seconds since 2001-01-01). Whatever
//! follows the pages (a checksum, a property list) is not needed here.

use std::fs;
use std::path::Path;

use super::{Found, ReadError};
use crate::signin::{COOKIE, is_soundcloud};

/// Seconds from 1970-01-01 to 2001-01-01, where Apple's clock starts.
const APPLE_EPOCH: f64 = 978_307_200.0;
const PAGE_START: [u8; 4] = [0, 0, 1, 0];
/// The fixed part of a record, before its strings.
const RECORD_HEAD: usize = 56;

/// SoundCloud session cookies in Safari's cookie file, in no particular order.
pub fn read(file: &Path) -> Result<Vec<Found>, ReadError> {
    parse(&fs::read(file)?)
}

pub fn parse(bytes: &[u8]) -> Result<Vec<Found>, ReadError> {
    if bytes.get(..4) != Some(b"cook".as_slice()) {
        return Err(damaged("not a Safari cookie file"));
    }
    let pages = be_u32(bytes, 4).ok_or_else(|| damaged("no page count"))? as usize;
    let mut start = pages
        .checked_mul(4)
        .and_then(|sizes| sizes.checked_add(8))
        .filter(|&end| end <= bytes.len())
        .ok_or_else(|| damaged("more pages than the file holds"))?;
    let mut found = Vec::new();
    for page in 0..pages {
        let size = be_u32(bytes, 8 + page * 4).ok_or_else(|| damaged("a page size is cut off"))?;
        let end = start
            .checked_add(size as usize)
            .filter(|&end| end <= bytes.len())
            .ok_or_else(|| damaged("a page runs past the end of the file"))?;
        read_page(&bytes[start..end], &mut found)?;
        start = end;
    }
    Ok(found)
}

fn read_page(page: &[u8], found: &mut Vec<Found>) -> Result<(), ReadError> {
    if page.get(..4) != Some(PAGE_START.as_slice()) {
        return Err(damaged("a page does not start like one"));
    }
    let count = le_u32(page, 4).ok_or_else(|| damaged("a page has no cookie count"))? as usize;
    for index in 0..count {
        let Some(offset) = le_u32(page, 8 + index * 4) else {
            return Err(damaged("a page's cookie list is cut off"));
        };
        // One unreadable cookie is skipped; the rest of the page is still good.
        if let Some(cookie) = session_cookie(page, offset as usize) {
            found.push(cookie);
        }
    }
    Ok(())
}

/// The record at `offset`, if it is soundcloud.com's `oauth_token`.
fn session_cookie(page: &[u8], offset: usize) -> Option<Found> {
    let size = le_u32(page, offset)? as usize;
    if size < RECORD_HEAD {
        return None;
    }
    let record = page.get(offset..offset.checked_add(size)?)?;
    let text = |at: usize| string(record, le_u32(record, at)? as usize);
    let (domain, name, value) = (text(16)?, text(20)?, text(28)?);
    if name != COOKIE || !is_soundcloud(domain) || value.trim().is_empty() {
        return None;
    }
    let created = le_f64(record, 48).filter(|time| time.is_finite())?;
    Some(Found {
        value: value.to_owned(),
        created: created + APPLE_EPOCH,
    })
}

/// The NUL-terminated string at `at`, which must end inside the record.
fn string(record: &[u8], at: usize) -> Option<&str> {
    let rest = record.get(at..)?;
    let end = rest.iter().position(|&byte| byte == 0)?;
    std::str::from_utf8(&rest[..end]).ok()
}

fn be_u32(bytes: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_be_bytes(
        bytes.get(at..at.checked_add(4)?)?.try_into().ok()?,
    ))
}

fn le_u32(bytes: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(
        bytes.get(at..at.checked_add(4)?)?.try_into().ok()?,
    ))
}

fn le_f64(bytes: &[u8], at: usize) -> Option<f64> {
    Some(f64::from_le_bytes(
        bytes.get(at..at.checked_add(8)?)?.try_into().ok()?,
    ))
}

fn damaged(what: &str) -> ReadError {
    ReadError::Damaged(format!("Cookies.binarycookies: {what}"))
}

#[cfg(test)]
pub(super) mod tests {
    use super::*;

    /// One cookie as the file stores it: domain, name, value, created (Unix seconds).
    pub type Cookie<'a> = (&'a str, &'a str, &'a str, f64);

    fn record((domain, name, value, created): Cookie<'_>) -> Vec<u8> {
        let mut strings = Vec::new();
        let mut at = |text: &str| {
            let offset = RECORD_HEAD + strings.len();
            strings.extend_from_slice(text.as_bytes());
            strings.push(0);
            offset as u32
        };
        let (domain, name, path, value) = (at(domain), at(name), at("/"), at(value));
        let mut out = Vec::new();
        out.extend_from_slice(&((RECORD_HEAD + strings.len()) as u32).to_le_bytes());
        out.extend_from_slice(&0u32.to_le_bytes());
        out.extend_from_slice(&5u32.to_le_bytes()); // secure + HttpOnly
        out.extend_from_slice(&0u32.to_le_bytes());
        for offset in [domain, name, path, value] {
            out.extend_from_slice(&offset.to_le_bytes());
        }
        out.extend_from_slice(&[0; 8]);
        out.extend_from_slice(&(created - APPLE_EPOCH + 31_536_000.0).to_le_bytes()); // expiry
        out.extend_from_slice(&(created - APPLE_EPOCH).to_le_bytes());
        out.extend_from_slice(&strings);
        out
    }

    fn page(cookies: &[Cookie<'_>]) -> Vec<u8> {
        let records: Vec<Vec<u8>> = cookies.iter().copied().map(record).collect();
        let mut out = PAGE_START.to_vec();
        out.extend_from_slice(&(records.len() as u32).to_le_bytes());
        let mut offset = 4 + 4 + 4 * records.len() + 4;
        for record in &records {
            out.extend_from_slice(&(offset as u32).to_le_bytes());
            offset += record.len();
        }
        out.extend_from_slice(&[0; 4]);
        for record in records {
            out.extend_from_slice(&record);
        }
        out
    }

    /// A `Cookies.binarycookies` with these pages, and the tail a real file carries.
    pub fn file(pages: &[&[Cookie<'_>]]) -> Vec<u8> {
        let pages: Vec<Vec<u8>> = pages.iter().map(|cookies| page(cookies)).collect();
        let mut out = b"cook".to_vec();
        out.extend_from_slice(&(pages.len() as u32).to_be_bytes());
        for page in &pages {
            out.extend_from_slice(&(page.len() as u32).to_be_bytes());
        }
        for page in pages {
            out.extend_from_slice(&page);
        }
        out.extend_from_slice(&[0, 0, 0, 42, 7, 23, 32, 5, 0, 0, 0, 75]);
        out
    }

    fn values(found: Vec<Found>) -> Vec<(String, i64)> {
        found
            .into_iter()
            .map(|f| (f.value, f.created.round() as i64))
            .collect()
    }

    #[test]
    fn finds_soundclouds_session_across_pages() {
        let bytes = file(&[
            &[
                (".soundcloud.com", "oauth_token", "2-1-a", 1_700_000_000.0),
                (".soundcloud.com", "sc_anonymous_id", "x", 1_700_000_001.0),
            ],
            &[
                (
                    "evilsoundcloud.com",
                    "oauth_token",
                    "2-1-evil",
                    1_700_000_002.0,
                ),
                ("m.soundcloud.com", "oauth_token", "2-1-b", 1_700_000_003.0),
                (".soundcloud.com", "oauth_token", " ", 1_700_000_004.0),
            ],
        ]);
        assert_eq!(
            values(parse(&bytes).unwrap()),
            [
                ("2-1-a".to_owned(), 1_700_000_000),
                ("2-1-b".to_owned(), 1_700_000_003)
            ]
        );
    }

    #[test]
    fn an_empty_file_of_cookies_has_none() {
        assert!(parse(&file(&[])).unwrap().is_empty());
        assert!(parse(&file(&[&[]])).unwrap().is_empty());
    }

    #[test]
    fn damage_is_an_error_never_a_panic() {
        let good = file(&[&[(".soundcloud.com", "oauth_token", "2-1-a", 1.0e9)]]);
        assert!(matches!(parse(b"nope"), Err(ReadError::Damaged(_))));
        assert!(matches!(parse(b""), Err(ReadError::Damaged(_))));
        // Every cut of a good file either reads or says it is damaged.
        for end in 0..good.len() {
            let _ = parse(&good[..end]);
        }
        // A page count far beyond the file.
        let mut huge = good.clone();
        huge[4..8].copy_from_slice(&u32::MAX.to_be_bytes());
        assert!(matches!(parse(&huge), Err(ReadError::Damaged(_))));
        // A cookie offset pointing outside its page is skipped, not followed.
        let mut wild = good.clone();
        let first_offset = 8 + 4 + 4 + 4; // header, one page size, page start, count
        wild[first_offset..first_offset + 4].copy_from_slice(&9999u32.to_le_bytes());
        assert!(parse(&wild).unwrap().is_empty());
        // Flipping every byte one at a time never panics.
        for at in 0..good.len() {
            let mut bent = good.clone();
            bent[at] ^= 0xff;
            let _ = parse(&bent);
        }
    }
}
