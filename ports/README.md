# Ports

Ports of Gnomelets to other desktops. They are separate apps, not part of the GNOME Shell extension in `src/`, and they were copied here from other forks with their authors' work kept as is. They have not been run or tested as part of this repository.

| Folder | Desktop | From | Notes |
| --- | --- | --- | --- |
| [macos](macos) | macOS (Swift menu-bar app) | [PeterAtger/gnomelets](https://github.com/PeterAtger/gnomelets) | Based on the upstream extension before the features merged here. It reads the shared sprites from `src/images` (`scripts/sync-assets.sh`) and leaves out the Doom Pack and the Claude pet. Build with `scripts/package.sh` on a Mac. |
| [kwin](kwin) | KDE Plasma 6 on Wayland (KWin script) | [carlosbrito92/doomelets](https://github.com/carlosbrito92/doomelets) | A port of the Doom Pack, so it only has the Doom characters. Install with `ports/kwin/kwin.sh install`; see [KDE_PLASMA.md](kwin/KDE_PLASMA.md). Its tests run with `node --test ports/kwin/tests/kwin-syntax.test.mjs` and `node --import ./ports/kwin/tests/support/kwin-register.mjs --test ports/kwin/tests/kwin.test.mjs`. |

The KWin port is named Doomelets and uses its own identity (`doomelets`), so it does not clash with the GNOME extension. The Doom characters are unofficial fan art; see [CREDITS.md](../CREDITS.md).
