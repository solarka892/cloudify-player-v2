//! Core Audio's answers, through its C functions.

use std::ffi::c_void;

use crate::{Output, System};

type ObjectId = u32;

#[repr(C)]
struct Address {
    selector: u32,
    scope: u32,
    element: u32,
}

#[link(name = "CoreAudio", kind = "framework")]
unsafe extern "C" {
    fn AudioObjectGetPropertyDataSize(
        object: ObjectId,
        address: *const Address,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: *mut u32,
    ) -> i32;
    fn AudioObjectGetPropertyData(
        object: ObjectId,
        address: *const Address,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: *mut u32,
        data: *mut c_void,
    ) -> i32;
}

const fn code(name: &[u8; 4]) -> u32 {
    u32::from_be_bytes(*name)
}

const SYSTEM_OBJECT: ObjectId = 1;
const SCOPE_GLOBAL: u32 = code(b"glob");
const SCOPE_OUTPUT: u32 = code(b"outp");
const ELEMENT_MAIN: u32 = 0;
const DEFAULT_OUTPUT: u32 = code(b"dOut");
const DEVICES: u32 = code(b"dev#");
const DATA_SOURCE: u32 = code(b"ssrc");
/// The data source of a headphone jack.
const HEADPHONES: u32 = code(b"hdpn");

fn read_u32(object: ObjectId, selector: u32, scope: u32) -> Option<u32> {
    let address = Address {
        selector,
        scope,
        element: ELEMENT_MAIN,
    };
    let mut value = 0u32;
    let mut size = size_of::<u32>() as u32;
    // SAFETY: `address` and `value` live through the call, and `size` says how big `value` is.
    let status = unsafe {
        AudioObjectGetPropertyData(
            object,
            &address,
            0,
            std::ptr::null(),
            &mut size,
            (&raw mut value).cast(),
        )
    };
    (status == 0 && size == size_of::<u32>() as u32).then_some(value)
}

fn devices() -> Option<Vec<ObjectId>> {
    let address = Address {
        selector: DEVICES,
        scope: SCOPE_GLOBAL,
        element: ELEMENT_MAIN,
    };
    let mut size = 0u32;
    // SAFETY: `address` and `size` live through the call.
    let status = unsafe {
        AudioObjectGetPropertyDataSize(SYSTEM_OBJECT, &address, 0, std::ptr::null(), &mut size)
    };
    if status != 0 {
        return None;
    }
    let mut ids = vec![0 as ObjectId; size as usize / size_of::<ObjectId>()];
    let mut size = (ids.len() * size_of::<ObjectId>()) as u32;
    // SAFETY: `ids` has room for `size` bytes, and Core Audio writes no more than that.
    let status = unsafe {
        AudioObjectGetPropertyData(
            SYSTEM_OBJECT,
            &address,
            0,
            std::ptr::null(),
            &mut size,
            ids.as_mut_ptr().cast(),
        )
    };
    if status != 0 {
        return None;
    }
    ids.truncate(size as usize / size_of::<ObjectId>());
    Some(ids)
}

pub struct CoreAudio;

impl System for CoreAudio {
    fn current(&mut self) -> Option<Output> {
        let device = read_u32(SYSTEM_OBJECT, DEFAULT_OUTPUT, SCOPE_GLOBAL)?;
        if device == 0 {
            return None;
        }
        Some(Output {
            id: device.to_string(),
            // Devices without sources (most) say nothing about a jack.
            headphones: read_u32(device, DATA_SOURCE, SCOPE_OUTPUT)
                .map(|source| source == HEADPHONES),
        })
    }

    fn present(&mut self, id: &str) -> bool {
        let Ok(id) = id.parse::<ObjectId>() else {
            return false;
        };
        // Not knowing is not «gone»: no pause on a hiccup.
        devices().is_none_or(|all| all.contains(&id))
    }
}
