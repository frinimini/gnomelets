#!/bin/bash

# Reinstall the extension and run it in a nested GNOME Shell window,
# so changes can be tested without logging out of your session.
# Requires: mutter-dev-bin (provides mutter-devkit), GNOME Shell 49+.

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

"$SCRIPT_DIR/install.sh" || exit 1

echo "🪟 Starting nested GNOME Shell (close the window or press Ctrl+C to stop)..."
exec dbus-run-session -- gnome-shell --devkit --wayland
