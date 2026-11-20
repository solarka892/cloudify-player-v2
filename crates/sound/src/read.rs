//! What a file on disk says about itself: its title, artist and album, how
//! long it is and its cover — for the person's own files in the library.

use std::path::Path;

use symphonia::core::codecs::CODEC_TYPE_NULL;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::{MetadataOptions, MetadataRevision, StandardTagKey};
use symphonia::core::probe::Hint;

use crate::error::{Error, Result};
use crate::tags::{Cover, clean};

/// Audio files the library takes, by extension.
pub const AUDIO_EXTENSIONS: [&str; 7] = ["mp3", "m4a", "mp4", "aac", "flac", "wav", "ogg"];

/// A file's own tags, where it has them.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct FileTags {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub genre: Option<String>,
    pub year: Option<String>,
    /// Seconds, when the file says or its packets add up to it.
    pub seconds: Option<f64>,
    pub cover: Option<Cover>,
}

/// Reads a file's tags and length without decoding its sound.
pub fn read_file(path: &Path) -> Result<FileTags> {
    let file = std::fs::File::open(path)?;
    let extension = path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    let source = MediaSourceStream::new(Box::new(file), Default::default());
    let mut hint = Hint::new();
    hint.with_extension(&extension);
    let mut probed = symphonia::default::get_probe()
        .format(
            &hint,
            source,
            &FormatOptions::default(),
            &MetadataOptions::default(),
        )
        .map_err(|error| Error::Decode(error.to_string()))?;
    let mut tags = FileTags::default();
    // Tags in front of the container (ID3 on an MP3), then the container's own.
    if let Some(metadata) = probed.metadata.get()
        && let Some(revision) = metadata.current()
    {
        take(&mut tags, revision);
    }
    let mut format = probed.format;
    if let Some(revision) = format.metadata().current() {
        take(&mut tags, revision);
    }
    let Some(track) = format
        .tracks()
        .iter()
        .find(|track| track.codec_params.codec != CODEC_TYPE_NULL)
        .cloned()
    else {
        return Err(Error::Decode("no audio track".into()));
    };
    let params = &track.codec_params;
    tags.seconds = match (params.n_frames, params.sample_rate) {
        (Some(frames), Some(rate)) if rate > 0 => Some(frames as f64 / f64::from(rate)),
        _ => {
            // No length in the header: add up the packets' own lengths (no decoding).
            let base = params.time_base;
            let mut units = 0u64;
            while let Ok(packet) = format.next_packet() {
                if packet.track_id() == track.id {
                    units += packet.dur;
                }
            }
            base.map(|base| {
                let time = base.calc_time(units);
                time.seconds as f64 + time.frac
            })
        }
    };
    Ok(tags)
}

fn take(tags: &mut FileTags, revision: &MetadataRevision) {
    for tag in revision.tags() {
        let text = clean(&tag.value.to_string());
        let slot = match tag.std_key {
            Some(StandardTagKey::TrackTitle) => &mut tags.title,
            Some(StandardTagKey::Artist) => &mut tags.artist,
            Some(StandardTagKey::AlbumArtist) if tags.artist.is_none() => &mut tags.artist,
            Some(StandardTagKey::Album) => &mut tags.album,
            Some(StandardTagKey::Genre) => &mut tags.genre,
            Some(StandardTagKey::Date | StandardTagKey::ReleaseDate) => &mut tags.year,
            _ => continue,
        };
        if slot.is_none() {
            *slot = text;
        }
    }
    if tags.cover.is_none() {
        tags.cover = revision
            .visuals()
            .iter()
            .find_map(|visual| Cover::sniff(visual.data.to_vec()));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A tiny WAV with an ID3-less RIFF: the length comes from its header.
    fn wav(seconds: u32) -> Vec<u8> {
        let rate = 8000u32;
        let samples = rate * seconds;
        let data_len = samples * 2;
        let mut bytes = Vec::new();
        bytes.extend_from_slice(b"RIFF");
        bytes.extend_from_slice(&(36 + data_len).to_le_bytes());
        bytes.extend_from_slice(b"WAVEfmt ");
        bytes.extend_from_slice(&16u32.to_le_bytes());
        bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&rate.to_le_bytes());
        bytes.extend_from_slice(&(rate * 2).to_le_bytes());
        bytes.extend_from_slice(&2u16.to_le_bytes());
        bytes.extend_from_slice(&16u16.to_le_bytes());
        bytes.extend_from_slice(b"data");
        bytes.extend_from_slice(&data_len.to_le_bytes());
        bytes.extend(std::iter::repeat_n(0u8, data_len as usize));
        bytes
    }

    #[test]
    fn reads_a_files_length() {
        let folder = std::env::temp_dir().join(format!("cloudify-read-{}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        let path = folder.join("tone.wav");
        std::fs::write(&path, wav(3)).unwrap();
        let tags = read_file(&path).unwrap();
        assert!((tags.seconds.unwrap() - 3.0).abs() < 0.01);
        assert_eq!(tags.title, None);
        std::fs::write(&path, b"not audio").unwrap();
        assert!(read_file(&path).is_err());
        std::fs::remove_dir_all(folder).unwrap();
    }
}
