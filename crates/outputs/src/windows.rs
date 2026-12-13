//! The MMDevice API's answers (Windows Core Audio), on this thread's own COM.

use windows::Win32::Media::Audio::{
    DEVICE_STATE_ACTIVE, IMMDeviceEnumerator, MMDeviceEnumerator, eMultimedia, eRender,
};
use windows::Win32::System::Com::{
    CLSCTX_ALL, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree,
};
use windows::core::HSTRING;

use crate::{Output, System};

pub struct Endpoints {
    enumerator: IMMDeviceEnumerator,
}

impl Endpoints {
    /// The device list, on COM set up for this thread (the watcher's own, alive for good).
    pub fn new() -> Option<Self> {
        // SAFETY: COM is set up once on this thread, which never leaves it.
        unsafe {
            CoInitializeEx(None, COINIT_MULTITHREADED).ok().ok()?;
            let enumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok()?;
            Some(Self { enumerator })
        }
    }
}

impl System for Endpoints {
    fn current(&mut self) -> Option<Output> {
        // SAFETY: plain COM calls on this thread's enumerator; the id's memory is freed after copying.
        unsafe {
            let device = self
                .enumerator
                .GetDefaultAudioEndpoint(eRender, eMultimedia)
                .ok()?;
            let raw = device.GetId().ok()?;
            let id = raw.to_string().ok();
            CoTaskMemFree(Some(raw.0.cast()));
            Some(Output {
                id: id?,
                // A jack on Windows is an endpoint of its own: the id says it all.
                headphones: None,
            })
        }
    }

    fn present(&mut self, id: &str) -> bool {
        // SAFETY: plain COM calls on this thread's enumerator.
        unsafe {
            match self.enumerator.GetDevice(&HSTRING::from(id)) {
                Ok(device) => device
                    .GetState()
                    .map_or(true, |state| state == DEVICE_STATE_ACTIVE),
                Err(_) => false,
            }
        }
    }
}
