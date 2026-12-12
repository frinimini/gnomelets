# Credits and license

This project is a fork of [ihpled/gnomelets](https://github.com/ihpled/gnomelets) and is licensed under the **GNU General Public License v3.0** (see [LICENSE](LICENSE)).

- **Original work:** ihpled/gnomelets. Copyright remains with its authors (commits by `mauro` and `ihpled`).
- **Modifications in this fork:** Copyright (C) 2026 frinimini. Changes are recorded in the git history, which keeps every contributor's original authorship.

## Contributions merged from other forks

Each item was taken from the contributor's own fork. Their commits are kept with their names.

| Contributor | Fork | What was merged |
| --- | --- | --- |
| Amgad Ezzat | [Amgadezzat-andro/gnomelets](https://github.com/Amgadezzat-andro/gnomelets) | Bunny character |
| 6MA-606 | [6MA-606/gnomelets](https://github.com/6MA-606/gnomelets) | Black Kitten character; right-click menu, Stay Idle, run and sleep states with behavior probabilities, Open Images Folder button; the idea behind our `wrap-edges` switch |
| Peter Atef | [PeterAtger/gnomelets](https://github.com/PeterAtger/gnomelets) | Siamese Kitten and Tuxedo Cat characters, cleaned Kitten sprites, wrap-around at screen edges, balanced character spawning; the macOS app in `ports/macos` |
| ki11e6 | [ki11e6/gnomelets](https://github.com/ki11e6/gnomelets) | Chase and flee between species (the base of our pet interactions) |
| raghavburtony-creator | [raghavburtony-creator/gnomelets](https://github.com/raghavburtony-creator/gnomelets) | Claude Agent Pet (chat, session-state sync, extended frames and Claude sprites) |
| arunpravinnn | [arunpravinnn/gnomelets](https://github.com/arunpravinnn/gnomelets) | Social behaviors between characters: fight, gift, steal and present |
| carlosbrito92 | [carlosbrito92/doomelets](https://github.com/carlosbrito92/doomelets) | Doom Pack: Doom Slayer, Imp, Cacodemon, Lost Soul, Pinky and Daisy with combat, projectiles, portals and cursor and window reactions; the `animations.json` manifest; the sprite rigs and render scripts (`tools/doom`); the KDE Plasma (KWin) port in `ports/kwin` |
| marcomilone (commits as gromish) | [marcomilone/gnomelets](https://github.com/marcomilone/gnomelets) | Death by high falls, explode on click, and the particle splat effect; the Guybrush character (artwork not by marcomilone, see the notice below) |

This table grows as more fork features are merged.

## Trademark notice

The Doom Pack depicts characters from the Doom series (Doom Slayer, Imp, Cacodemon, Lost Soul, Pinky). Doom and its characters belong to id Software and ZeniMax Media. The Doom Pack is unofficial fan art and is not affiliated with or endorsed by them. It is off by default.

## Third-party artwork: Guybrush

The Guybrush character (`src/images/Guybrush`) comes from marcomilone's fork. Guybrush Threepwood is the hero of the Monkey Island series, owned by Lucasfilm and Disney, and the frames look like pixel art from the games, not original work. The fork does not say where the artwork came from or under what terms.

- **License:** the GPL-3.0 covers this project's code and the contributions of its authors. It does not give anyone rights to the Guybrush artwork, and no separate license for it is known.
- **Status:** unofficial and not affiliated with or endorsed by Lucasfilm or Disney. It is not selected by default.
- **Removal:** if the rights holder or anyone else asks, delete the `src/images/Guybrush` folder; nothing else depends on it.

## Calm companions: Mochi, Sprout and Pebble

`src/images/Mochi`, `Sprout` and `Pebble` are original characters designed for this fork by frinimini with Claude. They are not based on existing characters and are shared under the project's GPL-3.0.

