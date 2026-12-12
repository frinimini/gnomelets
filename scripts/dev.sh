#!/bin/bash

# Reinstall the extension and run it in a nested GNOME Shell window,
# so changes can be tested without logging out of your session.
# Requires: mutter-dev-bin (provides mutter-devkit), GNOME Shell 49+.
#
# Stop it with Ctrl+C or by closing the window. GNOME Shell ignores a plain
# Ctrl+C, so the nested shell runs in its own process group and is stopped
# with SIGTERM when this script exits.

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

"$SCRIPT_DIR/install.sh" || exit 1

echo "🪟 Starting nested GNOME Shell (close the window or press Ctrl+C to stop)..."
setsid dbus-run-session -- gnome-shell --devkit --wayland &
NESTED_PID=$!

stop_nested() {
    trap - INT TERM EXIT
    kill -TERM -- "-$NESTED_PID" 2>/dev/null
    wait "$NESTED_PID" 2>/dev/null
}
trap stop_nested INT TERM EXIT

wait "$NESTED_PID"
