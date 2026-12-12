# Gnomelets for macOS — Port Plan

A macOS rewrite of the GNOME Shell extension. **Scope: Tier-1 Dock walking** —
characters walk along the bottom of the screen (where the Dock lives), no
per-window landing or z-order interleaving. Tier-2 (real Dock geometry) and
extras are later, optional phases.

Target: a lightweight menu-bar agent app, shared with a friend as a `.zip`
(no paid Apple Developer account — see Phase 7).

---

## What ports from where

| GNOME source        | Fate on macOS                                                        | Effort |
|---------------------|----------------------------------------------------------------------|--------|
| `utils.js`          | **Direct port** — constants + `State` enum → `Constants.swift`       | Trivial |
| `gnomelet.js` physics / state machine / jump-AI math | **Direct port** of the logic → `Gnomelet.swift` | Easy   |
| `gnomelet.js` rendering / DnD / reparenting | **Replaced** — Clutter/St → AppKit/Core Animation      | Rewrite |
| `manager.js` tick loop / spawn / persistence | **Ported concept** → `Manager.swift`                | Medium  |
| `manager.js` sprite loading (GdkPixbuf) | **Replaced** — `NSImage` from bundle resources           | Easy    |
| `manager.js` window list (Meta) | **Dropped** (Tier 1) / replaced by Dock query (Tier 2)           | —       |
| `extension.js`      | **Replaced** — `NSApplication` lifecycle → `AppDelegate.swift`       | Easy    |
| `indicator.js`      | **Replaced** — `NSStatusItem` menu-bar menu → `StatusMenu.swift`     | Easy    |
| `prefs.js` + schema | **Replaced** — `UserDefaults` + a small settings window (later)      | Medium  |
| `images/*`          | **Reused as-is** — copied into the app bundle's Resources            | Free    |

**The easy ports** (do these first, they're the heart of the toy): `utils.js`
and the physics/state/animation logic in `gnomelet.js`. Everything GNOME-specific
gets swapped for a macOS equivalent, not translated line-for-line.

---

## Where the Mac becomes required

Everything below can be **written here on Linux**. The MacBook is only needed to:
- **build** (Xcode / Swift toolchain — Mac-only),
- **run & see** it (no macOS desktop here to test an overlay),
- **package** the `.zip` / `.dmg`.

Expect one "fix the build errors" round on the Mac, since none of this compiles here.

---

## Phase 0 — Project skeleton
**Goal:** an empty always-on-top, click-through, transparent overlay window that
covers the screen and shows nothing yet. Proves the window plumbing works.

- Choose build shape: plain Swift files + `Package.swift` now (editable here),
  opened as an Xcode app target on the Mac. (Decision noted; both work.)
- `AppDelegate.swift`: `NSApplication` as an **agent app** (`LSUIElement = true`,
  no Dock icon).
- Overlay `NSWindow`/`NSPanel`: borderless, `backgroundColor = .clear`,
  `ignoresMouseEvents = true` (until Phase 6), `level = .floating` (above normal
  windows), spans the active screen, `collectionBehavior` set so it shows on all
  Spaces.
- `Info.plist` with `LSUIElement`.

**Done when:** app launches, no Dock icon, an invisible full-screen overlay exists.

## Phase 1 — Draw one sprite
**Goal:** a single static character rendered on the overlay at the right size.

- Copy `../images/` into the app bundle Resources.
- Sprite loader: `NSImage` per frame (`0.png`–`7.png`), respecting the folder
  convention (0–3 walk, 4 idle, 5 jump/fall, 6–7 optional drag).
- A `CALayer`/`NSView` that draws the current frame, retina-aware, with the
  configured scale.

**Done when:** one character sits on screen at the correct size and resolution.

## Phase 2 — Port the physics & animation (the fun part)
**Goal:** the character walks, idles, falls, and jumps along the **screen bottom
baseline** — Tier-1 behaviour, Dock ignored.

- `Constants.swift`: port `UPDATE_INTERVAL_MS = 50`, `GRAVITY = 2`,
  `WALK_SPEED = 3`, and the `State` enum from `utils.js`.
- `Gnomelet.swift`: port the state machine (FALLING / WALKING / IDLE / JUMPING),
  per-frame integration (`vy += GRAVITY`, position update), edge/floor collision
  against the screen bottom, facing + sprite-frame selection with horizontal
  mirroring. Port the jump-reachability math (`jumpReachX`, `maxJumpHeight`) even
  though there's nothing above to jump to yet — it drives edge-jump behaviour.
- A ~20 FPS tick (`Timer`/`CVDisplayLink`) driving `update()`.
- Note: macOS screen coordinates have the **origin at bottom-left** (GNOME is
  top-left) — flip Y during the port.

**Done when:** a character convincingly walks and idles along the bottom of the
screen, matching the GNOME feel.

## Phase 3 — Manager & population
**Goal:** many characters, random types, one shared loop.

- `Manager.swift`: port `manager.js`'s single shared tick calling `update()` on
  each gnomelet (no per-character timers). Spawn N from a configurable count,
  random character folder selection, handle screen-resolution / multi-monitor
  bounds.

**Done when:** N characters roam the bottom edge, drawn from the selected types.

## Phase 4 — Menu-bar controls & settings
**Goal:** the `indicator.js` + `prefs.js` equivalents.

- `StatusMenu.swift`: `NSStatusItem` with Respawn / Show-Hide toggle / Quit
  (and later, Settings…).
- `UserDefaults` for count, scale, jump power, selected characters.
- Persist positions to a JSON in Application Support on quit, restore on launch
  (port the `gnomelets-state.json` cache idea).

**Done when:** menu-bar menu works and settings/positions survive a restart.

## Phase 5 — Drag & throw *(optional)*
**Goal:** pick up and toss a character with momentum.

- Toggle `ignoresMouseEvents` / hit-test only the character regions so clicks
  elsewhere pass through.
- Track mouse drag, compute release velocity from recent movement (port the
  momentum-throw logic conceptually), hand `vy/vx` back to the physics on release.

**Done when:** you can grab a character and fling it.

## Phase 6 — Tier-2: walk on the *real* Dock *(optional, bigger)*
**Goal:** land on the actual Dock, following autohide / side positions.

- Request **Accessibility permission** (`AXIsProcessTrusted`), with a friendly
  prompt.
- Query the Dock (`com.apple.dock`) via the Accessibility API for orientation
  (bottom/left/right), autohide state, and tile frames.
- Use that rect as the walkable platform instead of the fixed baseline; react to
  the Dock moving/hiding.

**Done when:** characters track and sit on the real Dock wherever it is.

## Phase 7 — Package & share with a friend
**Goal:** a `.zip` your friend can run, no $99 account.

- Build a Release `.app` in Xcode.
- Ad-hoc code-sign (or free personal-team sign).
- Zip the `.app` (a `.dmg` is optional polish).
- Include a short note for the friend: **System Settings → Privacy & Security →
  "Open Anyway"**, or `xattr -dr com.apple.quarantine Gnomelets.app` — one-time
  Gatekeeper step because it isn't notarized.

**Done when:** friend double-clicks, does the one-time "Open Anyway", and gnomelets
walk their Dock.

---

## Suggested order to actually ship something small fast
0 → 1 → 2 gets you a visible walking character (the demo-able core).
3 → 4 makes it a real little app.
5, 6 are polish/stretch. 7 whenever you want to hand it over.
