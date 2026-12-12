#!/usr/bin/env bash
#
# Remove Gnomelets and everything it leaves behind. There is no installer, so
# an "install" is just an .app plus a few files — this cleans up all of them.
#
#   ./scripts/uninstall.sh          # remove the app, settings and saved state
#   ./scripts/uninstall.sh --keep-settings   # leave preferences alone
set -euo pipefail

BUNDLE_ID="com.gnomext.gnomelets"
KEEP_SETTINGS=false
[ "${1:-}" = "--keep-settings" ] && KEEP_SETTINGS=true

echo "==> Quitting Gnomelets"
pkill -f "Gnomelets.app" 2>/dev/null && echo "    stopped" || echo "    wasn't running"

echo "==> Removing the app"
for app in /Applications/Gnomelets.app "$HOME/Applications/Gnomelets.app" \
           "$(cd "$(dirname "$0")/.." && pwd)/build/Gnomelets.app"; do
    if [ -d "$app" ]; then
        rm -rf "$app"
        echo "    removed $app"
    fi
done

echo "==> Removing saved character positions"
rm -rf "$HOME/Library/Application Support/Gnomelets"

if [ "$KEEP_SETTINGS" = true ]; then
    echo "==> Keeping preferences (--keep-settings)"
else
    echo "==> Removing preferences"
    defaults delete "$BUNDLE_ID" 2>/dev/null || true
    rm -f "$HOME/Library/Preferences/${BUNDLE_ID}.plist"
fi

echo "==> Revoking the Accessibility permission"
# Leaving this behind would mean a reinstall inherits a grant the user never
# knowingly gave it.
tccutil reset Accessibility "$BUNDLE_ID" 2>/dev/null || true

echo
echo "Gone. Two things deliberately left alone:"
echo "  - The 'Gnomelets Local Signing' certificate in your login keychain."
echo "    Remove it via Keychain Access if you're done building the app."
echo "  - This source checkout."
