# Dungeon Escape

A small, complete pixel-art roguelite built with vanilla HTML, CSS, and JavaScript. No build tools, frameworks, or external assets are required.

## Play locally

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. Click **Enter the Dungeon**.

For the most reliable local development experience, run a tiny local server from the project folder:

```bash
python -m http.server 8000
```

Then visit <http://localhost:8000>.

## Controls

| Key | Action |
|---|---|
| `W A S D` or arrow keys | Move |
| `Space` | Swing at nearby skeletons |
| `E` | Open a nearby chest or use the stairs |
| `Esc` | Pause / resume |

## Gameplay

- **Procedural rooms:** Each floor generates a new collection of connected rooms and corridors.
- **Skeleton enemies:** Skeletons pursue the player when nearby and deal contact damage.
- **Combat:** Face an enemy and press Space when it is close. Defeated skeletons drop gold.
- **Chests:** Press E near a chest to collect gold; some chests also contain healing.
- **Floor progression:** Defeat every skeleton to unlock the golden stairs.
- **Upgrades:** After clearing a floor, choose one of three upgrades: more health, stronger attacks, more armor, or faster movement.
- **Increasing difficulty:** Later floors add tougher skeletons and more enemies.

## Project structure

```text
dungeon-escape/
├── index.html   # Game layout and canvas
├── style.css    # Responsive pixel-art inspired interface
├── game.js      # Procedural generation, combat, AI, rendering, progression
├── README.md    # This guide
└── .gitignore
```

## GitHub Pages

1. Create a new GitHub repository named `dungeon-escape`.
2. Add the files in this folder to the repository's root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select `main` and `/ (root)`, then save.
6. Wait for the Pages deployment and open the published URL.

## Customization

Useful constants and formulas are near the top of `game.js`:

- `TILE`, `COLS`, `ROWS`: map dimensions and tile size.
- `generateFloor()`: room count, room dimensions, corridors, chests, and enemy spawning.
- `makeSkeleton()`: enemy health, damage, and speed scaling.
- `chooseUpgrade()`: upgrade options and effects.
- `drawHero()`, `drawSkeleton()`, `drawTile()`: pixel-art drawing.

## License

MIT. Add a `LICENSE` file if you want to publish the project under the MIT License.
