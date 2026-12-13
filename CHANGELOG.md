# Changelog

This fork of [ihpled/gnomelets](https://github.com/ihpled/gnomelets) merges the features of the community forks. Each entry names whose work it is; the full list with fork links is in [CREDITS.md](CREDITS.md). The code is GPL-3.0, with the exception of the Guybrush artwork (see CREDITS.md).

## 2.2.1 (2026-12-13)

### Changed

- The ladybug (Dot) is redrawn with a spotted shaded shell, a white face patch with a bold eye, antennae, legs that step and wings that open when it jumps. Same animations as before.

## 2.2.0 (2026-12-13)

### Added

- A detailed new bee (Glim): striped body, stinger, veined wings, antennae and a bold eye, with the same animations.
- Garden characters are regular characters, and floating characters (Nimbus, Glim) can be dragged and thrown. They keep drifting where they land.

### Changed

- Redrew every character made for this fork (Marlow, Pip, Clover, Hoot, Pocket, Ripple, Dumpling, Mochi, Sprout, Pebble and the garden characters) in chunky pixel art with a dark outline and a limited palette, to match the Kitten. The seven critters were rebuilt with smaller heads and small eyes and keep a 44-frame pose set each (walk, run, idle, sleep with breathing, wake, picked up, jump, fall, landing). Every character's canvas was also resized so its on-screen size is consistent: cats, fox and lamb largest, small animals and bugs smaller.
- Retired Tuxedo Cat, Tux, Squirrel, Mouse, Guybrush, Bunny and Black Kitten. Seven new original characters (Marlow the fox, Pip the chick, Clover the lamb, Hoot the owl, Pocket the raccoon cub, Ripple the frog and Dumpling the duck) take over their roles in the chase, gift, steal and bow interactions. This also drops the Guybrush artwork, which had no known license.

- Every character now has a consistent on-screen size (a chick is smaller than a cat) and stands on the ground with no gap under its feet.
- The Garden Pack is no longer a separate pack: the garden characters are regular characters in the list, and their skills (combat, portals, window and cursor reactions, pet companions) are switches under **Behavior**. The pack switch is gone and the Packs tab is now **Claude Pet**.

## 2.1.1

### Changed

- Reorganized README with a character gallery and walk preview. The extension code is the same as 2.1.0.

## 2.1.0

### Changed

- The optional pack is now the **Garden Pack**, with an original cast (Thimble, Thornling, Puffweed, Nimbus, Glim, Truffle, Dot) in place of the earlier fan art. The engine and its switches are unchanged.

### Added

- **Tabbed preferences** (Characters, Display, Behavior, Packs, Advanced) with icons, a wider window and search.
- **Motion Frame Rate** option (30, 60 or 120 FPS, default 60): characters are moved smoothly between logic updates at the chosen rate.
- Calm companions Mochi, Sprout and Pebble, with picked-up, sleepy, waking and landing animations. Original art by frinimini with Claude, GPL-3.0.

### Fixed

- `scripts/install.sh` no longer overwrites files the running GNOME Shell has open. Installing over a running shell after a settings change could crash it and log you out.

### License

GPL-3.0. The Garden Pack and calm companion art is original to this fork; the engine behind the pack is carlosbrito92's. See CREDITS.md.

## 2.0.0

First release of this fork. It starts from upstream `dbc36b0` (GNOME Shell 45 to 51).

### Added

- **New characters.** Bunny (Amgad Ezzat), Black Kitten (6MA-606), Siamese Kitten and Tuxedo Cat (Peter Atef), and Guybrush (marcomilone's fork; the artwork has no known license, see CREDITS.md).
- **Cleaned Kitten sprites** without a colour fringe (Peter Atef).
- **Wrap-around screen edges** with a switch, and balanced character spawning (Peter Atef; the idea of a switch is from 6MA-606).
- **Right-click menu** with Stay Idle, Respawn and Settings; **run and sleep states** with adjustable walk, run, idle and sleep probabilities and run speed; an **Open Images Folder** button (6MA-606).
- **Death by High Falls and Death by Click**, with a particle splat effect, both off by default (marcomilone).
- **Pet interactions:** chase and flee between species (ki11e6), and fight, gift, steal and present acts (arunpravinnn), with one on/off switch. The new cats and Bunny take part.
- **Claude Agent Pet**, off by default: click, drag, toss, a right-click menu, optional chat through the local `claude` CLI, and mood changes from a state file (raghavburtony-creator).
- **Doom Pack**, off by default, with a switch for each feature: combat, portals from new windows, window reactions, cursor reactions and pet companions. It adds the Doom Slayer (classic and Eternal), Imp, Imp2, Cacodemon, Lost Soul, Pinky and Daisy, an `animations.json` manifest for any number of frames, and unit tests (carlosbrito92). The Doom characters are unofficial fan art.
- **Ports** in `ports/`: a macOS menu-bar app (Peter Atef) and a KDE Plasma 6 KWin script (carlosbrito92). They are separate apps and were not built or run here.
- **Development tooling:** `scripts/dev.sh` runs the extension in a nested GNOME Shell, so Wayland needs no logout; `CREDITS.md`, this changelog and an extended README.

### Changed

- The extension version is now 2000 (name 2.0.0), so GNOME Shell does not replace it with the published upstream release.
- The metadata points to this fork.
- Characters can now have frames 0 to 13 (sleep 8 to 9, run 10 to 13) or up to 32 frames, or a manifest with more.

### Fixed

- No more errors when the shell has no monitor yet (a nested shell still starting).
- A character that wraps around keeps its identity instead of respawning as a random one.

### License

GPL-3.0, the same as upstream. Copyright of the original work stays with its authors; modifications in this fork are Copyright (C) 2026 frinimini.
