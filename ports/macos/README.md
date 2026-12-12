# Gnomelets for macOS

A macOS rewrite of the Gnomelets GNOME extension. See [PLAN.md](PLAN.md) for the
phased roadmap and how the original JS maps onto Swift.

**Scope:** Tier-1 Dock walking — characters walk along the bottom of the screen.
Runs as a menu-bar agent app (no Dock icon).

## Requirements
- A Mac (Xcode / the Swift toolchain — building is Mac-only).
- macOS 12 or later.

## Build & run
This is a Swift Package. From the `mac/` folder:

```sh
swift run
```

or open it in Xcode:

```sh
xed .
```

then Run. The app has no Dock icon (it's an `.accessory` agent); quitting it
before Phase 4's menu-bar Quit is added is done with Ctrl-C in the terminal, or
Stop in Xcode.

## Sharing with a friend (no paid Apple account)
From the `mac/` folder on a Mac:

```sh
./scripts/package.sh
```

This builds, ad-hoc signs, and produces `build/Gnomelets.dmg` (drag-to-
Applications). Send that to your friend; they do a one-time **System Settings →
Privacy & Security → "Open Anyway"**. Full steps in
[DISTRIBUTING.md](DISTRIBUTING.md).

## Menu-bar controls
No Dock icon — everything is under the menu-bar icon: Respawn, Hide/Show, Allow
Dragging, Walk on Dock (asks for Accessibility permission), and Quit.
