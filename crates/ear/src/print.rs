//! A print: 512 numbers of unit length that describe how a track sounds.
//! Two prints are compared by the angle between them (their dot product).

use crate::error::{Error, Result};

/// Numbers in a print.
pub const DIMENSIONS: usize = 512;
/// A print as stored: little-endian float32.
pub const PRINT_BYTES: usize = DIMENSIONS * 4;

/// How a track sounds, as a direction in 512 dimensions (always of unit length).
#[derive(Debug, Clone, PartialEq)]
pub struct Print(Vec<f32>);

/// The mean of many prints, not made unit length: what "average music"
/// sounds like, to be taken out of each print so differences show.
#[derive(Debug, Clone, PartialEq)]
pub struct Centre(Vec<f32>);

impl Print {
    /// Made unit length from raw numbers; `None` when there are not
    /// [`DIMENSIONS`] of them, any is not finite, or all are zero.
    pub fn from_raw(values: &[f32]) -> Option<Self> {
        if values.len() != DIMENSIONS || !values.iter().all(|v| v.is_finite()) {
            return None;
        }
        normalized(values.iter().map(|&v| f64::from(v)).collect())
    }

    pub fn values(&self) -> &[f32] {
        &self.0
    }

    /// For storing: [`PRINT_BYTES`] bytes, little-endian float32.
    pub fn to_bytes(&self) -> Vec<u8> {
        self.0.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    /// From stored bytes (made unit length again, so a print stays one even
    /// if rounding crept in).
    pub fn from_bytes(bytes: &[u8]) -> Result<Self> {
        let wrong = || Error::PrintBytes {
            expected: PRINT_BYTES,
            got: bytes.len(),
        };
        if bytes.len() != PRINT_BYTES {
            return Err(wrong());
        }
        let values: Vec<f32> = bytes
            .as_chunks::<4>()
            .0
            .iter()
            .map(|b| f32::from_le_bytes(*b))
            .collect();
        Self::from_raw(&values).ok_or_else(wrong)
    }

    /// How alike two prints are: 1 the same direction, 0 unrelated, −1 opposite.
    pub fn cosine(&self, other: &Print) -> f32 {
        let dot: f64 = self
            .0
            .iter()
            .zip(&other.0)
            .map(|(a, b)| f64::from(*a) * f64::from(*b))
            .sum();
        dot as f32
    }

    /// The direction of several prints together; `None` for none (or for
    /// prints that cancel out).
    pub fn mean<'a>(prints: impl IntoIterator<Item = &'a Print>) -> Option<Self> {
        normalized(sum(prints)?.0)
    }

    /// This print with a centre taken out, made unit length again; `None`
    /// when it is the centre.
    pub fn about(&self, centre: &Centre) -> Option<Self> {
        normalized(
            self.0
                .iter()
                .zip(&centre.0)
                .map(|(v, c)| f64::from(*v) - f64::from(*c))
                .collect(),
        )
    }
}

impl Centre {
    /// The mean of these prints; `None` for none.
    pub fn of<'a>(prints: impl IntoIterator<Item = &'a Print>) -> Option<Self> {
        let (total, count) = sum(prints)?;
        Some(Self(
            total.iter().map(|v| (v / count as f64) as f32).collect(),
        ))
    }

    pub fn values(&self) -> &[f32] {
        &self.0
    }
}

/// The element-wise sum of prints and how many there were.
fn sum<'a>(prints: impl IntoIterator<Item = &'a Print>) -> Option<(Vec<f64>, usize)> {
    let mut total = vec![0.0f64; DIMENSIONS];
    let mut count = 0;
    for print in prints {
        for (slot, v) in total.iter_mut().zip(&print.0) {
            *slot += f64::from(*v);
        }
        count += 1;
    }
    (count > 0).then_some((total, count))
}

fn normalized(values: Vec<f64>) -> Option<Print> {
    let length = values.iter().map(|v| v * v).sum::<f64>().sqrt();
    (length > 1e-9 && length.is_finite())
        .then(|| Print(values.iter().map(|v| (v / length) as f32).collect()))
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// A print pointing mostly along `axis`, a little along `lean`.
    pub(crate) fn print(axis: usize, lean: usize, by: f32) -> Print {
        let mut values = vec![0.0; DIMENSIONS];
        values[axis] = 1.0;
        values[lean] += by;
        Print::from_raw(&values).unwrap()
    }

    #[test]
    fn a_print_is_unit_length_and_survives_storing() {
        let raw: Vec<f32> = (0..DIMENSIONS)
            .map(|i| (i as f32 * 0.37).sin() * 3.0)
            .collect();
        let print = Print::from_raw(&raw).unwrap();
        assert!((print.cosine(&print) - 1.0).abs() < 1e-6);
        let bytes = print.to_bytes();
        assert_eq!(bytes.len(), PRINT_BYTES);
        assert_eq!(Print::from_bytes(&bytes).unwrap(), print);
        assert!(Print::from_bytes(&bytes[1..]).is_err());
        assert!(Print::from_bytes(&[0; PRINT_BYTES]).is_err());
        assert!(Print::from_raw(&[1.0; 3]).is_none());
        let mut broken = raw.clone();
        broken[5] = f32::NAN;
        assert!(Print::from_raw(&broken).is_none());
    }

    #[test]
    fn cosine_mean_and_centre() {
        let a = print(0, 1, 0.0);
        let b = print(1, 0, 0.0);
        assert!(a.cosine(&b).abs() < 1e-6);
        let mean = Print::mean([&a, &b]).unwrap();
        assert!((mean.cosine(&a) - std::f32::consts::FRAC_1_SQRT_2).abs() < 1e-6);
        assert!(Print::mean([]).is_none());
        // Two prints that both lean the same way look alike until the lean is taken out.
        let c = print(2, 3, 1.0);
        let d = print(4, 3, 1.0);
        assert!((c.cosine(&d) - 0.5).abs() < 1e-6);
        let centre = Centre::of([&c, &d]).unwrap();
        let (c2, d2) = (c.about(&centre).unwrap(), d.about(&centre).unwrap());
        assert!(c2.cosine(&d2) < -0.99, "{}", c2.cosine(&d2));
        assert!(c.about(&Centre::of([&c]).unwrap()).is_none());
    }
}
