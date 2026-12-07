#!/bin/sh
# Cargo's runner on macOS (see .cargo/config.toml): signs the app binary with a
# stable code-signing identity, then runs whatever cargo asked to run.
#
# The identity: $CLOUDIFY_SIGN_IDENTITY if set (a name or a SHA-1 hash, or "-"
# to skip), else the first "Apple Development" or "Developer ID Application"
# certificate in the keychain. Only the app is signed, not test binaries.
binary="$1"

if [ "$(basename "$binary")" = "cloudify" ] && [ "${CLOUDIFY_SIGN_IDENTITY:-}" != "-" ]; then
  identity="${CLOUDIFY_SIGN_IDENTITY:-}"
  if [ -z "$identity" ]; then
    identity=$(security find-identity -v -p codesigning 2>/dev/null |
      grep -E '"(Apple Development|Developer ID Application):' |
      head -n 1 | awk '{print $2}')
  fi
  if [ -n "$identity" ]; then
    codesign --force --sign "$identity" --identifier io.github.solarka892.cloudify "$binary" 2>/dev/null ||
      echo "dev-run: could not sign the app; the Keychain may ask for the password again" >&2
  fi
fi

exec "$@"
