//! How alike prints are. The network only describes the sound; these small
//! rules, which the app and the evaluation both use, turn descriptions into
//! "this sounds like what you like".

use crate::print::{Centre, Print};

/// Two uploads whose prints are at least this alike may be the same recording.
/// Set from a trial on a real diary of about 290 tracks: the true twins (one
/// recording uploaded twice) were at 0.993 and above, while different songs
/// of the same length reached 0.976.
pub const TWIN_COSINE: f32 = 0.985;
/// …and, when both lengths are known, are no further apart than this, seconds.
pub const TWIN_SECONDS: f64 = 3.0;

/// How one print is held against a set.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Aggregate {
    /// The weighted mean of its likeness to every member.
    Mean,
    /// The weighted mean of its `k` strongest likenesses (all of them when the
    /// set is smaller): near one corner of a varied taste is enough.
    Top(usize),
}

/// One member of a set: a track, its print and how much it counts.
#[derive(Debug, Clone, Copy)]
pub struct Member<'a> {
    pub track_id: u64,
    pub print: &'a Print,
    pub weight: f32,
}

/// How alike a print is to a set.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Likeness {
    /// −1…1, by the [`Aggregate`] asked for.
    pub score: f32,
    /// The member it is most like, and that cosine.
    pub nearest: u64,
    pub nearest_cosine: f32,
}

/// How alike the print of `track_id` is to `set`. A member with the same
/// track id is skipped (a track is not "like itself"), as are members of no
/// weight; `None` when nothing is left.
pub fn likeness(
    track_id: u64,
    print: &Print,
    set: &[Member<'_>],
    how: Aggregate,
) -> Option<Likeness> {
    let mut scored: Vec<(f32, f32, u64)> = set
        .iter()
        .filter(|member| member.track_id != track_id && member.weight > 0.0)
        .map(|member| (print.cosine(member.print), member.weight, member.track_id))
        .collect();
    let &(nearest_cosine, _, nearest) = scored.iter().max_by(|a, b| a.0.total_cmp(&b.0))?;
    if let Aggregate::Top(k) = how {
        scored.sort_by(|a, b| b.0.total_cmp(&a.0));
        scored.truncate(k.max(1));
    }
    let weight: f64 = scored.iter().map(|&(_, w, _)| f64::from(w)).sum();
    let total: f64 = scored
        .iter()
        .map(|&(cosine, w, _)| f64::from(cosine) * f64::from(w))
        .sum();
    Some(Likeness {
        score: (total / weight) as f32,
        nearest,
        nearest_cosine,
    })
}

/// The centre (mean) of a collection of prints, to take out of each with
/// [`Print::about`]; `None` for none.
pub fn centre<'a>(prints: impl IntoIterator<Item = &'a Print>) -> Option<Centre> {
    Centre::of(prints)
}

/// Whether two uploads are the same recording: prints at least
/// [`TWIN_COSINE`] alike and, when both lengths are known, within
/// [`TWIN_SECONDS`] of each other.
pub fn twins(a: &Print, b: &Print, seconds_a: Option<f64>, seconds_b: Option<f64>) -> bool {
    let lengths_agree = match (seconds_a, seconds_b) {
        (Some(a), Some(b)) => (a - b).abs() <= TWIN_SECONDS,
        _ => true,
    };
    lengths_agree && a.cosine(b) >= TWIN_COSINE
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::print::tests::print;

    fn member(track_id: u64, print: &Print, weight: f32) -> Member<'_> {
        Member {
            track_id,
            print,
            weight,
        }
    }

    #[test]
    fn mean_and_top_k() {
        let candidate = print(0, 1, 0.0);
        let same = print(0, 1, 0.0); // cosine 1
        let half = print(0, 1, 3f32.sqrt()); // cosine 0.5
        let other = print(2, 1, 0.0); // cosine 0
        let set = [
            member(10, &same, 1.0),
            member(11, &half, 1.0),
            member(12, &other, 2.0),
        ];
        let mean = likeness(1, &candidate, &set, Aggregate::Mean).unwrap();
        assert!((mean.score - 1.5 / 4.0).abs() < 1e-6, "{}", mean.score);
        assert_eq!(mean.nearest, 10);
        assert!((mean.nearest_cosine - 1.0).abs() < 1e-6);
        let top = likeness(1, &candidate, &set, Aggregate::Top(2)).unwrap();
        assert!((top.score - 0.75).abs() < 1e-6, "{}", top.score);
        // A k beyond the set takes all of it.
        let all = likeness(1, &candidate, &set, Aggregate::Top(10)).unwrap();
        assert!((all.score - mean.score).abs() < 1e-6);
    }

    #[test]
    fn a_track_is_not_like_itself() {
        let candidate = print(0, 1, 0.0);
        let half = print(0, 1, 3f32.sqrt());
        let set = [member(1, &candidate, 1.0), member(11, &half, 1.0)];
        let found = likeness(1, &candidate, &set, Aggregate::Top(1)).unwrap();
        assert_eq!(found.nearest, 11);
        assert!((found.score - 0.5).abs() < 1e-6);
        assert!(likeness(1, &candidate, &set[..1], Aggregate::Mean).is_none());
        assert!(likeness(1, &candidate, &[member(5, &half, 0.0)], Aggregate::Mean).is_none());
    }

    #[test]
    fn the_centre_is_the_mean() {
        let (a, b) = (print(0, 1, 0.0), print(1, 0, 0.0));
        let centre = centre([&a, &b]).unwrap();
        assert_eq!(&centre.values()[..3], [0.5, 0.5, 0.0]);
    }

    #[test]
    fn twins_need_alike_prints_and_lengths() {
        let a = print(0, 1, 0.0);
        let close = print(0, 1, 0.1); // cosine ≈ 0.995
        let far = print(0, 1, 0.5); // cosine ≈ 0.894
        // Different songs of equal length reached 0.976 on a real diary.
        let near_but_not = print(0, 1, 0.2); // cosine ≈ 0.981
        assert!(twins(&a, &close, Some(200.0), Some(202.5)));
        assert!(!twins(&a, &near_but_not, Some(200.0), Some(200.0)));
        assert!(twins(&a, &close, None, Some(10.0)));
        assert!(!twins(&a, &close, Some(200.0), Some(204.0)));
        assert!(!twins(&a, &far, None, None));
    }
}
