#!/bin/sh
# Builds one small zip per Mac chip type, each ad-hoc signed (free, no Apple account).
set -eu
for ARCH in arm64 x64; do
  npx electron-builder --mac dir --$ARCH
  OUT="dist/mac-$ARCH"; [ "$ARCH" = x64 ] && OUT="dist/mac"
  codesign --force --deep --sign - "$OUT/NorthPole.app"
  rm -f "dist/NorthPole-mac-$ARCH.zip"
  ditto -c -k --keepParent "$OUT/NorthPole.app" "dist/NorthPole-mac-$ARCH.zip"
done
