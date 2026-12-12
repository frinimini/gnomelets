#!/usr/bin/env bash
#
# Build Gnomelets.app from the Swift package, ad-hoc sign it, and zip it for
# sharing. Run on a Mac from the mac/ folder:  ./scripts/package.sh
#
set -euo pipefail

cd "$(dirname "$0")/.."

APP_NAME="Gnomelets"
BUNDLE_ID="com.gnomext.gnomelets"
BUILD_DIR="build"
APP="${BUILD_DIR}/${APP_NAME}.app"

echo "==> Syncing shared assets"
./scripts/sync-assets.sh

echo "==> Building release binary"
swift build -c release
BIN_PATH="$(swift build -c release --show-bin-path)"

echo "==> Assembling ${APP}"
rm -rf "${APP}"
mkdir -p "${APP}/Contents/MacOS"
mkdir -p "${APP}/Contents/Resources"

cp "${BIN_PATH}/${APP_NAME}" "${APP}/Contents/MacOS/${APP_NAME}"

# SwiftPM emits resources as a *.bundle next to the binary. Copy its *contents*
# into Contents/Resources, the standard place for app resources — copying the
# bundle itself left the app unable to find them (see Resources.swift).
for bundle in "${BIN_PATH}"/*.bundle; do
    [ -e "${bundle}" ] || continue
    cp -R "${bundle}"/* "${APP}/Contents/Resources/"
done

if [ ! -d "${APP}/Contents/Resources/images" ]; then
    echo "error: Contents/Resources/images is missing — the app would crash on launch" >&2
    exit 1
fi

cat > "${APP}/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key>            <string>${APP_NAME}</string>
    <key>CFBundleExecutable</key>      <string>${APP_NAME}</string>
    <key>CFBundleIdentifier</key>      <string>${BUNDLE_ID}</string>
    <key>CFBundlePackageType</key>     <string>APPL</string>
    <key>CFBundleShortVersionString</key> <string>1.0</string>
    <key>CFBundleVersion</key>         <string>1</string>
    <key>LSMinimumSystemVersion</key>  <string>12.0</string>
    <key>LSUIElement</key>             <true/>
    <key>NSHighResolutionCapable</key> <true/>
</dict>
</plist>
PLIST

# Prefer a stable signing identity: with ad-hoc signing macOS pins the
# Accessibility grant to the binary's hash, so every rebuild silently revokes it.
# See scripts/make-signing-cert.sh.
IDENTITY="Gnomelets Local Signing"
if security find-identity -v -p codesigning 2>/dev/null | grep -q "${IDENTITY}"; then
    echo "==> Signing with '${IDENTITY}'"
    codesign --force --deep --sign "${IDENTITY}" "${APP}"
else
    echo "==> Ad-hoc signing"
    echo "    Note: macOS will forget the Accessibility permission on every"
    echo "    rebuild. Run ./scripts/make-signing-cert.sh once to fix that."
    codesign --force --deep --sign - "${APP}"
fi

echo "==> Building .dmg"
DMG="${BUILD_DIR}/${APP_NAME}.dmg"
STAGING="${BUILD_DIR}/dmg"
rm -f "${DMG}"
rm -rf "${STAGING}"
mkdir -p "${STAGING}"
cp -R "${APP}" "${STAGING}/"
# Drag-to-Applications convenience shortcut inside the disk image.
ln -s /Applications "${STAGING}/Applications"

hdiutil create \
    -volname "${APP_NAME}" \
    -srcfolder "${STAGING}" \
    -ov -format UDZO \
    "${DMG}"

rm -rf "${STAGING}"

echo ""
echo "Done:"
echo "  App: ${APP}"
echo "  Dmg: ${DMG}  (send this to your friend)"
echo ""
echo "First launch on their Mac: right-click may not be enough on recent macOS —"
echo "System Settings > Privacy & Security > 'Open Anyway'. See DISTRIBUTING.md."
