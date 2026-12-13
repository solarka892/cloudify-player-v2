// The probe: one window with a spinning ring and counters, nothing else. A switch
// sends the window 200 small messages a second from Rust, the way a busy app
// would, to see whether that is what stops the picture.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::Emitter;

static FLOOD: AtomicBool = AtomicBool::new(false);

#[tauri::command]
fn flood(app: tauri::AppHandle, on: bool) {
    let was = FLOOD.swap(on, Ordering::SeqCst);
    if on && !was {
        std::thread::spawn(move || {
            let mut n: u64 = 0;
            while FLOOD.load(Ordering::SeqCst) {
                n += 1;
                let _ = app.emit("tick", n);
                std::thread::sleep(Duration::from_millis(5));
            }
        });
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![flood])
        .run(tauri::generate_context!())
        .expect("the probe did not start");
}
