//! Fragmented MP4 in, one ordinary `.m4a` out.
//!
//! HLS AAC comes as an init segment (`ftyp` + `moov` with empty sample
//! tables) and media segments (`moof` + `mdat`), each fragment carrying the
//! sizes and lengths of its own samples. Players open that shape only as a
//! stream. [`Remuxer`] reads the init once, then takes the media segments in
//! order: the audio goes straight to a data file, and only each sample's size
//! and length stay in memory. [`Remuxer::header`] then writes what goes in
//! front of that data: `ftyp`, a full `moov` (every sample listed, the
//! durations filled in, the tags and the cover) and the `mdat` header.
//!
//! The table can be saved and handed back ([`Remuxer::resume`]), so a paused
//! download goes on from its last whole segment.

use std::io::Write;

use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};
use crate::tags::{CoverKind, Tags, clean, year_of};

type Kind = [u8; 4];

/// What the media segments added so far hold, in order.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct SampleTable {
    /// Each sample's size in bytes.
    pub sizes: Vec<u32>,
    /// Each sample's length in the media's own time units.
    pub durations: Vec<u32>,
    /// Each chunk (one per run of samples): how many samples, and where its
    /// first byte sits in the data written so far.
    pub chunks: Vec<(u32, u64)>,
    /// Bytes of audio written so far.
    pub data_len: u64,
}

/// Turns fragmented MP4 segments into one ordinary MP4 file.
#[derive(Debug, Clone)]
pub struct Remuxer {
    init: Init,
    table: SampleTable,
}

impl Remuxer {
    /// Reads the init segment.
    pub fn new(init_segment: &[u8]) -> Result<Self> {
        Ok(Self {
            init: Init::parse(init_segment)?,
            table: SampleTable::default(),
        })
    }

    /// Goes on from a table saved earlier (the data file holds `table.data_len` bytes).
    pub fn resume(init_segment: &[u8], table: SampleTable) -> Result<Self> {
        let consistent = table.sizes.len() == table.durations.len()
            && table.chunks.iter().map(|(n, _)| u64::from(*n)).sum::<u64>()
                == table.sizes.len() as u64
            && table.sizes.iter().map(|s| u64::from(*s)).sum::<u64>() == table.data_len;
        if !consistent {
            return Err(Error::mp4("the saved sample table does not add up"));
        }
        Ok(Self {
            init: Init::parse(init_segment)?,
            table,
        })
    }

    pub fn table(&self) -> &SampleTable {
        &self.table
    }

    /// Seconds of audio added so far.
    pub fn duration(&self) -> f64 {
        let units: u64 = self.table.durations.iter().map(|d| u64::from(*d)).sum();
        units as f64 / f64::from(self.init.media_timescale)
    }

    /// Adds one media segment: its audio goes to `out`, its samples to the
    /// table. Returns how many bytes went to `out`.
    pub fn push_segment(&mut self, segment: &[u8], out: &mut impl Write) -> Result<u64> {
        let mut added = 0u64;
        for moof in atoms(segment)?.into_iter().filter(|a| &a.kind == b"moof") {
            let mut traf_base: Option<usize> = None;
            for traf in atoms(moof.body)?.into_iter().filter(|a| &a.kind == b"traf") {
                let children = atoms(traf.body)?;
                let tfhd = child(&children, b"tfhd")
                    .ok_or_else(|| Error::mp4("a fragment without tfhd"))?;
                let header = Tfhd::parse(tfhd.body)?;
                // Where this fragment's data offsets count from.
                let base = match header.base_data_offset {
                    Some(offset) => usize::try_from(offset)
                        .map_err(|_| Error::mp4("a data offset past the segment"))?,
                    None if header.default_base_is_moof => moof.start,
                    None => traf_base.unwrap_or(moof.start),
                };
                let mut next = base;
                for trun in children.iter().filter(|a| &a.kind == b"trun") {
                    let run = Trun::parse(trun.body)?;
                    let mut at = match run.data_offset {
                        Some(offset) => base
                            .checked_add_signed(offset as isize)
                            .ok_or_else(|| Error::mp4("a data offset before the segment"))?,
                        None => next,
                    };
                    if header.track_id != self.init.track_id {
                        // Another track's run (there should be none): skip its data.
                        for sample in &run.samples {
                            let size = sample
                                .size
                                .or(header.default_size)
                                .unwrap_or(self.init.default_size);
                            at += size as usize;
                        }
                        next = at;
                        continue;
                    }
                    let chunk_start = self.table.data_len;
                    let mut count = 0u32;
                    for sample in &run.samples {
                        let duration = sample
                            .duration
                            .or(header.default_duration)
                            .unwrap_or(self.init.default_duration);
                        let size = sample
                            .size
                            .or(header.default_size)
                            .unwrap_or(self.init.default_size);
                        if size == 0 || duration == 0 {
                            return Err(Error::mp4("a sample with no size or no length"));
                        }
                        let end = at
                            .checked_add(size as usize)
                            .filter(|end| *end <= segment.len())
                            .ok_or_else(|| Error::mp4("a sample runs past the segment"))?;
                        out.write_all(&segment[at..end])?;
                        self.table.sizes.push(size);
                        self.table.durations.push(duration);
                        self.table.data_len += u64::from(size);
                        added += u64::from(size);
                        count += 1;
                        at = end;
                    }
                    if count > 0 {
                        self.table.chunks.push((count, chunk_start));
                    }
                    next = at;
                }
                traf_base = Some(next);
            }
        }
        if added == 0 {
            return Err(Error::mp4("a segment with no audio in it"));
        }
        Ok(added)
    }

    /// `ftyp`, the full `moov` and the `mdat` header: everything that goes in
    /// front of the data written by [`push_segment`](Self::push_segment).
    pub fn header(&self, tags: &Tags) -> Result<Vec<u8>> {
        if self.table.sizes.is_empty() {
            return Err(Error::mp4("there is no audio to save"));
        }
        let ftyp = ftyp();
        let mdat = mdat_header(self.table.data_len);
        // Chunk offsets need 64 bits only past 4 GiB; a generous margin
        // covers the header's own size (the cover is the biggest part).
        let wide = self.table.data_len + 256 * 1024 * 1024 > u64::from(u32::MAX);
        let probe = self.moov(tags, 0, wide)?;
        let base = (ftyp.len() + probe.len() + mdat.len()) as u64;
        let moov = self.moov(tags, base, wide)?;
        debug_assert_eq!(moov.len(), probe.len());
        let mut header = Vec::with_capacity(ftyp.len() + moov.len() + mdat.len());
        header.extend_from_slice(&ftyp);
        header.extend_from_slice(&moov);
        header.extend_from_slice(&mdat);
        Ok(header)
    }

    fn moov(&self, tags: &Tags, base: u64, wide: bool) -> Result<Vec<u8>> {
        let init = &self.init;
        let media_total: u64 = self.table.durations.iter().map(|d| u64::from(*d)).sum();
        let (edts, shown_media) = match &init.edts {
            Some(edts) => edit_list(
                edts,
                media_total,
                init.media_timescale,
                init.movie_timescale,
            )?,
            None => (None, media_total),
        };
        let movie_duration = rescale(shown_media, init.media_timescale, init.movie_timescale);

        let stbl = container(
            b"stbl",
            &[
                init.stsd.clone(),
                stts(&self.table.durations),
                stsc(&self.table.chunks),
                stsz(&self.table.sizes),
                chunk_offsets(&self.table.chunks, base, wide)?,
            ],
        )?;
        let mut minf_children = init.minf_rest.clone();
        minf_children.push(stbl);
        let minf = container(b"minf", &minf_children)?;
        let mdia = container(
            b"mdia",
            &[
                with_duration(&init.mdhd, b"mdhd", media_total)?,
                init.hdlr.clone(),
                minf,
            ],
        )?;
        let mut trak_children = vec![with_duration(&init.tkhd, b"tkhd", movie_duration)?];
        if let Some(edts) = edts {
            trak_children.push(edts);
        }
        trak_children.push(mdia);
        let trak = container(b"trak", &trak_children)?;
        let mut moov_children = vec![with_duration(&init.mvhd, b"mvhd", movie_duration)?, trak];
        if let Some(udta) = udta(tags)? {
            moov_children.push(udta);
        }
        container(b"moov", &moov_children)
    }
}

/// What the init segment says, kept as the boxes to copy into the new `moov`.
#[derive(Debug, Clone)]
struct Init {
    movie_timescale: u32,
    media_timescale: u32,
    track_id: u32,
    default_duration: u32,
    default_size: u32,
    /// Whole boxes, header included.
    mvhd: Vec<u8>,
    tkhd: Vec<u8>,
    edts: Option<Vec<u8>>,
    mdhd: Vec<u8>,
    hdlr: Vec<u8>,
    /// `minf`'s boxes other than `stbl` (`smhd`, `dinf`), in order.
    minf_rest: Vec<Vec<u8>>,
    stsd: Vec<u8>,
}

impl Init {
    fn parse(data: &[u8]) -> Result<Self> {
        let top = atoms(data)?;
        let moov =
            child(&top, b"moov").ok_or_else(|| Error::mp4("the init segment has no moov"))?;
        let moov_children = atoms(moov.body)?;
        let mvhd = child(&moov_children, b"mvhd").ok_or_else(|| Error::mp4("no mvhd"))?;
        let movie_timescale = timescale(mvhd.body)?;

        // The first sound track; anything else in there is not ours to save.
        let mut found = None;
        for trak in moov_children.iter().filter(|a| &a.kind == b"trak") {
            let trak_children = atoms(trak.body)?;
            let Some(mdia) = child(&trak_children, b"mdia") else {
                continue;
            };
            let mdia_children = atoms(mdia.body)?;
            let Some(hdlr) = child(&mdia_children, b"hdlr") else {
                continue;
            };
            if hdlr.body.get(8..12) == Some(b"soun") {
                found = Some((trak_children, mdia_children));
                break;
            }
        }
        let (trak_children, mdia_children) =
            found.ok_or_else(|| Error::mp4("the init segment has no sound track"))?;

        let tkhd = child(&trak_children, b"tkhd").ok_or_else(|| Error::mp4("no tkhd"))?;
        let track_id = {
            let version = *tkhd
                .body
                .first()
                .ok_or_else(|| Error::mp4("an empty tkhd"))?;
            be_u32(tkhd.body, if version == 1 { 20 } else { 12 })?
        };
        let edts = child(&trak_children, b"edts").map(|a| a.whole.to_vec());
        let mdhd = child(&mdia_children, b"mdhd").ok_or_else(|| Error::mp4("no mdhd"))?;
        let media_timescale = timescale(mdhd.body)?;
        let hdlr = child(&mdia_children, b"hdlr").ok_or_else(|| Error::mp4("no hdlr"))?;
        let minf = child(&mdia_children, b"minf").ok_or_else(|| Error::mp4("no minf"))?;
        let minf_children = atoms(minf.body)?;
        let stbl = child(&minf_children, b"stbl").ok_or_else(|| Error::mp4("no stbl"))?;
        let stsd = child(&atoms(stbl.body)?, b"stsd").ok_or_else(|| Error::mp4("no stsd"))?;
        let entries = be_u32(stsd.body, 4)?;
        if entries != 1 {
            return Err(Error::mp4("the track has several sample descriptions"));
        }
        let minf_rest = minf_children
            .iter()
            .filter(|a| &a.kind != b"stbl")
            .map(|a| a.whole.to_vec())
            .collect();

        // The fragments' fallbacks for sample length and size.
        let mut default_duration = 0;
        let mut default_size = 0;
        if let Some(mvex) = child(&moov_children, b"mvex") {
            for trex in atoms(mvex.body)?.iter().filter(|a| &a.kind == b"trex") {
                if be_u32(trex.body, 4)? == track_id {
                    default_duration = be_u32(trex.body, 12)?;
                    default_size = be_u32(trex.body, 16)?;
                }
            }
        }

        Ok(Self {
            movie_timescale,
            media_timescale,
            track_id,
            default_duration,
            default_size,
            mvhd: mvhd.whole.to_vec(),
            tkhd: tkhd.whole.to_vec(),
            edts,
            mdhd: mdhd.whole.to_vec(),
            hdlr: hdlr.whole.to_vec(),
            minf_rest,
            stsd: stsd.whole.to_vec(),
        })
    }
}

/// `mvhd` and `mdhd` keep their timescale at the same place.
fn timescale(body: &[u8]) -> Result<u32> {
    let version = *body
        .first()
        .ok_or_else(|| Error::mp4("an empty header box"))?;
    let scale = be_u32(body, if version == 1 { 20 } else { 12 })?;
    if scale == 0 {
        return Err(Error::mp4("a timescale of zero"));
    }
    Ok(scale)
}

#[derive(Debug, Default)]
struct Tfhd {
    track_id: u32,
    base_data_offset: Option<u64>,
    default_duration: Option<u32>,
    default_size: Option<u32>,
    default_base_is_moof: bool,
}

impl Tfhd {
    fn parse(body: &[u8]) -> Result<Self> {
        let flags = be_u32(body, 0)? & 0x00FF_FFFF;
        let mut at = 8;
        let mut header = Self {
            track_id: be_u32(body, 4)?,
            default_base_is_moof: flags & 0x02_0000 != 0,
            ..Self::default()
        };
        if flags & 0x01 != 0 {
            header.base_data_offset = Some(be_u64(body, at)?);
            at += 8;
        }
        if flags & 0x02 != 0 {
            let index = be_u32(body, at)?;
            if index != 1 {
                return Err(Error::mp4("a fragment names another sample description"));
            }
            at += 4;
        }
        if flags & 0x08 != 0 {
            header.default_duration = Some(be_u32(body, at)?);
            at += 4;
        }
        if flags & 0x10 != 0 {
            header.default_size = Some(be_u32(body, at)?);
        }
        Ok(header)
    }
}

#[derive(Debug, Default, Clone, Copy)]
struct RunSample {
    duration: Option<u32>,
    size: Option<u32>,
}

#[derive(Debug)]
struct Trun {
    data_offset: Option<i32>,
    samples: Vec<RunSample>,
}

impl Trun {
    fn parse(body: &[u8]) -> Result<Self> {
        let flags = be_u32(body, 0)? & 0x00FF_FFFF;
        let count = be_u32(body, 4)? as usize;
        let mut at = 8;
        let data_offset = if flags & 0x01 != 0 {
            let offset = be_u32(body, at)? as i32;
            at += 4;
            Some(offset)
        } else {
            None
        };
        if flags & 0x04 != 0 {
            at += 4;
        }
        let per_sample = [0x100, 0x200, 0x400, 0x800]
            .iter()
            .filter(|bit| flags & **bit != 0)
            .count()
            * 4;
        if count
            .checked_mul(per_sample)
            .is_none_or(|need| at + need > body.len())
        {
            return Err(Error::mp4("a run lists more samples than it holds"));
        }
        let mut samples = Vec::with_capacity(count);
        for _ in 0..count {
            let mut sample = RunSample::default();
            if flags & 0x100 != 0 {
                sample.duration = Some(be_u32(body, at)?);
                at += 4;
            }
            if flags & 0x200 != 0 {
                sample.size = Some(be_u32(body, at)?);
                at += 4;
            }
            if flags & 0x400 != 0 {
                at += 4;
            }
            if flags & 0x800 != 0 {
                at += 4;
            }
            samples.push(sample);
        }
        Ok(Self {
            data_offset,
            samples,
        })
    }
}

/// The edit list for the finished file: a single edit that skips the
/// encoder's priming gets its length filled in; anything else is kept as it
/// was. Returns the box and how much of the media it shows.
fn edit_list(
    edts: &[u8],
    media_total: u64,
    media_scale: u32,
    movie_scale: u32,
) -> Result<(Option<Vec<u8>>, u64)> {
    let outer = atoms(edts)?;
    let Some(edts) = outer.first() else {
        return Ok((None, media_total));
    };
    let inner = atoms(edts.body)?;
    let Some(elst) = child(&inner, b"elst") else {
        return Ok((None, media_total));
    };
    let version = *elst
        .body
        .first()
        .ok_or_else(|| Error::mp4("an empty elst"))?;
    let count = be_u32(elst.body, 4)?;
    if count != 1 {
        return Ok((Some(edts.whole.to_vec()), media_total));
    }
    let media_time: i64 = if version == 1 {
        be_u64(elst.body, 16)? as i64
    } else {
        i64::from(be_u32(elst.body, 12)? as i32)
    };
    if media_time < 0 {
        return Ok((Some(edts.whole.to_vec()), media_total));
    }
    let shown = media_total.saturating_sub(media_time as u64);
    let segment_duration = rescale(shown, media_scale, movie_scale);
    let mut body = elst.body.to_vec();
    if version == 1 {
        body[8..16].copy_from_slice(&segment_duration.to_be_bytes());
    } else {
        let fitted = u32::try_from(segment_duration)
            .map_err(|_| Error::mp4("the track is too long for its edit list"))?;
        body[8..12].copy_from_slice(&fitted.to_be_bytes());
    }
    let elst = boxed(b"elst", &body)?;
    Ok((Some(container(b"edts", &[elst])?), shown))
}

/// A copy of `mvhd`, `tkhd` or `mdhd` with its duration filled in.
fn with_duration(whole: &[u8], kind: &Kind, duration: u64) -> Result<Vec<u8>> {
    let atom = atoms(whole)?
        .into_iter()
        .next()
        .ok_or_else(|| Error::mp4("a header box is missing"))?;
    let mut body = atom.body.to_vec();
    let version = *body
        .first()
        .ok_or_else(|| Error::mp4("an empty header box"))?;
    // Where the duration sits: after version/flags, the two dates and
    // either the timescale (mvhd, mdhd) or the track id and a reserved word (tkhd).
    let at = match (kind, version) {
        (b"tkhd", 1) => 28,
        (b"tkhd", _) => 20,
        (_, 1) => 24,
        _ => 16,
    };
    if version == 1 {
        body.get_mut(at..at + 8)
            .ok_or_else(|| Error::mp4("a header box is cut short"))?
            .copy_from_slice(&duration.to_be_bytes());
    } else {
        let fitted = u32::try_from(duration).unwrap_or(u32::MAX);
        body.get_mut(at..at + 4)
            .ok_or_else(|| Error::mp4("a header box is cut short"))?
            .copy_from_slice(&fitted.to_be_bytes());
    }
    if kind == b"tkhd" {
        // Enabled, in the movie, in the preview.
        body[3] |= 0x07;
    }
    boxed(kind, &body)
}

fn rescale(value: u64, from: u32, to: u32) -> u64 {
    if from == to {
        return value;
    }
    ((u128::from(value) * u128::from(to) + u128::from(from) / 2) / u128::from(from)) as u64
}

fn ftyp() -> Vec<u8> {
    let mut body = Vec::new();
    body.extend_from_slice(b"M4A ");
    body.extend_from_slice(&0x200u32.to_be_bytes());
    for brand in [b"M4A ", b"mp42", b"isom"] {
        body.extend_from_slice(brand);
    }
    boxed(b"ftyp", &body).unwrap_or_default()
}

fn mdat_header(data_len: u64) -> Vec<u8> {
    let mut header = Vec::with_capacity(16);
    match u32::try_from(8 + data_len) {
        Ok(size) => {
            header.extend_from_slice(&size.to_be_bytes());
            header.extend_from_slice(b"mdat");
        }
        Err(_) => {
            header.extend_from_slice(&1u32.to_be_bytes());
            header.extend_from_slice(b"mdat");
            header.extend_from_slice(&(16 + data_len).to_be_bytes());
        }
    }
    header
}

fn stts(durations: &[u32]) -> Vec<u8> {
    let mut runs: Vec<(u32, u32)> = Vec::new();
    for &duration in durations {
        match runs.last_mut() {
            Some((count, delta)) if *delta == duration => *count += 1,
            _ => runs.push((1, duration)),
        }
    }
    let mut body = full_header(0);
    put_u32(&mut body, runs.len() as u32);
    for (count, delta) in runs {
        put_u32(&mut body, count);
        put_u32(&mut body, delta);
    }
    boxed(b"stts", &body).unwrap_or_default()
}

fn stsc(chunks: &[(u32, u64)]) -> Vec<u8> {
    let mut entries: Vec<(u32, u32)> = Vec::new();
    for (index, (count, _)) in chunks.iter().enumerate() {
        if entries.last().map(|(_, n)| *n) != Some(*count) {
            entries.push((index as u32 + 1, *count));
        }
    }
    let mut body = full_header(0);
    put_u32(&mut body, entries.len() as u32);
    for (first_chunk, samples) in entries {
        put_u32(&mut body, first_chunk);
        put_u32(&mut body, samples);
        put_u32(&mut body, 1);
    }
    boxed(b"stsc", &body).unwrap_or_default()
}

fn stsz(sizes: &[u32]) -> Vec<u8> {
    let mut body = full_header(0);
    put_u32(&mut body, 0);
    put_u32(&mut body, sizes.len() as u32);
    for &size in sizes {
        put_u32(&mut body, size);
    }
    boxed(b"stsz", &body).unwrap_or_default()
}

fn chunk_offsets(chunks: &[(u32, u64)], base: u64, wide: bool) -> Result<Vec<u8>> {
    let mut body = full_header(0);
    put_u32(&mut body, chunks.len() as u32);
    for (_, offset) in chunks {
        let at = base + offset;
        if wide {
            body.extend_from_slice(&at.to_be_bytes());
        } else {
            let fitted = u32::try_from(at).map_err(|_| Error::mp4("a chunk offset past 4 GiB"))?;
            put_u32(&mut body, fitted);
        }
    }
    boxed(if wide { b"co64" } else { b"stco" }, &body)
}

/// iTunes-style tags: `udta` › `meta` › `ilst`.
fn udta(tags: &Tags) -> Result<Option<Vec<u8>>> {
    let mut items = Vec::new();
    let texts = [
        (*b"\xa9nam", tags.title.as_deref().and_then(clean)),
        (*b"\xa9ART", tags.artist.as_deref().and_then(clean)),
        (*b"\xa9alb", tags.album.as_deref().and_then(clean)),
        (*b"\xa9day", tags.year.as_deref().and_then(year_of)),
        (*b"\xa9gen", tags.genre.as_deref().and_then(clean)),
        (*b"\xa9cmt", tags.comment.as_deref().and_then(clean)),
    ];
    for (kind, text) in texts {
        if let Some(text) = text {
            items.push(item(&kind, 1, text.as_bytes())?);
        }
    }
    if let Some(cover) = &tags.cover {
        let kind = match cover.kind {
            CoverKind::Jpeg => 13,
            CoverKind::Png => 14,
        };
        items.push(item(b"covr", kind, &cover.bytes)?);
    }
    if items.is_empty() {
        return Ok(None);
    }
    let mut hdlr = full_header(0);
    put_u32(&mut hdlr, 0);
    hdlr.extend_from_slice(b"mdir");
    hdlr.extend_from_slice(b"appl");
    hdlr.extend_from_slice(&[0; 8]);
    hdlr.push(0);
    let mut meta = full_header(0);
    meta.extend_from_slice(&boxed(b"hdlr", &hdlr)?);
    meta.extend_from_slice(&container(b"ilst", &items)?);
    Ok(Some(container(b"udta", &[boxed(b"meta", &meta)?])?))
}

fn item(kind: &Kind, data_type: u32, payload: &[u8]) -> Result<Vec<u8>> {
    let mut data = Vec::with_capacity(8 + payload.len());
    put_u32(&mut data, data_type);
    put_u32(&mut data, 0);
    data.extend_from_slice(payload);
    boxed(kind, &boxed(b"data", &data)?)
}

fn full_header(flags: u32) -> Vec<u8> {
    flags.to_be_bytes().to_vec()
}

fn put_u32(out: &mut Vec<u8>, value: u32) {
    out.extend_from_slice(&value.to_be_bytes());
}

fn boxed(kind: &Kind, body: &[u8]) -> Result<Vec<u8>> {
    let size = u32::try_from(8 + body.len()).map_err(|_| Error::mp4("a box past 4 GiB"))?;
    let mut out = Vec::with_capacity(8 + body.len());
    put_u32(&mut out, size);
    out.extend_from_slice(kind);
    out.extend_from_slice(body);
    Ok(out)
}

fn container(kind: &Kind, children: &[Vec<u8>]) -> Result<Vec<u8>> {
    boxed(kind, &children.concat())
}

/// One box inside a buffer.
#[derive(Debug, Clone, Copy)]
struct Atom<'a> {
    kind: Kind,
    /// Where the box starts in the buffer it was read from.
    start: usize,
    /// The whole box, header included.
    whole: &'a [u8],
    body: &'a [u8],
}

/// The boxes laid one after another in `data`.
fn atoms(data: &[u8]) -> Result<Vec<Atom<'_>>> {
    let mut out = Vec::new();
    let mut at = 0usize;
    while at < data.len() {
        let rest = &data[at..];
        if rest.len() < 8 {
            return Err(Error::mp4("a box is cut short"));
        }
        let kind: Kind = [rest[4], rest[5], rest[6], rest[7]];
        let (size, header) = match be_u32(rest, 0)? {
            0 => (rest.len(), 8),
            1 => {
                let large = usize::try_from(be_u64(rest, 8)?)
                    .map_err(|_| Error::mp4("a box too big for this computer"))?;
                (large, 16)
            }
            size => (size as usize, 8),
        };
        if size < header || size > rest.len() {
            return Err(Error::mp4("a box runs past its end"));
        }
        out.push(Atom {
            kind,
            start: at,
            whole: &rest[..size],
            body: &rest[header..size],
        });
        at += size;
    }
    Ok(out)
}

fn child<'a>(atoms: &[Atom<'a>], kind: &Kind) -> Option<Atom<'a>> {
    atoms.iter().find(|a| &a.kind == kind).copied()
}

fn be_u32(bytes: &[u8], at: usize) -> Result<u32> {
    bytes
        .get(at..at + 4)
        .map(|b| u32::from_be_bytes([b[0], b[1], b[2], b[3]]))
        .ok_or_else(|| Error::mp4("a field is cut short"))
}

fn be_u64(bytes: &[u8], at: usize) -> Result<u64> {
    bytes
        .get(at..at + 8)
        .map(|b| u64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]))
        .ok_or_else(|| Error::mp4("a field is cut short"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tags::Cover;

    const AAC_FRAME: u32 = 1024;

    fn b(kind: &Kind, body: &[u8]) -> Vec<u8> {
        boxed(kind, body).unwrap()
    }

    fn c(kind: &Kind, children: &[Vec<u8>]) -> Vec<u8> {
        container(kind, children).unwrap()
    }

    fn words(values: &[u32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_be_bytes()).collect()
    }

    /// An init segment shaped like SoundCloud's: one AAC track, an edit list
    /// that skips the encoder's priming, `trex` defaults.
    fn init(priming: Option<i32>) -> Vec<u8> {
        let mut mvhd = words(&[0, 0, 0, 1000, 0, 0x0001_0000]);
        mvhd.extend_from_slice(&[0x01, 0x00, 0, 0]);
        mvhd.extend_from_slice(&[0; 8]);
        mvhd.extend_from_slice(&[0; 36]);
        mvhd.extend_from_slice(&[0; 24]);
        mvhd.extend_from_slice(&2u32.to_be_bytes());
        let mut tkhd = words(&[3, 0, 0, 1, 0, 0]);
        tkhd.extend_from_slice(&[0; 60]);
        let mdhd = words(&[0, 0, 0, 44_100, 0, 0x55c4_0000]);
        let mut hdlr = words(&[0, 0]);
        hdlr.extend_from_slice(b"soun");
        hdlr.extend_from_slice(&[0; 12]);
        hdlr.extend_from_slice(b"SoundHandler\0");
        let smhd = b(b"smhd", &words(&[0, 0]));
        let dinf = c(
            b"dinf",
            &[b(
                b"dref",
                &[words(&[0, 1]), b(b"url ", &words(&[1]))].concat(),
            )],
        );
        let mp4a = b(b"mp4a", &[0x11; 28]);
        let stsd = b(b"stsd", &[words(&[0, 1]), mp4a].concat());
        let empty = |kind: &Kind| b(kind, &words(&[0, 0]));
        let stbl = c(
            b"stbl",
            &[
                stsd,
                empty(b"stts"),
                empty(b"stsc"),
                b(b"stsz", &words(&[0, 0, 0])),
                empty(b"stco"),
            ],
        );
        let minf = c(b"minf", &[smhd, dinf, stbl]);
        let mdia = c(b"mdia", &[b(b"mdhd", &mdhd), b(b"hdlr", &hdlr), minf]);
        let mut trak = vec![b(b"tkhd", &tkhd)];
        if let Some(priming) = priming {
            let elst = b(b"elst", &words(&[0, 1, 0, priming as u32, 0x0001_0000]));
            trak.push(c(b"edts", &[elst]));
        }
        trak.push(mdia);
        let trex = b(b"trex", &words(&[0, 1, 1, AAC_FRAME, 0, 0]));
        let moov = c(
            b"moov",
            &[b(b"mvhd", &mvhd), c(b"trak", &trak), c(b"mvex", &[trex])],
        );
        [b(b"ftyp", b"iso6\0\0\0\0iso6mp41"), moov].concat()
    }

    /// A media segment: `styp`, `sidx`, then `moof` + `mdat`. Each sample's
    /// bytes are its own index, so the output can be checked byte by byte.
    fn segment(first: u8, sizes: &[u32], with_durations: bool) -> Vec<u8> {
        let build = |data_offset: u32| {
            let flags = 0x01 | 0x200 | if with_durations { 0x100 } else { 0 };
            let mut trun = words(&[flags, sizes.len() as u32, data_offset]);
            for size in sizes {
                if with_durations {
                    trun.extend_from_slice(&AAC_FRAME.to_be_bytes());
                }
                trun.extend_from_slice(&size.to_be_bytes());
            }
            let tfhd = b(b"tfhd", &words(&[0x02_0000, 1]));
            let tfdt = b(b"tfdt", &words(&[0, 0]));
            let traf = c(b"traf", &[tfhd, tfdt, b(b"trun", &trun)]);
            c(b"moof", &[b(b"mfhd", &words(&[0, 1])), traf])
        };
        let moof_len = build(0).len() as u32;
        let moof = build(moof_len + 8);
        let mut payload = Vec::new();
        for (index, size) in sizes.iter().enumerate() {
            payload.extend(std::iter::repeat_n(first + index as u8, *size as usize));
        }
        [
            b(b"styp", b"msdh\0\0\0\0msdhmsix"),
            b(b"sidx", &[0; 32]),
            moof,
            b(b"mdat", &payload),
        ]
        .concat()
    }

    fn find<'a>(data: &'a [u8], path: &[&Kind]) -> Atom<'a> {
        let mut atom = atoms(data)
            .unwrap()
            .into_iter()
            .find(|a| &a.kind == path[0])
            .unwrap();
        for kind in &path[1..] {
            atom = atoms(atom.body)
                .unwrap()
                .into_iter()
                .find(|a| &a.kind == *kind)
                .unwrap_or_else(|| panic!("no {}", String::from_utf8_lossy(*kind)));
        }
        atom
    }

    fn remux(segments: &[Vec<u8>], tags: &Tags, priming: Option<i32>) -> (Vec<u8>, Remuxer) {
        let mut remuxer = Remuxer::new(&init(priming)).unwrap();
        let mut data = Vec::new();
        for segment in segments {
            remuxer.push_segment(segment, &mut data).unwrap();
        }
        let mut file = remuxer.header(tags).unwrap();
        file.extend_from_slice(&data);
        (file, remuxer)
    }

    #[test]
    fn lists_every_sample_and_points_at_its_bytes() {
        let segments = [segment(0, &[5, 6, 7], true), segment(3, &[8, 9], false)];
        let (file, remuxer) = remux(&segments, &Tags::default(), None);
        assert_eq!(remuxer.table().sizes, [5, 6, 7, 8, 9]);
        assert_eq!(remuxer.table().durations, [AAC_FRAME; 5]);

        let stbl = |kind: &Kind| find(&file, &[b"moov", b"trak", b"mdia", b"minf", b"stbl", kind]);
        assert_eq!(stbl(b"stts").body, &words(&[0, 1, 5, AAC_FRAME])[..]);
        assert_eq!(stbl(b"stsz").body, &words(&[0, 0, 5, 5, 6, 7, 8, 9])[..]);
        assert_eq!(stbl(b"stsc").body, &words(&[0, 2, 1, 3, 1, 2, 2, 1])[..]);
        assert_eq!(&stbl(b"stsd").body[..8], &words(&[0, 1])[..]);
        let stco = stbl(b"stco").body;
        assert_eq!(be_u32(stco, 4).unwrap(), 2);
        // Each chunk's offset lands on its first sample's bytes; samples follow in order.
        let mut sample = 0u8;
        for (chunk, count) in [(0usize, 3u32), (1, 2)] {
            let mut at = be_u32(stco, 8 + chunk * 4).unwrap() as usize;
            for _ in 0..count {
                let size = remuxer.table().sizes[sample as usize] as usize;
                assert!(file[at..at + size].iter().all(|byte| *byte == sample));
                at += size;
                sample += 1;
            }
        }
        // The mdat holds exactly the data.
        let mdat = find(&file, &[b"mdat"]);
        assert_eq!(mdat.body.len(), 35);
        // No fragment machinery left.
        assert!(
            atoms(find(&file, &[b"moov"]).body)
                .unwrap()
                .iter()
                .all(|a| &a.kind != b"mvex")
        );
    }

    #[test]
    fn fills_in_the_durations() {
        let segments = [segment(0, &[4; 10], true)];
        let (file, _) = remux(&segments, &Tags::default(), Some(2112));
        let total = 10 * AAC_FRAME;
        let mdhd = find(&file, &[b"moov", b"trak", b"mdia", b"mdhd"]);
        assert_eq!(be_u32(mdhd.body, 16).unwrap(), total);
        let shown_ms = rescale(u64::from(total - 2112), 44_100, 1000) as u32;
        let elst = find(&file, &[b"moov", b"trak", b"edts", b"elst"]);
        assert_eq!(be_u32(elst.body, 8).unwrap(), shown_ms);
        assert_eq!(be_u32(elst.body, 12).unwrap(), 2112);
        let mvhd = find(&file, &[b"moov", b"mvhd"]);
        assert_eq!(be_u32(mvhd.body, 16).unwrap(), shown_ms);
        let tkhd = find(&file, &[b"moov", b"trak", b"tkhd"]);
        assert_eq!(be_u32(tkhd.body, 20).unwrap(), shown_ms);
        assert_eq!(tkhd.body[3] & 0x07, 0x07);
        let ftyp = find(&file, &[b"ftyp"]);
        assert_eq!(&ftyp.body[..4], b"M4A ");
    }

    #[test]
    fn writes_the_tags_and_the_cover() {
        let tags = Tags {
            title: Some("Вязки".into()),
            artist: Some("Баста".into()),
            year: Some("2019-04-12T00:00:00Z".into()),
            cover: Cover::sniff(vec![0xFF, 0xD8, 0xFF, 9]),
            ..Tags::default()
        };
        let (file, _) = remux(&[segment(0, &[3, 3], true)], &tags, None);
        let ilst = find(&file, &[b"moov", b"udta", b"meta"]);
        // `meta` is a full box: its children start after version and flags.
        let ilst = find(&ilst.body[4..], &[b"ilst"]);
        let items = atoms(ilst.body).unwrap();
        let kinds: Vec<Kind> = items.iter().map(|a| a.kind).collect();
        assert_eq!(kinds, [*b"\xa9nam", *b"\xa9ART", *b"\xa9day", *b"covr"]);
        let title = find(items[0].body, &[b"data"]);
        assert_eq!(be_u32(title.body, 0).unwrap(), 1);
        assert_eq!(std::str::from_utf8(&title.body[8..]).unwrap(), "Вязки");
        let year = find(items[2].body, &[b"data"]);
        assert_eq!(&year.body[8..], b"2019");
        let cover = find(items[3].body, &[b"data"]);
        assert_eq!(be_u32(cover.body, 0).unwrap(), 13);
        assert_eq!(&cover.body[8..], &[0xFF, 0xD8, 0xFF, 9]);
    }

    #[test]
    fn a_saved_table_goes_on_where_it_stopped() {
        let segments = [segment(0, &[5, 6], true), segment(2, &[7], true)];
        let (whole, _) = remux(&segments, &Tags::default(), None);

        let mut first = Remuxer::new(&init(None)).unwrap();
        let mut data = Vec::new();
        first.push_segment(&segments[0], &mut data).unwrap();
        let saved = serde_json::to_string(first.table()).unwrap();
        let table: SampleTable = serde_json::from_str(&saved).unwrap();
        let mut second = Remuxer::resume(&init(None), table).unwrap();
        second.push_segment(&segments[1], &mut data).unwrap();
        let mut file = second.header(&Tags::default()).unwrap();
        file.extend_from_slice(&data);
        assert_eq!(file, whole);

        let mut broken = first.table().clone();
        broken.data_len += 1;
        assert!(Remuxer::resume(&init(None), broken).is_err());
    }

    #[test]
    fn refuses_broken_input() {
        let mut remuxer = Remuxer::new(&init(None)).unwrap();
        let mut sink = Vec::new();
        let mut cut = segment(0, &[5, 6], true);
        cut.truncate(cut.len() - 3);
        assert!(remuxer.push_segment(&cut, &mut sink).is_err());
        assert!(remuxer.push_segment(b"\0\0\0\x08styp", &mut sink).is_err());
        assert!(Remuxer::new(b"\0\0\0\x10ftypM4A \0\0\0\0").is_err());
        assert!(Remuxer::new(&[0, 0, 0, 99, b'm', b'o', b'o', b'v']).is_err());
        assert!(remuxer.header(&Tags::default()).is_err());
    }

    #[test]
    fn rescales_with_rounding() {
        assert_eq!(rescale(44_100, 44_100, 1000), 1000);
        assert_eq!(rescale(22_051, 44_100, 1000), 500);
        assert_eq!(rescale(7, 1000, 1000), 7);
    }
}
