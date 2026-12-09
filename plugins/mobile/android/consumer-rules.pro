# Rust finds the plugin class by name and Tauri calls its commands by
# reflection, so R8 sees none of it used: keep all of it. Getting this wrong
# breaks only the release build.
-keep class io.github.solarka892.cloudify.mobile.** { *; }

# rustls-platform-verifier's Kotlin half is called only from Rust through JNI.
-keep, includedescriptorclasses class org.rustls.platformverifier.** { *; }
