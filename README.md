<h1 align="center">Gnomelets</h1>

<p align="center">
  Small animated 2D characters that roam your GNOME desktop.<br>
  They fall, walk along your windows and dock, jump, nap, chase each other and can be picked up and thrown.
</p>

<p align="center">
  <a href="https://github.com/frinimini/gnomelets/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/frinimini/gnomelets?color=2f7fe0"></a>
  <img alt="GNOME Shell 45 to 51" src="https://img.shields.io/badge/GNOME%20Shell-45%20to%2051-4a86cf">
  <a href="LICENSE"><img alt="License GPL-3.0" src="https://img.shields.io/badge/license-GPL--3.0-2fa84f"></a>
</p>

<p align="center"><img src="docs/walk.gif" alt="Calm companions and garden characters walking" width="560"></p>

https://github.com/user-attachments/assets/2a6e47ec-c063-4d65-87ba-e7559144d641

This is an extended fork of [ihpled/gnomelets](https://github.com/ihpled/gnomelets) that merges the best features of the community forks and adds original characters. Every contribution is credited in [CREDITS.md](CREDITS.md) and the changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Contents

- [Highlights](#highlights)
- [Quick start](#quick-start)
- [Characters](#characters)
- [Settings](#settings)
- [Garden characters](#garden-characters)
- [Claude Agent Pet](#claude-agent-pet)
- [Adding custom characters](#adding-custom-characters)
- [Ports](#ports)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [License and credits](#license-and-credits)

## Highlights

| | |
| --- | --- |
| **Lifelike movement** | Gravity, landing on windows and docks (Dash to Dock, Dash to Panel), smart jumps between surfaces, multi-monitor support, and a smooth 30, 60 or 120 FPS motion rate. |
| **Hands-on** | Pick characters up and fling them with momentum, right-click for *Stay Idle*, *Respawn* and *Settings*. |
| **Alive** | Walk, run, idle and sleep states with adjustable odds; characters chase, fight, give gifts, steal and bow when they meet. |
| **Calm or playful** | Gentle companions that breathe and nap, or the garden characters with playful skirmishes. |
| **Yours** | State is remembered across restarts, screen edges can wrap around, and you can add your own characters. |
| **Optional extras** | Claude Agent Pet (off by default), gore options (off by default), top bar menu. |

## Quick start

### From a release package

1.  Download `gnomelets.zip` from the [releases](https://github.com/frinimini/gnomelets/releases) page.
2.  Install and enable it:
    ```bash
    gnome-extensions install --force gnomelets.zip
    gnome-extensions enable gnomelets@mcast.gnomext.com
    ```
3.  Restart GNOME Shell so it finds the extension: log out and back in on Wayland, or press `Alt+F2`, type `r` and press Enter on X11.
4.  Open the settings and choose your favorite gnomelets.

### From source

```bash
git clone https://github.com/frinimini/gnomelets.git
cd gnomelets
scripts/install.sh          # compiles the schema and copies the extension to ~/.local/share/gnome-shell/extensions/
gnome-extensions enable gnomelets@mcast.gnomext.com
```

Then restart GNOME Shell as above. `scripts/install.sh --zip` and `scripts/pack.sh` build a zip package in `temp/` instead (needs `zip`). After updating, restart GNOME Shell again: disabling and enabling the extension is not enough, because the running shell keeps the previously loaded JavaScript modules in memory.

## Characters

Over twenty characters ship with the extension, plus your own and the optional Claude pet. Tick the ones you want in the settings; with several ticked they spawn evenly.

![All characters](docs/characters.png)

The images are made from the extension's own art.

| Character | Notes | Source |
| --- | --- | --- |
| Santa, Kitten, Puppy | The original characters | ihpled/gnomelets |
| Siamese Kitten | | Peter Atef |
| Mochi, Sprout, Pebble | Calm companions: gentle walk, breathing, long naps, reactions to being picked up | original, this fork |
| Marlow, Pip, Clover, Hoot, Pocket, Ripple, Dumpling | A fox, chick, lamb, owl, raccoon cub, frog and duck: detailed vector art with walk, run, nap, pick-up, jump, fall and landing poses | original, this fork |
| Mochi, Sprout, Pebble | Calm companions: gentle walk, breathing, long naps, reactions to being picked up | original, this fork |
| Claude | Optional pet, not in the list; set *Number of Claude Pets* | raghavburtony-creator |
| Thimble, Thornling, Nimbus and more | The garden characters, with playful skills (see below) | original art, this fork; skills engine by carlosbrito92 |

## Settings

The preferences window has five tabs and a search button.

| Tab | What you can set |
| --- | --- |
| **Characters** | Which characters appear (the list updates with any new folder in `images`), how many gnomelets roam, and their size. |
| **Display** | *Spawn Offset from Top*; *In Front of Maximized* (Allow, Partial or Disallow: Partial hides gnomelets only while a maximized or full-screen window is focused, Disallow keeps them behind such windows); *In Front of Dock* and *Dock Support* (Dash to Dock (Ubuntu Dock), Dash to Panel or None); *Show Menu Indicator* for the top bar menu; *Motion Frame Rate* (30, 60 default, or 120 FPS; speeds stay the same, only the smoothness changes). |
| **Behavior** | *Jump Power*; *Allow Interaction* (dragging and the right-click menu); *Pet Interactions* (on by default); *Wrap Around Screen Edges* (on by default; off makes them bounce off the walls); *Behavior Probabilities* for walking, running, idling and sleeping, plus running speed.; the *Garden Characters* skills (combat, portals, window and cursor reactions, pet companions). |
| **Claude Pet** | The Claude Agent Pet options. |
| **Advanced** | The gore options (*Death by Fall* splats a character that falls from high up, *Death by Click* makes it burst into particles; both off by default and the character returns a moment later), *Open Images Folder*, and *Reset State* to respawn everyone. |

### Pet interactions

When two characters meet, they react. Chases come from [ki11e6](https://github.com/ki11e6/gnomelets) and the other acts from [arunpravinnn](https://github.com/arunpravinnn/gnomelets).

*   **Chase**: Kittens, Marlow and the other cats chase Pip, Clover and Ripple, Puppies chase the cats, Clover and Ripple, and Pocket chases Ripple. The chaser runs at 1.5 times walking speed and the prey flees at 2 times. A chase ends after about 5 seconds, when they get 400 px apart, or when either one is dragged or falls off an edge.
*   **Fight**: A cat and a Puppy that meet face each other and shake.
*   **Gift**: Santa bobs down and the receiver (a cat, Puppy, Hoot, Clover or Dumpling) bounces happily.
*   **Steal**: Pocket creeps up on Santa, who shakes in surprise.
*   **Present**: Hoot stands tall and Pip, Pocket or Dumpling bows.

Acts last about 6 seconds, and a character waits about 9 seconds before taking part in another. Characters held still with *Stay Idle* do not take part. The rules are tables at the top of `src/utils.js`, so adding a character to them is one line.

## Garden characters

A night garden cast drawn for this fork: **Thimble**, a hedgehog with a straw hat and a watering can (also in a **Thimble Dusk** color, only one is on screen), the weed sprites **Thornling** and **Puffweed**, **Nimbus**, a grumpy rain cloud, and three harmless friends, **Glim** the firefly, **Truffle** the mole and **Dot** the ladybird. They are regular characters: tick them in the character list like any other. Their skills have a switch each under **Behavior**, all on by default:

*   **Combat**: Thimble chases the weeds and clouds, and they throw things back. A character that is beaten puffs into petals and comes back a few seconds later.
*   **Portals From New Windows**: opening a window sometimes lets a weed out of a portal on top of it. It leaves after about two minutes.
*   **React To Windows**: garden characters nearby stop and look when a window opens, closes or minimizes.
*   **Cursor Reactions**: they notice the pointer and turn to it, Nimbus follows it shyly, and Thimble comes to guard a pointer that stays still.
*   **Pet Companions**: with no weeds around, Thimble stops to pet regular characters that pass by.

Thimble counts toward the number of characters, and there is always exactly one while selected. Run `node --test tests/behavior.test.mjs` to test the behavior logic.

**Thanks to carlosbrito92.** The skills engine (animation manifests, combat, projectiles, portals, cursor and window reactions, tests and the KDE port) comes from his [doomelets](https://github.com/carlosbrito92/doomelets) fork. The characters here are new, and the engine is credited in [CREDITS.md](CREDITS.md).

### Claude Agent Pet

An interactive pet (folder `images/Claude`) that lives alongside the regular gnomelets and can react to your Claude session. It comes from [raghavburtony-creator/gnomelets](https://github.com/raghavburtony-creator/gnomelets). Set **Number of Claude Pets** (0 to 5) in the preferences to spawn it; the default is 0.

*   **Click**: a happy hop with sparkles and a speech bubble. **Hold and move**: drag and toss it. **Right click**: menu with *Ask Claude...*, *Spawn Claude Pet*, *Dismiss Pet* and *Focus Mode*.
*   **Enable Claude Chat** (off by default): double-click opens a prompt bubble. The text is run as `claude -p "<text>"` in your home directory, without a shell, with a 120 second timeout and the CLI's own permission model (never `--dangerously-skip-permissions`).
*   **Sync With Claude Session**: any tool (for example a Claude Code hook) can set the pet's mood by writing `{"state":"typing","message":"Running tests..."}` to `/tmp/gnomelets-claude-state.json`. `state` is one of `thinking`, `typing`, `done`, `error`. The file is only read when it is a regular file owned by you, up to 8 KiB, and the message is shown as plain text capped at 200 characters.
*   The Claude pet has its own artwork in frames 0 to 31 (typing, thinking, happy, sleeping, sitting and climbing poses). Regular characters only use frames 0 to 13.

## Adding custom characters

1.  Use *Open Images Folder* in the settings, or go to the extension's `images` folder (usually `~/.local/share/gnome-shell/extensions/gnomelets@mcast.gnomext.com/images`).
2.  Create a new folder with your character's name (e.g., `Robot`).
3.  Add the PNG animation frames inside that folder:
    *   **0.png - 3.png**: Walking animation frames.
    *   **4.png**: Idle frame.
    *   **5.png**: Jumping/Falling frame.
    *   **6.png - 7.png**: (Optional) Dragging animation frames. If missing, frames `1.png` and `3.png` are used.
    *   **8.png - 9.png**: (Optional) Sleeping frames. If missing, the idle frame is used.
    *   **10.png - 13.png**: (Optional) Running frames. If missing, the walking frames are used.
4.  (Optional) Add an `animations.json` manifest to give each animation (`walk`, `run`, `idle`, `jump`, `fall`, `held`, `sleep`, `wake`, `land`, ...) its own list of frames, speed (`ticks` per frame) and `loop` flag, with as many frames as you like. See `src/images/Mochi/animations.json` for an example.
5.  Reload the extension or restart GNOME Shell. Your new character will appear in the settings list.

All frames of one character must have the same size. If you share a character, say where the artwork comes from and under what license, as [CREDITS.md](CREDITS.md) does for the characters here.

## Ports

The [ports](ports) folder has a macOS menu-bar app (from PeterAtger) and a KDE Plasma 6 KWin script for the garden characters (from carlosbrito92). They are separate apps copied from other forks and are untested here; see [ports/README.md](ports/README.md).

## Development

On Wayland, GNOME Shell cannot be restarted in place, so testing changes normally means logging out and back in. Instead, run the extension in a nested GNOME Shell window:

1.  Install the nested-shell tooling once (GNOME Shell 49+; the package name is for Ubuntu/Debian):
    ```bash
    sudo apt install mutter-dev-bin
    ```
2.  Enable the extension once in your normal session (`gnome-extensions enable gnomelets@mcast.gnomext.com`). The nested shell reads the same settings.
3.  After each code change, run:
    ```bash
    scripts/dev.sh
    ```
    This reinstalls the extension to `~/.local/share/gnome-shell/extensions/` and opens a nested shell window. Errors are printed in that terminal. Your real session is not affected.
4.  Stop it with `Ctrl+C` in that terminal or by closing the window. The script stops the nested shell for you.

Useful commands:

```bash
# Is a nested shell still running? (only matches the nested one, never your real shell)
pgrep -af "gnome-shell --devkit"

# Stop a stray nested shell, for example one started by an older copy of dev.sh
pkill -f "gnome-shell --devkit"

# Show only this extension's messages from the terminal output
scripts/dev.sh 2>&1 | grep -iE "gnomelets|JS ERROR"

# Check the extension's state in your real session
gnome-extensions info gnomelets@mcast.gnomext.com

# Run the unit tests for the behavior logic
node --test tests/behavior.test.mjs
```

Notes:

- Messages like `Launching DING process` (Desktop Icons NG restarting) and `ibusCandidatePopup.js ... already disposed` come from GNOME Shell and other extensions in the test window, not from Gnomelets.
- `currentMonitor is null` errors appear only if the nested shell runs with no visible window; run `scripts/dev.sh` from a terminal inside your desktop session.
- `src/metadata.json` uses a high version number (2101 for 2.1.1) on purpose. GNOME Shell updates extensions from extensions.gnome.org by UUID when its published version is higher than the installed one, which silently replaced the dev copy with the published release at the next shell start. If the installed extension ever looks like old code, check `grep version ~/.local/share/gnome-shell/extensions/gnomelets@mcast.gnomext.com/metadata.json` and re-run `scripts/install.sh`. Keep this number above the published release when you bump versions.
- The nested shell reads your real settings when it starts, so set options before launching it. Changes you make in its preferences carry over to your normal session.

Other scripts: `scripts/install.sh` installs only, and `scripts/install.sh --zip` / `scripts/pack.sh` build a zip package in `temp/`.

## Troubleshooting

*   **The extension does not show up**: restart GNOME Shell (log out and in on Wayland) and check `gnome-extensions info gnomelets@mcast.gnomext.com`. The metadata supports GNOME Shell 45 to 51.
*   **The settings look old after an update**: restart GNOME Shell; see the note about the version in Development.
*   **The Claude pet does not appear**: it is off by default. Set *Number of Claude Pets* above 0.
*   **Characters do not react to clicks**: turn on *Allow Interaction*.
*   **Extensions got switched off after a crash**: GNOME turns user extensions off after a shell crash. Turn them back on with `gsettings set org.gnome.shell disable-user-extensions false`.

## License and credits

GPL-3.0, the same as upstream (see [LICENSE](LICENSE)). This is a fork of [ihpled/gnomelets](https://github.com/ihpled/gnomelets); the original work remains copyright of its authors, and modifications in this fork are Copyright (C) 2026 frinimini. [CREDITS.md](CREDITS.md) lists the original authors, and each merged contribution with a link to the fork it came from. The art of the calm companions, the critters and the garden characters is original to this fork. The changes are in [CHANGELOG.md](CHANGELOG.md).

---
<p align="center"><sub>Created with ❤️ for the GNOME community.</sub></p>
