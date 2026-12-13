// swift-tools-version:5.9
import PackageDescription

// Cloudify's iPhone side, built into the app by Tauri's iOS project.
let package = Package(
  name: "tauri-plugin-cloudify-mobile",
  platforms: [.iOS(.v15)],
  products: [
    .library(name: "tauri-plugin-cloudify-mobile", type: .static, targets: ["CloudifyMobile"])
  ],
  dependencies: [
    .package(name: "Tauri", path: "../.tauri/tauri-api")
  ],
  targets: [
    .target(name: "CloudifyMobile", dependencies: [.byName(name: "Tauri")], path: "Sources/CloudifyMobile")
  ]
)
