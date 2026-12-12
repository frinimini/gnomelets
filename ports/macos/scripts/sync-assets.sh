#!/usr/bin/env bash
#
# Copy the shared sprites into the Swift package.
#
# The repository's src/images is the single source of truth for every platform. Swift
# Package Manager insists resources live inside the target directory and copies a
# symlink as a symlink (leaving a dangling link in the bundle), so the assets are
# mirrored in rather than linked. The mirror is generated and gitignored.
set -euo pipefail

cd "$(dirname "$0")/.."
SRC="../../src/images"
DEST="Sources/Gnomelets/Resources/images"

if [ ! -d "$SRC" ]; then
    echo "error: shared sprites not found at $(cd ../.. && pwd)/src/images" >&2
    exit 1
fi

mkdir -p "$(dirname "$DEST")"
# --delete so a character removed from src/images disappears here too. The Doom Pack
# characters and the Claude pet need the GNOME extension's engine (animation manifests,
# combat, 32 frames), so the macOS app leaves them out.
rsync -a --delete --exclude '.DS_Store' \
    --exclude 'Claude' --exclude 'DoomSlayer' --exclude 'DoomEternal' --exclude 'Imp' --exclude 'Imp2' \
    --exclude 'Cacodemon' --exclude 'LostSoul' --exclude 'Pinky' --exclude 'Daisy' \
    "$SRC/" "$DEST/"
echo "synced $(find "$DEST" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ') characters from shared assets"
