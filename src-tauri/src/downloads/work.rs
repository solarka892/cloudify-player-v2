//! One download's work folder (`downloads/.work/<track id>/`): the audio so
//! far, where it stopped, and for MP4 the sample table, so a pause, a lost
//! network or a quit leaves something to go on from.
//!
//! - `audio.part`: the audio bytes received so far (MP4 samples, MP3 frames,
//!   or the progressive file itself);
//! - `table.bin`: the MP4 sample table, appended one chunk at a time;
//! - `progress.json`: how far it got, written after every whole piece, so
//!   anything after it in the other two files is a cut-off piece and is dropped.

use std::fs::{self, File, OpenOptions};
use std::io::{self, BufReader, Read, Write};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use sound::SampleTable;

/// How the track is being saved; a change (another encoding) starts over.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Shape {
    /// HLS with fMP4 segments (AAC), saved as `.m4a`.
    Fmp4,
    /// HLS with raw MP3 segments, saved as `.mp3`.
    Mp3Segments,
    /// One progressive MP3 file, saved as `.mp3`.
    Progressive,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    pub shape: Shape,
    pub mime: String,
    pub pieces_done: usize,
    pub pieces_total: usize,
    pub bytes_done: u64,
    pub bytes_total: Option<u64>,
    /// MP4 only: how many whole chunks `table.bin` holds.
    pub chunks: usize,
}

impl Progress {
    pub fn new(shape: Shape, mime: &str) -> Self {
        Self {
            shape,
            mime: mime.to_owned(),
            pieces_done: 0,
            pieces_total: 0,
            bytes_done: 0,
            bytes_total: None,
            chunks: 0,
        }
    }

    /// 0…1.
    pub fn fraction(&self) -> f64 {
        let fraction = match self.shape {
            Shape::Progressive => match self.bytes_total {
                Some(total) if total > 0 => self.bytes_done as f64 / total as f64,
                _ => 0.0,
            },
            _ if self.pieces_total > 0 => self.pieces_done as f64 / self.pieces_total as f64,
            _ => 0.0,
        };
        fraction.clamp(0.0, 1.0)
    }
}

pub struct Work {
    folder: PathBuf,
}

impl Work {
    pub fn at(folder: PathBuf) -> Self {
        Self { folder }
    }

    pub fn audio_path(&self) -> PathBuf {
        self.folder.join("audio.part")
    }

    fn table_path(&self) -> PathBuf {
        self.folder.join("table.bin")
    }

    fn progress_path(&self) -> PathBuf {
        self.folder.join("progress.json")
    }

    /// Where the last run stopped, if it left anything readable.
    pub fn progress(&self) -> Option<Progress> {
        let text = fs::read(self.progress_path()).ok()?;
        serde_json::from_slice(&text).ok()
    }

    /// Starts over: an empty folder.
    pub fn reset(&self) -> io::Result<()> {
        self.remove();
        fs::create_dir_all(&self.folder)
    }

    /// Makes sure the folder is there.
    pub fn ensure(&self) -> io::Result<()> {
        fs::create_dir_all(&self.folder)
    }

    pub fn remove(&self) {
        let _ = fs::remove_dir_all(&self.folder);
    }

    /// Written whole or not at all, after the piece it counts is on disk.
    pub fn save_progress(&self, progress: &Progress) -> io::Result<()> {
        let text = serde_json::to_vec(progress).map_err(io::Error::other)?;
        let fresh = self.folder.join("progress.json.new");
        fs::write(&fresh, text)?;
        fs::rename(fresh, self.progress_path())
    }

    /// The audio file cut back to `len` bytes (a piece cut off by a quit
    /// goes), open for appending.
    pub fn audio_from(&self, len: u64) -> io::Result<File> {
        let file = OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(self.audio_path())?;
        if file.metadata()?.len() != len {
            file.set_len(len)?;
        }
        let mut file = file;
        io::Seek::seek(&mut file, io::SeekFrom::Start(len))?;
        Ok(file)
    }

    /// Adds the chunks the table gained since it held `chunks_before` chunks.
    pub fn append_table(&self, table: &SampleTable, chunks_before: usize) -> io::Result<()> {
        let mut bytes = Vec::new();
        let mut sample = table.chunks[..chunks_before]
            .iter()
            .map(|(count, _)| *count as usize)
            .sum::<usize>();
        for (count, offset) in &table.chunks[chunks_before..] {
            bytes.push(b'C');
            bytes.extend_from_slice(&count.to_be_bytes());
            bytes.extend_from_slice(&offset.to_be_bytes());
            for index in sample..sample + *count as usize {
                bytes.extend_from_slice(&table.sizes[index].to_be_bytes());
                bytes.extend_from_slice(&table.durations[index].to_be_bytes());
            }
            sample += *count as usize;
        }
        let mut file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(self.table_path())?;
        file.write_all(&bytes)?;
        file.flush()
    }

    /// The table as far as `progress.json` vouches for it (`chunks` whole
    /// chunks); `None` when the file holds fewer.
    pub fn read_table(&self, chunks: usize) -> io::Result<Option<SampleTable>> {
        let mut table = SampleTable::default();
        if chunks == 0 {
            // Nothing was vouched for: start the file over too.
            let _ = fs::remove_file(self.table_path());
            return Ok(Some(table));
        }
        let mut reader = BufReader::new(File::open(self.table_path())?);
        let mut kept_len = 0u64;
        for _ in 0..chunks {
            let mut head = [0u8; 13];
            if reader.read_exact(&mut head).is_err() || head[0] != b'C' {
                return Ok(None);
            }
            let count = u32::from_be_bytes([head[1], head[2], head[3], head[4]]);
            let offset = u64::from_be_bytes(head[5..13].try_into().unwrap_or_default());
            let mut entries = vec![0u8; count as usize * 8];
            if reader.read_exact(&mut entries).is_err() {
                return Ok(None);
            }
            for entry in entries.as_chunks::<8>().0 {
                let size = u32::from_be_bytes([entry[0], entry[1], entry[2], entry[3]]);
                let duration = u32::from_be_bytes([entry[4], entry[5], entry[6], entry[7]]);
                table.sizes.push(size);
                table.durations.push(duration);
                table.data_len += u64::from(size);
            }
            table.chunks.push((count, offset));
            kept_len += 13 + u64::from(count) * 8;
        }
        // Anything after the vouched-for chunks was cut off; let it go.
        let file = OpenOptions::new().write(true).open(self.table_path())?;
        file.set_len(kept_len)?;
        Ok(Some(table))
    }
}

/// Writes the finished file: `head`, then the work's audio from byte `skip`.
/// Next to the target first, then renamed over it, so a quit midway leaves
/// no half file under the real name.
pub fn write_final(target: &Path, head: &[u8], audio: &Path, skip: u64) -> io::Result<u64> {
    let fresh = target.with_extension("saving");
    {
        let mut out = File::create(&fresh)?;
        out.write_all(head)?;
        let mut source = File::open(audio)?;
        io::Seek::seek(&mut source, io::SeekFrom::Start(skip))?;
        io::copy(&mut source, &mut out)?;
        out.sync_all()?;
    }
    fs::rename(&fresh, target)?;
    Ok(fs::metadata(target)?.len())
}

/// How many bytes of ID3v2 tags a progressive MP3 starts with.
pub fn leading_id3_len(path: &Path) -> io::Result<u64> {
    let mut file = File::open(path)?;
    let mut skipped = 0u64;
    loop {
        let mut head = [0u8; 10];
        io::Seek::seek(&mut file, io::SeekFrom::Start(skipped))?;
        if file.read_exact(&mut head).is_err() || &head[..3] != b"ID3" {
            return Ok(skipped);
        }
        if head[6..10].iter().any(|byte| byte & 0x80 != 0) {
            return Ok(skipped);
        }
        let size = head[6..10]
            .iter()
            .fold(0u64, |size, &byte| (size << 7) | u64::from(byte));
        let footer = if head[5] & 0x10 != 0 { 10 } else { 0 };
        skipped += 10 + size + footer;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str) -> PathBuf {
        let folder = std::env::temp_dir().join(format!(
            "cloudify-work-{name}-{}-{:?}",
            std::process::id(),
            std::thread::current().id()
        ));
        let _ = fs::remove_dir_all(&folder);
        folder
    }

    #[test]
    fn the_table_survives_a_cut_off_chunk() {
        let work = Work::at(temp("table"));
        work.reset().unwrap();
        let mut table = SampleTable {
            sizes: vec![5, 6, 7],
            durations: vec![1024; 3],
            chunks: vec![(2, 0), (1, 11)],
            data_len: 18,
        };
        work.append_table(&table, 0).unwrap();
        // A third chunk is written, but progress never vouched for it.
        table.sizes.push(8);
        table.durations.push(1024);
        table.chunks.push((1, 18));
        table.data_len = 26;
        work.append_table(&table, 2).unwrap();
        let read = work.read_table(2).unwrap().unwrap();
        assert_eq!(read.sizes, [5, 6, 7]);
        assert_eq!(read.chunks, [(2, 0), (1, 11)]);
        assert_eq!(read.data_len, 18);
        // The cut-off chunk is gone from the file too.
        assert_eq!(work.read_table(3).unwrap(), None);
        assert!(work.read_table(0).unwrap().unwrap().sizes.is_empty());
        work.remove();
    }

    #[test]
    fn audio_is_cut_back_to_what_was_vouched_for() {
        let work = Work::at(temp("audio"));
        work.reset().unwrap();
        {
            let mut audio = work.audio_from(0).unwrap();
            audio.write_all(b"0123456789").unwrap();
        }
        let mut audio = work.audio_from(4).unwrap();
        audio.write_all(b"ab").unwrap();
        drop(audio);
        assert_eq!(fs::read(work.audio_path()).unwrap(), b"0123ab");

        let progress = Progress {
            pieces_done: 3,
            pieces_total: 4,
            ..Progress::new(Shape::Fmp4, "audio/mp4")
        };
        work.save_progress(&progress).unwrap();
        assert_eq!(work.progress(), Some(progress.clone()));
        assert!((progress.fraction() - 0.75).abs() < 1e-9);

        let target = work.folder.join("final.m4a");
        let len = write_final(&target, b"HEAD", &work.audio_path(), 2).unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"HEAD23ab");
        assert_eq!(len, 8);
        work.remove();
    }

    #[test]
    fn finds_the_tags_in_front_of_an_mp3() {
        let folder = temp("id3");
        fs::create_dir_all(&folder).unwrap();
        let path = folder.join("a.mp3");
        let mut bytes = sound::id3::id3v23(&sound::Tags {
            title: Some("x".into()),
            ..sound::Tags::default()
        });
        let tag_len = bytes.len() as u64;
        bytes.extend_from_slice(&[0xFF, 0xFB, 0x90]);
        fs::write(&path, &bytes).unwrap();
        assert_eq!(leading_id3_len(&path).unwrap(), tag_len);
        fs::write(&path, [0xFF, 0xFB]).unwrap();
        assert_eq!(leading_id3_len(&path).unwrap(), 0);
        fs::remove_dir_all(folder).unwrap();
    }
}
