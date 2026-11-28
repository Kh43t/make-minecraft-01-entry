# Updrift Isles

[![make.fun entry](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/Kh43t/make-minecraft-01-entry/rank.svg)](https://make.fun/bounty/make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/Kh43t/make-minecraft-01-entry/reward.svg)](https://make.fun/bounty/make-minecraft-01)

A voxel sandbox with one rule flipped. Quarry the mossy isles below, then press **F** and fall *up*:
your body turns over, the hollow undersides of the sky isles become your floor, and you build bridges
of drift blocks out from a ceiling instead of a hill.

Gather all **9 aether shards** to restore the isles. Three lives are all the void allows.

## Play it

The game is plain static files: no build step, no network requests, three.js vendored under
`game/vendor/`. Serve the `game/` folder and open it in desktop Chrome:

```bash
node serve.ts            # http://localhost:8080
```

Or open `game/index.html` over any static file server:

```bash
python3 -m http.server 8080 --directory game
```

Click the title card to start.

| Key | Action |
| --- | --- |
| `W A S D` | walk the isles |
| `Space` | jump |
| `F` (or `Q`) | flip gravity |
| `Mouse` | look; click to lock the pointer, or drag to turn |
| Left click | mine the aimed block |
| Right click | place the selected block |
| `1`–`5` / wheel | choose a block: moss, slate, ember, drift, rime |
| `P` / `Escape` | pause |
| `R` | restart after a win or a fall |

The drift meter under the shard count refills while you stand on something; a flip needs it full.

## Screenshots

`screenshots/` holds four real renders of the game, taken from the staged scenes the game itself
builds (see `shots.json`): the title card, a flip mid-drift, a bridge built along a sky isle's
underside, and the win card. Load `http://localhost:8080/?shot=start&seed=7` (and `play`, `build`,
`end`) to stage the same frames.

## Hand-in

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory (`/output` for the grader) and
writes `out/dossier.json` with the kit's `buildDossier` from `vendor/makefun-game.ts`.

## Originality

Everything here was made for this entry: the name, the isles, the five block kinds (moss, slate,
ember, drift, rime), the drifter, the shard goal and every sound. The sounds are generated at play
time with oscillators and noise, and the art is boxes and colours in code. Nothing is taken from
Minecraft or any other game.

MIT licensed; see `LICENSE`.
