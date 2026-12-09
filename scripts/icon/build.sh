#!/usr/bin/env bash
# Builds every icon Cloudify ships from scripts/icon/render.swift:
#   - src-tauri/icons/macos/AppIcon.icon  the macOS 26 layered icon (Icon Composer's format)
#   - src-tauri/icons/macos/Assets.car    the same, compiled by Xcode's actool
#   - src-tauri/icons/icon.icns           older macOS
#   - src-tauri/icons/dock/{night,day}.png the Dock pictures the «Иконка» switch picks between
#   - everything else in src-tauri/icons  (Windows, Linux, Android) via `tauri icon`
#   - the iOS icon set in src-tauri/gen/apple/Assets.xcassets
# Needs macOS with Xcode 26 or newer. Run from the project's root:
#   scripts/icon/build.sh
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
icons="$root/src-tauri/icons"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

swift "$root/scripts/icon/render.swift" "$work"

# The layered icon: the wave (glass) over a plain ground.
bundle="$icons/macos/AppIcon.icon"
rm -rf "$bundle"
mkdir -p "$bundle/Assets"
cp "$work/night-background.png" "$bundle/Assets/Light.png"
cp "$work/night-mark.png" "$bundle/Assets/Wave.png"
cp "$root/scripts/icon/icon.json" "$bundle/icon.json"
mkdir -p "$work/car"
xcrun actool "$bundle" --compile "$work/car" --platform macosx \
  --minimum-deployment-target 11.0 --app-icon AppIcon \
  --output-partial-info-plist "$work/car/partial.plist" >/dev/null
cp "$work/car/Assets.car" "$icons/macos/Assets.car"

# Windows, Linux and Android from the square picture.
(cd "$root" && pnpm tauri icon "$work/night-square.png" >/dev/null)
rm -rf "$icons/ios"

# iPhone and iPad: a full square with no transparency, cut into the Xcode project's sizes.
swift "$root/scripts/icon/ios.swift" "$work/night-background.png" "$work/night-mark.png" "$work/ios.png"
(cd "$root" && pnpm tauri icon "$work/ios.png" -o "$work/ios-set" >/dev/null)
cp "$work/ios-set/ios/"*.png "$root/src-tauri/gen/apple/Assets.xcassets/AppIcon.appiconset/"

# Older macOS: the finished night picture at every size (replaces tauri's).
set_dir="$work/icon.iconset"
mkdir -p "$set_dir"
for px in 16 32 128 256 512; do
  sips -z $px $px "$work/night-mac.png" --out "$set_dir/icon_${px}x${px}.png" >/dev/null
  sips -z $((px * 2)) $((px * 2)) "$work/night-mac.png" --out "$set_dir/icon_${px}x${px}@2x.png" >/dev/null
done
iconutil -c icns "$set_dir" -o "$icons/icon.icns"

# The Dock's two pictures, at the Dock's largest size.
mkdir -p "$icons/dock"
sips -z 512 512 "$work/night-mac.png" --out "$icons/dock/night.png" >/dev/null
sips -z 512 512 "$work/day-mac.png" --out "$icons/dock/day.png" >/dev/null

echo "icons rebuilt in $icons"
