use std::env;

/// Whether the target can hear («Слух»): ONNX Runtime has prebuilt libraries
/// for it. Twin: the `[target.'cfg(...)'.dependencies] ear` table in
/// `Cargo.toml`, which turns on `ear/model` for exactly these targets; the
/// two must name the same list.
fn hears() -> bool {
    let read = |key: &str| env::var(key).unwrap_or_default();
    let (os, arch, abi) = (
        read("CARGO_CFG_TARGET_OS"),
        read("CARGO_CFG_TARGET_ARCH"),
        read("CARGO_CFG_TARGET_ENV"),
    );
    let arm_or_x86 = arch == "x86_64" || arch == "aarch64";
    match os.as_str() {
        "macos" => arch == "aarch64",
        "windows" => abi == "msvc" && arm_or_x86,
        "linux" => abi == "gnu" && arm_or_x86,
        _ => false,
    }
}

fn main() {
    // `cfg(hearing)`: the network is linked in (see `src/ears.rs`).
    println!("cargo::rustc-check-cfg=cfg(hearing)");
    if hears() {
        println!("cargo::rustc-cfg=hearing");
    }
    tauri_build::build()
}
