# Sharing Gnomelets with a friend

No paid Apple Developer account needed. The app is ad-hoc signed, not notarized,
so the first launch takes one manual "Open Anyway" — after that it just works.

## You (the builder)
On your Mac, from the `mac/` folder:

```sh
./scripts/package.sh
```

This produces `build/Gnomelets.dmg`. Send that to your friend.

### One-time: a stable signing identity
```sh
./scripts/make-signing-cert.sh
```
Without this the app is ad-hoc signed, which has no certificate — so macOS
remembers the Accessibility grant by hashing the binary, and **every rebuild
silently revokes it**. Worse, re-granting in System Settings often reuses the
stale hash, so it looks like the permission just doesn't work. Signing with a
certificate fixes that; `package.sh` picks it up automatically.

It does not remove the recipient's "Open Anyway" step — that needs notarization
and a paid account.

## Your friend (first launch)
1. Open **Gnomelets.dmg** and drag **Gnomelets.app** onto the **Applications**
   shortcut inside it.
2. Launch it from Applications. macOS refuses the first time with
   **"Apple can't check app for malicious software"** — expected, and it only
   means the app isn't notarized, not that anything is wrong with it. The dialog
   offers only *Move to Trash* and *Done*; choose **Done**.
3. Open **System Settings → Privacy & Security** and scroll to **Security**.
   There will be a line reading *"Gnomelets was blocked to protect your Mac"*
   with an **Open Anyway** button. Click it, authenticate, then confirm **Open**.

   On macOS 15 and later, right-click → Open does *not* work for this message —
   Privacy & Security is the only route.
4. If the button doesn't appear, strip the download flag in Terminal instead:
   ```sh
   xattr -dr com.apple.quarantine /Applications/Gnomelets.app
   ```
5. The app asks **"Let Gnomelets walk on your Dock?"**. Click **Open Settings**
   and switch **Gnomelets** on under **Privacy & Security → Accessibility**.
   This is what lets it read where the Dock is, so the cat can stand on it and
   jump up onto it. It takes effect within a second — no relaunch needed.
6. Done — one cat appears. There's no Dock icon; control it from the menu-bar
   icon (Respawn / Hide / Characters / How Many / Dragging / Walk on Dock / Quit).

## About the Accessibility permission
Dock walking is **on by default**, and it's the only thing the permission is
used for — reading the Dock's position and size. Declining is fine: the
character still roams, but along the bottom of the screen, passing in front of
the Dock instead of standing on it.

You're only asked once. If you decline and change your mind, toggle
**Walk on Dock** in the menu and it asks again. While the permission is missing
that menu item reads **"Walk on Dock — needs Accessibility"**.

One quirk of ad-hoc signing: because the app isn't signed with a developer
certificate, a **rebuilt** copy of the app counts as a different app to macOS,
so the Accessibility switch may need turning off and on again after an update.

## Uninstalling
There's no installer, so there's no uninstaller either — an install is just the
`.app` plus a preferences file, a saved-position file, and the Accessibility
grant. To clear all of it:

```sh
./scripts/uninstall.sh                  # app, settings, saved state, permission
./scripts/uninstall.sh --keep-settings  # leave preferences in place
```

By hand it's: quit from the menu bar, drag **Gnomelets.app** to the Trash, then

```sh
defaults delete com.gnomext.gnomelets
rm -rf ~/Library/Application\ Support/Gnomelets
tccutil reset Accessibility com.gnomext.gnomelets
```

## Why the one-time hassle?
The warning disappears only with notarization, which needs the $99/year Apple
Developer Program. For a couple of friends, the one-time "Open Anyway" is the
trade-off for skipping that.
