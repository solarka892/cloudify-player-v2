//! The diary's shared files: each computer appends its own plays, one JSON
//! object per line, and keeps a list of the plays taken out of the diary.
//! Reading another computer's file goes on from where it stopped last time,
//! so a long diary is read once, and only new lines after that.

use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// A play's name on every computer: its track and the moment its sound started.
pub type PlayKey = (String, i64);

/// The plays taken out of the diary on one computer.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Gone {
    /// Plays forgotten one by one.
    #[serde(default)]
    pub plays: Vec<PlayKey>,
    /// The whole diary was erased then: every play that started before goes.
    #[serde(default)]
    pub cleared_at: Option<i64>,
}

impl Gone {
    /// Folds another computer's list in.
    pub fn absorb(&mut self, other: &Gone) {
        for play in &other.plays {
            if !self.plays.contains(play) {
                self.plays.push(play.clone());
            }
        }
        self.cleared_at = self.cleared_at.max(other.cleared_at);
    }

    /// Whether a play is to go.
    pub fn covers(&self, track: &str, started_at: i64) -> bool {
        self.cleared_at.is_some_and(|cleared| started_at < cleared)
            || self
                .plays
                .iter()
                .any(|(urn, at)| urn == track && *at == started_at)
    }
}

/// The whole lines added to a file since `offset`, and the offset to go on
/// from next time. A file shorter than `offset` was written anew: it is read
/// from the start. A last line without its end yet waits for next time.
pub fn read_from(path: &Path, offset: u64) -> std::io::Result<(Vec<Value>, u64)> {
    let mut file = std::fs::File::open(path)?;
    let size = file.metadata()?.len();
    let start = if size < offset { 0 } else { offset };
    file.seek(SeekFrom::Start(start))?;
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes)?;
    let Some(end) = bytes.iter().rposition(|byte| *byte == b'\n') else {
        return Ok((Vec::new(), start));
    };
    let lines = bytes[..end]
        .split(|byte| *byte == b'\n')
        .filter(|line| !line.is_empty())
        .filter_map(|line| serde_json::from_slice(line).ok())
        .collect();
    Ok((lines, start + end as u64 + 1))
}

/// Lines to append: each value on its own line.
pub fn to_lines(values: &[Value]) -> Vec<u8> {
    let mut bytes = Vec::new();
    for value in values {
        bytes.extend_from_slice(value.to_string().as_bytes());
        bytes.push(b'\n');
    }
    bytes
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn reads_only_new_whole_lines() {
        let path =
            std::env::temp_dir().join(format!("cloudify-lines-{}.jsonl", std::process::id()));
        std::fs::write(&path, to_lines(&[json!({"a": 1}), json!({"a": 2})])).unwrap();
        let (first, offset) = read_from(&path, 0).unwrap();
        assert_eq!(first.len(), 2);
        // A line half-carried by the cloud waits.
        crate::folder::append(&path, b"{\"a\": 3}\n{\"a\":").unwrap();
        let (second, offset) = read_from(&path, offset).unwrap();
        assert_eq!(second, vec![json!({"a": 3})]);
        crate::folder::append(&path, b" 4}\n").unwrap();
        let (third, offset) = read_from(&path, offset).unwrap();
        assert_eq!(third, vec![json!({"a": 4})]);
        // Written anew, shorter: from the start.
        std::fs::write(&path, to_lines(&[json!({"b": 1})])).unwrap();
        let (fresh, _) = read_from(&path, offset).unwrap();
        assert_eq!(fresh, vec![json!({"b": 1})]);
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn gone_lists_add_up() {
        let mut gone = Gone {
            plays: vec![("soundcloud:tracks:1".into(), 10)],
            cleared_at: None,
        };
        gone.absorb(&Gone {
            plays: vec![
                ("soundcloud:tracks:1".into(), 10),
                ("soundcloud:tracks:2".into(), 20),
            ],
            cleared_at: Some(5),
        });
        assert_eq!(gone.plays.len(), 2);
        assert!(gone.covers("soundcloud:tracks:9", 4));
        assert!(gone.covers("soundcloud:tracks:2", 20));
        assert!(!gone.covers("soundcloud:tracks:2", 21));
    }
}
