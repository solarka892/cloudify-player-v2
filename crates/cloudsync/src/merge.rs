//! Merging what several computers say about the same things.
//!
//! A *collection* (the settings, the Later list, the own files) is a map from
//! a key to an [`Entry`]: the value as last written, or a tombstone (`None`)
//! when it was taken away, with when and on which computer. Two collections
//! merge entry by entry, and the later write wins ("last write wins"); a tie
//! goes to the larger device id, so every computer picks the same winner
//! whatever order it reads the files in.
//!
//! What this computer has now is not stamped by itself: [`reconcile`] compares
//! it with what was agreed at the last sync ([`Known`]) and stamps only what
//! changed since — a new value now, a value that disappeared as a tombstone
//! now. Nothing is ever taken away on this computer unless a tombstone says so.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};

/// One key's state: its value, or a tombstone, and who wrote it when.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Entry {
    /// `None`: taken away.
    pub value: Option<Value>,
    /// Milliseconds since 1970, UTC, on the writing computer's clock.
    pub at: i64,
    pub device: String,
}

impl Entry {
    /// Whether this entry beats `other`: written later, or at the same moment by a larger device id.
    pub fn beats(&self, other: &Entry) -> bool {
        (self.at, &self.device) > (other.at, &other.device)
    }
}

/// A whole collection, as one computer knows it.
pub type Collection = BTreeMap<String, Entry>;

/// Folds `other` into `into`, entry by entry, the later write winning.
pub fn merge_into(into: &mut Collection, other: &Collection) {
    for (key, entry) in other {
        match into.get(key) {
            Some(kept) if !entry.beats(kept) => {}
            _ => {
                into.insert(key.clone(), entry.clone());
            }
        }
    }
}

/// Every collection merged into one.
pub fn merge_all<'a>(collections: impl IntoIterator<Item = &'a Collection>) -> Collection {
    let mut merged = Collection::new();
    for collection in collections {
        merge_into(&mut merged, collection);
    }
    merged
}

/// What was agreed about one key at the last sync: the winning entry's
/// stamp, and a short fingerprint of its value (`None`: a tombstone).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct KnownEntry {
    pub print: Option<String>,
    pub at: i64,
    pub device: String,
}

/// Everything agreed about one collection at the last sync.
pub type Known = BTreeMap<String, KnownEntry>;

/// A short, stable fingerprint of a value.
pub fn fingerprint(value: &Value) -> String {
    let digest = Sha256::digest(value.to_string().as_bytes());
    digest[..12]
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

/// A change this computer should make so it matches the merged collection.
#[derive(Debug, Clone, PartialEq)]
pub enum Change {
    /// Write this value under this key (new, or newer than the one here).
    Set(String, Value),
    /// Take this key away: another computer did.
    Remove(String),
}

impl Change {
    pub fn key(&self) -> &str {
        match self {
            Self::Set(key, _) | Self::Remove(key) => key,
        }
    }
}

/// What a sync of one collection comes to.
#[derive(Debug, Clone, PartialEq)]
pub struct Outcome {
    /// The collection as every computer should come to know it: written to the shared folder.
    pub merged: Collection,
    /// What to change here.
    pub changes: Vec<Change>,
    /// What is agreed now, to keep for the next sync. A change that could not
    /// be made here should be [`Outcome::undo`]ne, so it is tried again.
    pub known: Known,
}

impl Outcome {
    /// Forgets that `key` was agreed, keeping what was known before: a change that
    /// failed here is then tried again next time, and nothing here is mistaken for an edit.
    pub fn undo(&mut self, key: &str, before: Option<&Known>) {
        match before.and_then(|known| known.get(key)) {
            Some(entry) => {
                self.known.insert(key.to_owned(), entry.clone());
            }
            None => {
                self.known.remove(key);
            }
        }
    }
}

/// Brings this computer and the shared folder together for one collection.
///
/// - `local`: every key this computer has now, with its value;
/// - `known`: what was agreed at the last sync; `None` the first time (just
///   connected) — then what this computer has loses to what is already in the
///   folder under the same key, so a new computer takes the settings it finds
///   instead of pushing its defaults over them;
/// - `remote`: the collections the other computers wrote (and this one's own, from before);
/// - `device`, `now`: this computer and its clock.
pub fn reconcile(
    local: &BTreeMap<String, Value>,
    known: Option<&Known>,
    remote: &[Collection],
    device: &str,
    now: i64,
) -> Outcome {
    let base = merge_all(remote);
    let mut here = Collection::new();
    for (key, value) in local {
        let print = fingerprint(value);
        let agreed = known.and_then(|known| known.get(key));
        let entry = match agreed {
            // Unchanged since the last sync: it keeps the stamp it had.
            Some(agreed) if agreed.print.as_deref() == Some(print.as_str()) => Entry {
                value: Some(value.clone()),
                at: agreed.at,
                device: agreed.device.clone(),
            },
            // Changed here since, or new here: written now. On a first sync, only what
            // the folder does not have yet counts as new.
            _ => {
                let at = if known.is_none() && base.contains_key(key) {
                    0
                } else {
                    now.max(agreed.map_or(0, |agreed| agreed.at + 1))
                };
                Entry {
                    value: Some(value.clone()),
                    at,
                    device: device.to_owned(),
                }
            }
        };
        here.insert(key.clone(), entry);
    }
    // What was here at the last sync and is gone now was taken away here.
    if let Some(known) = known {
        for (key, agreed) in known {
            if local.contains_key(key) {
                continue;
            }
            let entry = if agreed.print.is_some() {
                Entry {
                    value: None,
                    at: now.max(agreed.at + 1),
                    device: device.to_owned(),
                }
            } else {
                Entry {
                    value: None,
                    at: agreed.at,
                    device: agreed.device.clone(),
                }
            };
            here.insert(key.clone(), entry);
        }
    }

    let mut merged = base;
    merge_into(&mut merged, &here);

    let mut changes = Vec::new();
    let mut agreed = Known::new();
    for (key, entry) in &merged {
        let print = entry.value.as_ref().map(fingerprint);
        match (&entry.value, local.get(key)) {
            (Some(_), Some(mine)) if print.as_deref() == Some(fingerprint(mine).as_str()) => {}
            (Some(value), _) => changes.push(Change::Set(key.clone(), value.clone())),
            (None, Some(_)) => changes.push(Change::Remove(key.clone())),
            (None, None) => {}
        }
        agreed.insert(
            key.clone(),
            KnownEntry {
                print,
                at: entry.at,
                device: entry.device.clone(),
            },
        );
    }
    Outcome {
        merged,
        changes,
        known: agreed,
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn entry(value: Option<Value>, at: i64, device: &str) -> Entry {
        Entry {
            value,
            at,
            device: device.into(),
        }
    }

    fn map(pairs: &[(&str, Value)]) -> BTreeMap<String, Value> {
        pairs
            .iter()
            .map(|(key, value)| ((*key).to_owned(), value.clone()))
            .collect()
    }

    fn collection(pairs: &[(&str, Entry)]) -> Collection {
        pairs
            .iter()
            .map(|(key, entry)| ((*key).to_owned(), entry.clone()))
            .collect()
    }

    #[test]
    fn the_later_write_wins_whatever_the_order() {
        let a = collection(&[("theme", entry(Some(json!("dark")), 10, "a"))]);
        let b = collection(&[("theme", entry(Some(json!("light")), 20, "b"))]);
        assert_eq!(merge_all([&a, &b]), merge_all([&b, &a]));
        assert_eq!(merge_all([&a, &b])["theme"].value, Some(json!("light")));
    }

    #[test]
    fn a_tie_goes_to_the_larger_device_on_every_computer() {
        let a = collection(&[("k", entry(Some(json!(1)), 5, "a"))]);
        let b = collection(&[("k", entry(Some(json!(2)), 5, "b"))]);
        assert_eq!(merge_all([&a, &b])["k"].device, "b");
        assert_eq!(merge_all([&b, &a])["k"].device, "b");
    }

    #[test]
    fn a_first_sync_takes_what_the_folder_has_and_adds_what_it_lacks() {
        let remote = collection(&[("theme", entry(Some(json!("light")), 100, "a"))]);
        let local = map(&[("theme", json!("dark")), ("lang", json!("en"))]);
        let out = reconcile(&local, None, &[remote], "b", 1_000);
        assert_eq!(out.merged["theme"].value, Some(json!("light")));
        assert_eq!(out.merged["lang"].at, 1_000);
        assert_eq!(
            out.changes,
            vec![Change::Set("theme".into(), json!("light"))]
        );
    }

    #[test]
    fn an_edit_here_beats_an_older_one_there() {
        let remote = collection(&[("theme", entry(Some(json!("light")), 100, "a"))]);
        let first = reconcile(&map(&[]), None, std::slice::from_ref(&remote), "b", 200);
        // Took «light»; then changed it here.
        let local = map(&[("theme", json!("dark"))]);
        let out = reconcile(&local, Some(&first.known), &[remote], "b", 300);
        assert_eq!(out.merged["theme"].value, Some(json!("dark")));
        assert_eq!(out.merged["theme"].at, 300);
        assert!(out.changes.is_empty());
    }

    #[test]
    fn an_unchanged_value_keeps_its_stamp_and_a_newer_one_there_wins() {
        let remote = collection(&[("theme", entry(Some(json!("light")), 100, "a"))]);
        let first = reconcile(&map(&[]), None, std::slice::from_ref(&remote), "b", 200);
        let newer = collection(&[("theme", entry(Some(json!("sepia")), 400, "a"))]);
        let local = map(&[("theme", json!("light"))]);
        let out = reconcile(&local, Some(&first.known), &[newer], "b", 500);
        assert_eq!(
            out.changes,
            vec![Change::Set("theme".into(), json!("sepia"))]
        );
    }

    #[test]
    fn taking_away_here_leaves_a_tombstone_and_there_it_removes() {
        let local = map(&[("1", json!({"t": 1})), ("2", json!({"t": 2}))]);
        let first = reconcile(&local, None, &[], "a", 100);
        let after = reconcile(
            &map(&[("2", json!({"t": 2}))]),
            Some(&first.known),
            std::slice::from_ref(&first.merged),
            "a",
            200,
        );
        assert_eq!(after.merged["1"].value, None);
        assert_eq!(after.merged["1"].at, 200);
        // The other computer, which had both, takes it away too.
        let other_known =
            reconcile(&local, None, std::slice::from_ref(&first.merged), "b", 150).known;
        let there = reconcile(&local, Some(&other_known), &[after.merged], "b", 300);
        assert_eq!(there.changes, vec![Change::Remove("1".into())]);
    }

    #[test]
    fn nothing_goes_without_a_tombstone() {
        // A key the folder never had (its file not synced yet) is not taken away here.
        let local = map(&[("1", json!(1))]);
        let first = reconcile(&local, None, &[], "a", 100);
        let out = reconcile(&local, Some(&first.known), &[], "a", 200);
        assert!(out.changes.is_empty());
        assert_eq!(out.merged["1"].value, Some(json!(1)));
    }

    #[test]
    fn a_change_that_failed_is_tried_again() {
        let remote = collection(&[("song", entry(Some(json!("v1")), 100, "a"))]);
        let mut out = reconcile(
            &map(&[]),
            Some(&Known::new()),
            std::slice::from_ref(&remote),
            "b",
            200,
        );
        assert_eq!(out.changes.len(), 1);
        out.undo("song", Some(&Known::new()));
        let again = reconcile(&map(&[]), Some(&out.known), &[remote], "b", 300);
        assert_eq!(again.changes, vec![Change::Set("song".into(), json!("v1"))]);
    }

    #[test]
    fn a_readd_after_a_tombstone_wins() {
        let gone = collection(&[("k", entry(None, 100, "a"))]);
        let first = reconcile(&map(&[]), None, std::slice::from_ref(&gone), "b", 150);
        let out = reconcile(
            &map(&[("k", json!(1))]),
            Some(&first.known),
            &[gone],
            "b",
            200,
        );
        assert_eq!(out.merged["k"].value, Some(json!(1)));
        assert!(out.changes.is_empty());
    }

    #[test]
    fn a_clock_behind_still_counts_an_edit_as_newer_than_what_it_knew() {
        let remote = collection(&[("k", entry(Some(json!(1)), 1_000, "a"))]);
        let first = reconcile(&map(&[]), None, std::slice::from_ref(&remote), "b", 50);
        let out = reconcile(
            &map(&[("k", json!(2))]),
            Some(&first.known),
            &[remote],
            "b",
            60,
        );
        assert_eq!(out.merged["k"].value, Some(json!(2)));
        assert_eq!(out.merged["k"].at, 1_001);
    }
}
