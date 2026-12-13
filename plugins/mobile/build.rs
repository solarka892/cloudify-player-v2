// The plugin has no commands of its own for the window: the app's Rust calls
// the Kotlin side directly. The Android library lives in ./android, the iOS one in ./ios.
const COMMANDS: &[&str] = &[];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .android_path("android")
        .ios_path("ios")
        .build();
}
