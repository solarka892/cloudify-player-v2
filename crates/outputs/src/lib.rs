//! Headphones pulled out, on a computer.
//!
//! A phone tells apps when its sound is about to come out of the speaker
//! (Android's «becoming noisy», the iPhone's «old device unavailable»). A
//! computer has no such word, so [`watch`] looks at the system's output once
//! a second and calls back when the output that was playing **went away**:
//!
//! - the default output changed and the old one is no longer there (a USB or
//!   Bluetooth headset gone; on an Apple-silicon Mac the jack's «External
//!   Headphones» is a device of its own and goes too);
//! - or the same device switched from its headphone jack to something else
//!   (an Intel Mac's one device with two sources).
//!
//! Choosing another output by hand leaves the old one there, so it does not
//! count. On macOS this reads Core Audio, on Windows the MMDevice API; on
//! Linux nothing is watched yet (PulseAudio and PipeWire differ), and
//! [`watch`] does nothing.

// On Linux the watching parts are kept for the day it is watched, and only the tests use them.
#![cfg_attr(not(any(target_os = "macos", windows)), allow(dead_code))]

use std::time::Duration;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(windows)]
mod windows;

/// How often the output is looked at.
const EVERY: Duration = Duration::from_secs(1);

/// The output sound goes to now.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Output {
    /// The device: stable while it is plugged in.
    pub id: String,
    /// Whether it plays through a headphone jack, when the device says.
    pub headphones: Option<bool>,
}

/// What a system can be asked.
trait System {
    /// The default output now; `None` when there is none (or the system did not answer).
    fn current(&mut self) -> Option<Output>;
    /// Whether the device `id` is still plugged in.
    fn present(&mut self, id: &str) -> bool;
}

/// Whether going from `before` to `now` means the music would come out somewhere unasked.
fn went_away(before: &Output, now: Option<&Output>, still_there: impl FnOnce() -> bool) -> bool {
    match now {
        // No output at all: nothing will play aloud, but the old one is gone all the same.
        None => !still_there(),
        Some(now) if now.id == before.id => {
            before.headphones == Some(true) && now.headphones != Some(true)
        }
        Some(_) => !still_there(),
    }
}

/// Follows the outputs of `system` forever, calling `gone` each time one went away.
fn follow(mut system: impl System, gone: impl Fn()) -> ! {
    let mut last = system.current();
    loop {
        std::thread::sleep(EVERY);
        let now = system.current();
        if let Some(before) = &last
            && now.as_ref() != Some(before)
            && went_away(before, now.as_ref(), || system.present(&before.id))
        {
            gone();
        }
        // A moment with no answer keeps the last known output, so a hiccup is not a change.
        if now.is_some() {
            last = now;
        }
    }
}

/// Starts watching on a thread of its own; `gone` is called from that thread.
/// Returns `false` (and does nothing) where outputs are not watched.
pub fn watch(gone: impl Fn() + Send + 'static) -> bool {
    #[cfg(target_os = "macos")]
    {
        std::thread::Builder::new()
            .name("outputs".into())
            .spawn(move || follow(macos::CoreAudio, gone))
            .is_ok()
    }
    #[cfg(windows)]
    {
        std::thread::Builder::new()
            .name("outputs".into())
            .spawn(move || match windows::Endpoints::new() {
                Some(system) => follow(system, gone),
                None => eprintln!("cloudify: the sound outputs cannot be watched"),
            })
            .is_ok()
    }
    #[cfg(not(any(target_os = "macos", windows)))]
    {
        let _ = gone;
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn out(id: &str, headphones: Option<bool>) -> Output {
        Output {
            id: id.into(),
            headphones,
        }
    }

    #[test]
    fn a_headset_unplugged_is_gone() {
        assert!(went_away(
            &out("usb", None),
            Some(&out("speakers", None)),
            || false
        ));
    }

    #[test]
    fn another_output_chosen_by_hand_is_not() {
        assert!(!went_away(
            &out("usb", None),
            Some(&out("speakers", None)),
            || true
        ));
    }

    #[test]
    fn plugging_headphones_in_is_not() {
        assert!(!went_away(
            &out("mac", Some(false)),
            Some(&out("mac", Some(true))),
            || true
        ));
        assert!(!went_away(
            &out("speakers", None),
            Some(&out("jack", None)),
            || true
        ));
    }

    #[test]
    fn the_jack_on_the_same_device_pulled_out_is_gone() {
        assert!(went_away(
            &out("mac", Some(true)),
            Some(&out("mac", Some(false))),
            || true
        ));
    }

    #[test]
    fn no_output_left_after_the_last_one_went() {
        assert!(went_away(&out("bt", None), None, || false));
    }
}

#[cfg(all(test, target_os = "macos"))]
mod live {
    use super::*;

    /// Asks this Mac for real: `cargo test -p outputs -- --ignored --nocapture`.
    #[test]
    #[ignore = "asks the computer's own sound system"]
    fn this_mac_answers() {
        let mut system = macos::CoreAudio;
        let now = system.current().expect("a default output");
        println!("{now:?}");
        assert!(system.present(&now.id));
        assert!(!system.present("999999"));
    }
}
