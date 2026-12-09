import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

repositories {
    // The Kotlin half of rustls-platform-verifier (the app's HTTPS checks against Android's own
    // certificate store), published by the rustls project itself.
    maven { url = uri("https://github.com/rustls/rustls-platform-verifier/raw/maven-archive/android-release-support/maven/") }
}

android {
    namespace = "io.github.solarka892.cloudify.mobile"
    compileSdk = 36

    defaultConfig {
        minSdk = 26
        consumerProguardFiles("consumer-rules.pro")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    // ActivityResult, for the sign-in activity's answer (as Tauri's own plugins do).
    implementation("androidx.appcompat:appcompat:1.7.1")
    // MediaSessionCompat, the media notification and its buttons.
    implementation("androidx.media:media:1.7.0")
    // Google sign-in for Drive in «Синхронизация» (AuthorizationClient, no client secret in the app).
    implementation("com.google.android.gms:play-services-auth:21.3.0")
    // Must match `rustls-platform-verifier-android` in Cargo.lock (0.2.0 with rustls-platform-verifier 0.7).
    implementation("org.rustls:rustls-platform-verifier:0.2.0")
    implementation(project(":tauri-android"))
}
