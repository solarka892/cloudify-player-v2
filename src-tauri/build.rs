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
        if env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
            link_clang_runtime();
        }
    }
    tauri_build::build()
}

/// ONNX Runtime's CoreML part asks which macOS it runs on with `@available`,
/// which compiles to `__isPlatformVersionAtLeast` from clang's own runtime.
/// Rust links without clang's runtime, so a release build (where nothing
/// else happens to bring it in) fails to link; this adds it.
fn link_clang_runtime() {
    let Ok(out) = std::process::Command::new("clang")
        .arg("--print-runtime-dir")
        .output()
    else {
        return;
    };
    let folder = String::from_utf8_lossy(&out.stdout).trim().to_owned();
    if std::path::Path::new(&folder)
        .join("libclang_rt.osx.a")
        .exists()
    {
        println!("cargo::rustc-link-search=native={folder}");
        println!("cargo::rustc-link-lib=static=clang_rt.osx");
    }
}
