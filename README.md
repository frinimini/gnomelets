# Gnomelets 🎅

Brighten up your GNOME desktop with **Gnomelets**! This extension brings small, animated 2D characters to life, letting them roam freely across your screen. They walk, jump, and even balance on top of your open windows.

Watch as they fall from the top of the screen, land on your active windows, and explore your desktop environment with charming pixel-art animations.

https://github.com/user-attachments/assets/2a6e47ec-c063-4d65-87ba-e7559144d641

This is an extended fork of [ihpled/gnomelets](https://github.com/ihpled/gnomelets) that merges the best features of the community forks: more characters, pet interactions, a right-click menu, run and sleep states, an optional Claude pet and an optional Garden Pack. Every contribution is credited in [CREDITS.md](CREDITS.md), and the changes are listed in [CHANGELOG.md](CHANGELOG.md).

**Version 2.0.0** · GNOME Shell 45 to 51 · GPL-3.0

## Contents

- [Features](#features)
- [Characters](#characters)
- [Installation](#installation)
- [Configuration](#configuration)
- [Pet interactions](#pet-interactions)
- [Garden Pack](#garden-pack-optional-off-by-default)
- [Claude Agent Pet](#claude-agent-pet-optional-off-by-default)
- [Adding custom characters](#adding-custom-characters)
- [Ports](#ports)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [License and credits](#license-and-credits)

## Features

*   **Custom Characters**: Easily add your own pixel-art characters.
*   **Physics-based Movement**: Gnomelets obey gravity, falling naturally and landing on solid surfaces.
*   **Window Interaction**: They detect open windows and can walk along their title bars and top edges.
*   **Pixel-Art Animations**: Smooth idle, walking, running, sleeping, jumping, and falling animations.
*   **State Persistence**: Gnomelets remember where they were even after you restart the shell or disable/enable the extension.
*   **Multi-Monitor Support**: They can travel and spawn across all your connected screens.
*   **Smart AI Behavior**: Gnomelets employ intelligent jumping mechanics, detecting edges to perform daring leaps and predicting reachable windows to climb upwards dynamically.
*   **Top Bar Controls**: A convenient menu in the top bar lets you instantly re-spawn all gnomelets or toggle their visibility on/off without opening settings.
*   **Interactive Drag & Drop with Momentum**: Pick up gnomelets with your mouse and toss them! Release them while moving the mouse to fling them across the screen.
*   **Right-Click Menu**: Right-click a gnomelet for *Stay Idle* (freeze it in place), *Respawn* and *Settings*.
*   **Wrap-Around Edges**: Walk off one side of the screen and reappear on the other, keeping the same character. Turn it off to make them bounce off the walls instead.
*   **Run and Sleep States**: Besides walking and standing idle, characters sometimes run or fall asleep. You choose how likely each one is.
*   **Pet Interactions**: Characters notice each other: they chase, fight, give gifts, steal and bow. They can be switched off.
*   **Gore Options** (off by default): *Death by Fall* splats a character that falls from high up, and *Death by Click* makes a click explode it in a burst of particles. Either way it comes back a moment later.
*   **Claude Agent Pet** (optional): an interactive pet that can react to your Claude session.
*   **Garden Pack** (optional): original night garden characters with playful skirmishes, portals from new windows and cursor reactions.
*   **Dash to Dock (Ubuntu Dock) & Dash to Panel Support**: Gnomelets can recognize, land on, and explore both Dash to Dock (Ubuntu Dock) and Dash to Panel if they are present on your screen.

## Characters

Twelve characters ship with the extension, plus the calm companions, the Garden Pack characters and the Claude pet. Tick the ones you want in the settings; with several ticked they spawn evenly.

| Character | Notes | Source |
| --- | --- | --- |
| Santa, Tux, Kitten, Puppy, Mouse, Squirrel | The original characters | ihpled/gnomelets |
| Bunny | | Amgad Ezzat |
| Black Kitten | | 6MA-606 |
| Siamese Kitten, Tuxedo Cat | | Peter Atef |
| Guybrush | Unofficial fan art, no known license for the artwork; see [CREDITS.md](CREDITS.md) | marcomilone |
| Mochi, Sprout, Pebble | Calm companions: gentle walk, breathing, long naps | original, this fork |
| Claude | Optional pet, not in the list; set *Number of Claude Pets* | raghavburtony-creator |
| Thimble, Thornling, Nimbus and more | Optional Garden Pack | original art, this fork; engine by carlosbrito92 |

![All characters](docs/characters.png)

The calm companions and the Garden Pack walking (the images are made from the extension's own art; Guybrush is left out because its artwork has no known license):

![Walk cycles](docs/walk.gif)

## Installation

### From a release package

1.  Download `gnomelets.zip` from the [releases](https://github.com/frinimini/gnomelets/releases) page.
2.  Install it and enable it:
    ```bash
    gnome-extensions install --force gnomelets.zip
    gnome-extensions enable gnomelets@mcast.gnomext.com
    ```
3.  Restart GNOME Shell so it finds the extension (log out and back in on Wayland; press `Alt+F2`, type `r` and press Enter on X11).
4.  Open the settings to choose your favorite Gnomelet!

### From source

```bash
git clone https://github.com/frinimini/gnomelets.git
cd gnomelets
scripts/install.sh          # compiles the schema and copies the extension to ~/.local/share/gnome-shell/extensions/
gnome-extensions enable gnomelets@mcast.gnomext.com
```

Then restart GNOME Shell as above. `scripts/install.sh --zip` and `scripts/pack.sh` build a zip package in `temp/` instead (it needs `zip`).

After updating, restart GNOME Shell again: disabling and enabling the extension is not enough, because the running shell keeps the previously loaded JavaScript modules in memory.

## Configuration

You can customize your experience via the extension settings:

*   **Character Selection**: Select one or more characters from the list. If multiple are selected, they will appear evenly. The list automatically updates with any new folders found in the `images` directory.
*   **Population Control**: Decide how many gnomelets you want roaming your screen at once.
*   **Scale**: Adjust the size of the characters to fit your screen resolution or preference.
*   **Jump Power**: Configure the vertical jump strength to make gnomelets hop higher or lower.
*   **Spawn Offset from Top**: Customize the vertical offset from the top of the screen where gnomelets spawn.
*   **In Front of Maximized**: Choose whether gnomelets walk in front of your windows or behind them. Use **Partial** or **Disallow** for a "distraction-free" experience: Partial intelligently hides gnomelets only when a maximized (or full-screen) window is focused, while Disallow keeps them hidden behind maximized/full-screen windows.
*   **In Front of Dock** and **Dock Support**: Explicitly select "Dash to Dock (Ubuntu Dock)", "Dash to Panel", or "None" to optimize interaction, and choose whether gnomelets are drawn in front of or behind the dock.
*   **Allow Interaction**: Enable or disable dragging gnomelets with your mouse and the right-click menu.
*   **Motion Frame Rate**: Move characters at 30, 60 (default) or 120 frames per second. Speeds stay the same, only the smoothness changes.
*   **Pet Interactions**: Let characters chase, fight, give gifts, steal and bow when they meet (on by default).
*   **Wrap Around Screen Edges**: Reappear on the opposite side when walking off the screen (on by default).
*   **Behavior Probabilities**: The chance of walking, running, idling and sleeping, plus the running speed.
*   **Death by Fall** and **Death by Click**: The gore options (off by default).
*   **Show Menu Indicator**: Show or hide the top bar menu.
*   **Open Images Folder**: Jump straight to the folder where you add your own characters.
*   **Reset State**: Respawn all characters.
*   **Garden Pack** and **Claude Agent Pet**: Their own groups, described below.

## Pet interactions

When two characters meet, they react. Chases come from [ki11e6](https://github.com/ki11e6/gnomelets) and the other acts from [arunpravinnn](https://github.com/arunpravinnn/gnomelets).

*   **Chase**: Kittens and the other cats chase Mice, Squirrels and Bunnies, and Puppies chase cats, Squirrels and Bunnies. The chaser runs at 1.5 times walking speed and the prey flees at 2 times. A chase ends after about 5 seconds, when they get 400 px apart, or when either one is dragged or falls off an edge.
*   **Fight**: A cat and a Puppy that meet face each other and shake.
*   **Gift**: Santa bobs down and the receiver (a cat, Puppy, Tux or Bunny) bounces happily.
*   **Steal**: A Squirrel creeps up on Santa, who shakes in surprise.
*   **Present**: Tux stands tall and a Mouse, Squirrel or Bunny bows.

Acts last about 6 seconds, and a character waits about 9 seconds before taking part in another. Characters held still with *Stay Idle* do not take part. The rules are tables at the top of `src/utils.js`, so adding a character to them is one line.

## Garden Pack (optional, off by default)

A night garden cast drawn for this fork: **Thimble**, a hedgehog with a straw hat and a watering can (also in a **Thimble Dusk** color, only one is on screen), the weed sprites **Thornling** and **Puffweed**, **Nimbus**, a grumpy rain cloud, and three harmless friends, **Glim** the firefly, **Truffle** the mole and **Dot** the ladybird. The game engine behind them comes from [carlosbrito92/doomelets](https://github.com/carlosbrito92/doomelets). Turn on **Enable Garden Pack** in the preferences, then tick the characters you want. Each feature has its own switch:

*   **Combat**: Thimble chases the weeds and clouds, and they throw things back. A character that is beaten puffs into petals and comes back a few seconds later.
*   **Portals From New Windows**: opening a window sometimes lets a weed out of a portal on top of it. It leaves after about two minutes.
*   **React To Windows**: pack characters nearby stop and look when a window opens, closes or minimizes.
*   **Cursor Reactions**: they notice the pointer and turn to it, Nimbus follows it shyly, and Thimble comes to guard a pointer that stays still.
*   **Pet Companions**: with no weeds around, Thimble stops to pet regular characters that pass by.

Thimble counts toward the number of characters, and there is always exactly one while selected. Run `node --test tests/behavior.test.mjs` to test the behavior logic.

## Claude Agent Pet (optional, off by default)

An interactive pet (folder `images/Claude`) that lives alongside the regular gnomelets and can react to your Claude session. It comes from [raghavburtony-creator/gnomelets](https://github.com/raghavburtony-creator/gnomelets). Set **Number of Claude Pets** (0 to 5) in the preferences to spawn it; the default is 0.

*   **Click**: a happy hop with sparkles and a speech bubble. **Hold and move**: drag and toss it. **Right click**: menu with *Ask Claude...*, *Spawn Claude Pet*, *Dismiss Pet* and *Focus Mode*.
*   **Enable Claude Chat** (off by default): double-click opens a prompt bubble. The text is run as `claude -p "<text>"` in your home directory, without a shell, with a 120 second timeout and the CLI's own permission model (never `--dangerously-skip-permissions`).
*   **Sync With Claude Session**: any tool (for example a Claude Code hook) can set the pet's mood by writing `{"state":"typing","message":"Running tests..."}` to `/tmp/gnomelets-claude-state.json`. `state` is one of `thinking`, `typing`, `done`, `error`. The file is only read when it is a regular file owned by you, up to 8 KiB, and the message is shown as plain text capped at 200 characters.
*   The Claude pet has its own artwork in frames 0 to 31 (typing, thinking, happy, sleeping, sitting and climbing poses). Regular characters only use frames 0 to 13.

## Adding custom characters

Want to add your own character? It's easy!

1.  Use *Open Images Folder* in the settings, or go to the extension's `images` folder (usually `~/.local/share/gnome-shell/extensions/gnomelets@mcast.gnomext.com/images`).
2.  Create a new folder with your character's name (e.g., `Robot`).
3.  Add the PNG animation frames inside that folder:
    *   **0.png - 3.png**: Walking animation frames.
    *   **4.png**: Idle frame.
    *   **5.png**: Jumping/Falling frame.
    *   **6.png - 7.png**: (Optional) Dragging animation frames. If missing, frames `1.png` and `3.png` are used.
    *   **8.png - 9.png**: (Optional) Sleeping frames. If missing, the idle frame is used.
    *   **10.png - 13.png**: (Optional) Running frames. If missing, the walking frames are used.
4.  (Optional) Add an `animations.json` manifest to give each animation (`walk`, `run`, `idle`, `jump`, `fall`, `held`, ...) its own list of frames, speed (`ticks` per frame) and `loop` flag, with as many frames as you like. See `src/images/Daisy/animations.json` for an example.
5.  Reload the extension or restart GNOME Shell. Your new character will appear in the settings list!

If you share a character, say where the artwork comes from and under what license, as [CREDITS.md](CREDITS.md) does for the characters here.

## Ports

The [ports](ports) folder has a macOS menu-bar app (from PeterAtger) and a KDE Plasma 6 KWin script for the Garden Pack (from carlosbrito92). They are separate apps copied from other forks and are untested here; see [ports/README.md](ports/README.md).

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
- `src/metadata.json` has `"version": 2000` on purpose. GNOME Shell updates extensions from extensions.gnome.org by UUID when its published version is higher than the installed one, which silently replaced the dev copy with the published release at the next shell start. If the installed extension ever looks like old code, check `grep version ~/.local/share/gnome-shell/extensions/gnomelets@mcast.gnomext.com/metadata.json` and re-run `scripts/install.sh`. Keep this number above the published release when you bump versions.
- The nested shell reads your real settings when it starts, so set options before launching it. Changes you make in its preferences carry over to your normal session.

Other scripts: `scripts/install.sh` installs only, and `scripts/install.sh --zip` / `scripts/pack.sh` build a zip package in `temp/`.

## Troubleshooting

*   **The extension does not show up**: restart GNOME Shell (log out and in on Wayland) and check `gnome-extensions info gnomelets@mcast.gnomext.com`. The metadata supports GNOME Shell 45 to 51.
*   **The settings look old after an update**: restart GNOME Shell; see the note about the version in Development.
*   **Garden Pack characters or the Claude pet do not appear**: both are off by default. Turn on *Enable Garden Pack* or set *Number of Claude Pets* above 0.
*   **Characters do not react to clicks**: turn on *Allow Interaction*.

## License and credits

GPL-3.0, the same as upstream (see [LICENSE](LICENSE)). This is a fork of [ihpled/gnomelets](https://github.com/ihpled/gnomelets); the original work remains copyright of its authors, and modifications in this fork are Copyright (C) 2026 frinimini. [CREDITS.md](CREDITS.md) lists the original authors, each merged contribution with a link to the fork it came from, and the notice for third-party artwork: Guybrush (the artwork has no known license). The changes are in [CHANGELOG.md](CHANGELOG.md).

---
*Created with ❤️ for the GNOME community.*
