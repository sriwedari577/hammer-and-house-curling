# Hammer & House — 8 Ends, 12 Stones an End, Sweeping Holds the Line

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/sriwedari577/hammer-and-house-curling/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/sriwedari577/hammer-and-house-curling/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

A complete curling match at the fictional Gullharbour Frostline Rink: you
(crimson) against an AI skip (teal) over 8 ends, 6 stones a team an end,
extra end if tied. Top-down sheet, hack left, house right.

**Sweeping holds the line — less curl, longer run.** That is not a slogan:
sweeping multiplies the stone's curl acceleration and ice friction down in
the physics, and `node selftest.mjs` measures the same stone swept and
unswept (farther, and straighter) on every run.

## How to play

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No network, no build step.

- **1 / 2 / 3** or click — call GUARD, DRAW or TAKEOUT (each with its own
  honest weight band on the meter)
- **Mouse / ↑ ↓** — aim · **Q/E** (or A/D) — curl handle ·
  **wheel / W/S / Shift-drag** — weight
- **Space** or click the sheet — throw
- **Hold S or mouse** while your stone runs — sweep it straighter/farther
- **P** pause · **R** restart · **H** help · **M** mute · **T** AI difficulty

Rules wired in: only the closest team scores; hammer passes to the
non-scorer and a blank end keeps it; hog-line removal; back/side out;
free-guard-zone protection for the first four deliveries (guard restored,
delivered stone removed). The AI simulates candidate draws, guards and
takeouts with the real physics and calls the best.

## Layout

- `game/` — the static game, one job per file under `game/src/`
  (config, rng, physics, rules, ai, match, input, render-sheet,
  render-hud, audio, staging, main)
- `screenshots/` — real headless-Chrome renders (`?shot=1..4` staged scenes)
- `selftest.mjs` — headless proof of physics, rules, AI and rendering
- `capture-shots.cjs` — regenerates the screenshots
- `main.ts` — copies `game/` + `screenshots/` to the output and writes
  `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged)

MIT licensed. Original art, names and sounds; no assets loaded.
