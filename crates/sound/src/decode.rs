//! The one place audio is decoded: a container is opened, its first audio
//! track found, and the sound handed on piece by piece as it decodes.

use std::ops::ControlFlow;

use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{CODEC_TYPE_NULL, Decoder, DecoderOptions};
use symphonia::core::errors::Error as Decode;
use symphonia::core::formats::{FormatOptions, FormatReader, SeekMode, SeekTo};
use symphonia::core::io::{MediaSource, MediaSourceStream};
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;
use symphonia::core::units::{Time, TimeBase};

use crate::error::{Error, Result};

/// Decodes audio and hands each decoded piece on as interleaved samples,
/// with its sample rate and channel count.
pub(crate) fn decode_each(
    source: Box<dyn MediaSource>,
    extension: &str,
    mut each: impl FnMut(u32, usize, &[f32]),
) -> Result<()> {
    Opened::new(source, extension)?.each(|rate, channels, _, samples| {
        each(rate, channels, samples);
        ControlFlow::Continue(())
    })
}

/// A container opened at its first audio track, not decoded yet.
pub(crate) struct Opened {
    format: Box<dyn FormatReader>,
    decoder: Box<dyn Decoder>,
    track_id: u32,
    time_base: Option<TimeBase>,
    /// Frames (samples per channel) in the whole track, when the container says.
    pub(crate) frames: Option<u64>,
    /// The sample rate, when the container says it before decoding.
    pub(crate) rate: Option<u32>,
}

impl Opened {
    pub(crate) fn new(source: Box<dyn MediaSource>, extension: &str) -> Result<Self> {
        let source = MediaSourceStream::new(source, Default::default());
        let mut hint = Hint::new();
        hint.with_extension(extension);
        let probed = symphonia::default::get_probe()
            .format(
                &hint,
                source,
                &FormatOptions::default(),
                &MetadataOptions::default(),
            )
            .map_err(|error| Error::Decode(error.to_string()))?;
        let format = probed.format;
        let track = format
            .tracks()
            .iter()
            .find(|track| track.codec_params.codec != CODEC_TYPE_NULL)
            .ok_or_else(|| Error::Decode("no audio track".into()))?;
        let params = &track.codec_params;
        let decoder = symphonia::default::get_codecs()
            .make(params, &DecoderOptions::default())
            .map_err(|error| Error::Decode(error.to_string()))?;
        Ok(Self {
            track_id: track.id,
            time_base: params.time_base,
            frames: params.n_frames.filter(|&frames| frames > 0),
            rate: params.sample_rate.filter(|&rate| rate > 0),
            format,
            decoder,
        })
    }

    /// Jumps to about `seconds` in; `false` when the container cannot, and
    /// decoding goes on from where it was.
    pub(crate) fn seek(&mut self, seconds: f64) -> bool {
        let to = SeekTo::Time {
            time: Time::from(seconds.max(0.0)),
            track_id: Some(self.track_id),
        };
        if self.format.seek(SeekMode::Accurate, to).is_err() {
            return false;
        }
        self.decoder.reset();
        true
    }

    /// Decodes on, handing each piece over with the frame it starts at
    /// (counted from the start of the track) until the end or until `each`
    /// says it has enough.
    pub(crate) fn each(
        mut self,
        mut each: impl FnMut(u32, usize, u64, &[f32]) -> ControlFlow<()>,
    ) -> Result<()> {
        let mut buffer: Option<SampleBuffer<f32>> = None;
        // Known from the first packet's timestamp, then counted.
        let mut position: Option<u64> = None;
        loop {
            let packet = match self.format.next_packet() {
                Ok(packet) => packet,
                Err(Decode::IoError(error))
                    if error.kind() == std::io::ErrorKind::UnexpectedEof =>
                {
                    break;
                }
                Err(Decode::ResetRequired) => break,
                Err(error) => return Err(Error::Decode(error.to_string())),
            };
            if packet.track_id() != self.track_id {
                continue;
            }
            let ts = packet.ts();
            let decoded = match self.decoder.decode(&packet) {
                Ok(decoded) => decoded,
                // A damaged frame is skipped, as players do.
                Err(Decode::DecodeError(_)) => continue,
                Err(error) => return Err(Error::Decode(error.to_string())),
            };
            let spec = *decoded.spec();
            let needed = decoded.capacity() as u64;
            let fits = buffer.as_ref().is_some_and(|buffer| {
                buffer.capacity() as u64 >= needed * spec.channels.count() as u64
            });
            if !fits {
                buffer = Some(SampleBuffer::new(needed, spec));
            }
            let Some(buffer) = buffer.as_mut() else {
                continue;
            };
            buffer.copy_interleaved_ref(decoded);
            let channels = spec.channels.count().max(1);
            let at = *position.get_or_insert_with(|| frame_of(ts, self.time_base, spec.rate));
            position = Some(at + (buffer.samples().len() / channels) as u64);
            if each(spec.rate, channels, at, buffer.samples()).is_break() {
                break;
            }
        }
        Ok(())
    }
}

/// A packet timestamp as a frame count at `rate`.
fn frame_of(ts: u64, base: Option<TimeBase>, rate: u32) -> u64 {
    let Some(base) = base else {
        return 0;
    };
    let frames =
        u128::from(ts) * u128::from(base.numer) * u128::from(rate) / u128::from(base.denom);
    u64::try_from(frames).unwrap_or(u64::MAX)
}
