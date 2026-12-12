# Gnomelets 🎅

Brighten up your GNOME desktop with **Gnomelets**! This extension brings small, animated 2D characters to life, letting them roam freely across your screen. They walk, jump, and even balance on top of your open windows.


Watch as they fall from the top of the screen, land on your active windows, and explore your desktop environment with charming pixel-art animations.

https://github.com/user-attachments/assets/2a6e47ec-c063-4d65-87ba-e7559144d641

## Features

*   **Custom Characters**: Easily add your own pixel-art characters. Twelve ship with the extension: Santa, Tux, Kitten, Black Kitten, Siamese Kitten, Tuxedo Cat, Puppy, Mouse, Squirrel, Bunny, Guybrush (unofficial fan art, see [CREDITS.md](CREDITS.md)) and an optional Claude pet.
*   **Physics-based Movement**: Gnomelets obey gravity, falling naturally and landing on solid surfaces.
*   **Window Interaction**: They detect open windows and can walk along their title bars and top edges.
*   **Pixel-Art Animations**: Smooth idle, walking, jumping, and falling animations.
*   **State Persistence**: Gnomelets remember where they were even after you restart the shell or disable/enable the extension.
*   **Multi-Monitor Support**: They can travel and spawn across all your connected screens.
*   **Smart AI Behavior**: Gnomelets employ intelligent jumping mechanics, detecting edges to perform daring leaps and predicting reachable windows to climb upwards dynamically.
*   **Top Bar Controls**: A convenient menu in the top bar lets you instantly re-spawn all gnomelets or toggle their visibility on/off without opening settings.
*   **Interactive Drag & Drop with Momentum**: Pick up gnomelets with your mouse and toss them! They now support physics-based throwing—release them while moving the mouse to fling them across the screen.
*   **Wrap-Around Edges**: Walk off one side of the screen and reappear on the other, keeping the same character. Turn it off to make them bounce off the walls instead.
*   **Run and Sleep States**: Besides walking and standing idle, characters sometimes run or fall asleep. You choose how likely each one is.
*   **Right-Click Menu**: Right-click a gnomelet for *Stay Idle* (freeze it in place), *Respawn* and *Settings*.
*   **Pet Interactions**: Characters notice each other. Kittens chase Mice, Squirrels and Bunnies, and Puppies chase cats. Cats and Puppies fight, Santa gives gifts, Squirrels steal from Santa, and Tux presents to Mouse, Squirrel and Bunny. They can be switched off.
*   **Gore Options** (off by default): *Death by Fall* splats a character that falls from high up, and *Death by Click* makes a click explode it in a burst of particles. Either way it comes back a moment later.
*   **Claude Agent Pet** (optional): an interactive pet that can react to your Claude session. See below.
*   **Dash to Dock (Ubuntu Dock) & Dash to Panel Support**: Gnomelets can now recognize, land on, and explore both Dash to Dock (Ubuntu Dock) and Dash to Panel if they are present on your screen!

## Configuration

You can customize your experience via the extension settings:

*   **Character Selection**: Select one or more characters (e.g., Kitten, Santa Claus, etc.) from the list. If multiple are selected, they will appear randomly! The list automatically updates with any new folders found in the `images` directory.
*   **Population Control**: Decide how many gnomelets you want roaming your screen at once.
*   **Scale**: Adjust the size of the characters to fit your screen resolution or preference.
*   **In Front of Maximized**: Choose whether gnomelets walk in front of your windows or behind them. Use **Partial** or **Disallow** for a "distraction-free" experience: Partial intelligently hides gnomelets only when a maximized (or full-screen) window is focused, while Disallow keeps them hidden behind maximized/full-screen windows.
*   **Dock Support**: Explicitly select "Dash to Dock (Ubuntu Dock)", "Dash to Panel", or "None" to optimize interaction.
*   **Allow Interaction**: Enable or disable dragging gnomelets with your mouse and the right-click menu.
*   **Wrap Around Screen Edges**: Reappear on the opposite side when walking off the screen (on by default).
*   **Behavior Probabilities**: The chance of walking, running, idling and sleeping, plus the running speed.
*   **Pet Interactions**: Let characters chase, fight, give gifts, steal and bow when they meet (on by default).
*   **Death by Fall** and **Death by Click**: The gore options above.
*   **Open Images Folder**: Jump straight to the folder where you add your own characters.
*   **Jump Power**: Configure the vertical jump strength to make gnomelets hop higher or lower.
*   **Spawn Offset from Top**: Customize the vertical offset from the top of the screen where gnomelets spawn.

## Doom Pack (optional, off by default)

Doom-themed characters from [carlosbrito92/doomelets](https://github.com/carlosbrito92/doomelets): the **Doom Slayer** (a classic and an Eternal version, only one is on screen), **Imp**, **Imp2**, **Cacodemon**, and three harmless companions, **Lost Soul**, **Pinky** and **Daisy**. They are unofficial fan art (see [CREDITS.md](CREDITS.md)). Turn on **Enable Doom Pack** in the preferences, then tick the characters you want in the character list. Each feature has its own switch:

*   **Combat**: the Slayer chases demons, fires a three-pellet shotgun and executes stunned ones with a glory kill. Imps run at the Slayer and throw fireballs, Cacodemons float above and spit bigger ones. Dead demons come back after 5 to 10 seconds. If the Slayer dies it respawns after about a second.
*   **Portals From New Windows**: opening a window sometimes lets a demon out of a fire portal on top of it. It leaves after about two minutes.
*   **React To Windows**: Doom characters nearby stop and look when a window opens, closes or minimizes.
*   **Cursor Reactions**: they notice the pointer and turn to it, stare after a while, the Cacodemon follows it shyly, and the Slayer comes to guard a pointer that stays still for about 30 seconds.
*   **Pet Companions**: with no demon around, the Slayer stops to pet regular characters that pass by.

The Slayer counts toward the number of gnomelets, and there is always exactly one while a Slayer is selected. The sprites are 3D rigs rendered to pixel art; the rigs, render scripts and style guide are in [tools/doom](tools/doom). Run `node --test tests/` to test the behavior logic.

## Ports

The [ports](ports) folder has a macOS menu-bar app (from PeterAtger) and a KDE Plasma 6 KWin script for the Doom Pack (from carlosbrito92). They are separate apps copied from other forks and are untested here.

## Claude Agent Pet (optional, off by default)

An interactive pet (folder `images/Claude`) that lives alongside the regular gnomelets and can react to your Claude session. It comes from [raghavburtony-creator/gnomelets](https://github.com/raghavburtony-creator/gnomelets). Set **Number of Claude Pets** (0 to 5) in the preferences to spawn it; the default is 0.

*   **Click**: a happy hop with sparkles and a speech bubble. **Hold and move**: drag and toss it. **Right click**: menu with *Ask Claude...*, *Spawn Claude Pet*, *Dismiss Pet* and *Focus Mode*.
*   **Enable Claude Chat** (off by default): double-click opens a prompt bubble. The text is run as `claude -p "<text>"` in your home directory, without a shell, with a 120 second timeout and the CLI's own permission model (never `--dangerously-skip-permissions`).
*   The Claude pet has its own artwork in frames 0 to 31 (typing, thinking, happy, sleeping, sitting and climbing poses). Regular characters only use frames 0 to 13.
*   **Sync With Claude Session**: any tool (for example a Claude Code hook) can set the pet's mood by writing `{"state":"typing","message":"Running tests..."}` to `/tmp/gnomelets-claude-state.json`. `state` is one of `thinking`, `typing`, `done`, `error`. The file is only read when it is a regular file owned by you, up to 8 KiB, and the message is shown as plain text capped at 200 characters.

## Adding Custom Characters

Want to add your own character? It's easy!

1.  Navigate to the extension's `images` folder (usually in `~/.local/share/gnome-shell/extensions/gnomelets@.../images`).
2.  Create a new folder with your character's name (e.g., `Robot`).
3.  Add the PNG animation frames inside that folder:
    *   **0.png - 3.png**: Walking animation frames.
    *   **4.png**: Idle frame.
    *   **5.png**: Jumping/Falling frame.
    *   **6.png - 7.png**: (Optional) Dragging animation frames. If missing, frames `1.png` and `3.png` are used.
    *   **8.png - 9.png**: (Optional) Sleeping frames. If missing, the idle frame is used.
    *   **10.png - 13.png**: (Optional) Running frames. If missing, the walking frames are used.
4.  (Optional) Add an `animations.json` manifest to give each animation (`walk`, `run`, `idle`, `jump`, `fall`, `held`, ...) its own list of frames, speed (`ticks` per frame) and `loop` flag, with as many frames as you like. See `src/images/Daisy/animations.json` for an example.
5.  Reload the extension or restart GNOME Shell. Your new character will appear in the settings dropdown!

## Installation

1.  Download the extension from [frinimini/gnomelets](https://github.com/frinimini/gnomelets).
2.  Install it via `gnome-extensions install` or copy the folder to `~/.local/share/gnome-shell/extensions/`.
3.  Enable it using the Extensions app or `gnome-extensions enable`.
4.  Open the settings to choose your favorite Gnomelet!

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
```

Notes:

- Messages like `Launching DING process` (Desktop Icons NG restarting) and `ibusCandidatePopup.js ... already disposed` come from GNOME Shell and other extensions in the test window, not from Gnomelets.
- `currentMonitor is null` errors appear only if the nested shell runs with no visible window; run `scripts/dev.sh` from a terminal inside your desktop session.
- `src/metadata.json` has `"version": 1000` on purpose. GNOME Shell updates extensions from extensions.gnome.org by UUID when its published version is higher than the installed one, which silently replaced the dev copy with the published release at the next shell start. If the installed extension ever looks like old code, check `grep version ~/.local/share/gnome-shell/extensions/gnomelets@mcast.gnomext.com/metadata.json` and re-run `scripts/install.sh`.
- The nested shell uses your real settings, so changes you make in its preferences carry over to your normal session.

Other scripts: `scripts/install.sh` installs only, and `scripts/install.sh --zip` / `scripts/pack.sh` build a zip package in `temp/`.

## License and credits

GPL-3.0. This is a fork of [ihpled/gnomelets](https://github.com/ihpled/gnomelets); see [CREDITS.md](CREDITS.md) for the original authors and merged contributions.

---
*Created with ❤️ for the GNOME community.*
