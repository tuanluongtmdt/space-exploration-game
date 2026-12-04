# Starlight Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/tuanluongtmdt/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/tuanluongtmdt/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Entry for the make.fun bounty **"Make the best space exploration game"**
($175, free to enter):
https://make.fun/bounty/best-space-exploration-game-20261204-1200

## The game

**Starlight Cartographer** — a 2D canvas space-exploration game, built from
vanilla JavaScript ES modules with no libraries and no network requests.
Pilot the survey ship *Starlight* across a procedurally generated star map
(seeded, so every run of the same seed charts the same sector) and chart all
six survey targets — four worlds and two anomaly sites — before the mission
clock runs out.

- **Thrust with inertia and drift** — the ship keeps its velocity, so every
  burn is a decision about where you will end up, not just where you point.
- **Fuel that matters** — thrust burns fuel; scoop more by flying close to
  a sun. Run dry far from a sun and you drift until the mission is lost.
- **Scanner** — press E or Space to fire a pulse that reveals nearby
  uncharted signals on the star map. Fly close to a revealed target to
  chart it.
- **A map that rewards going further** — the anomaly sites at the far
  reaches pay the most credits, and helium-3 caches scattered between the
  worlds pay for the detour.
- **Discovery log** — everything you find is written down with a mission
  timestamp, and every charted target lands with a toast and a chime.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with
`node serve.ts` and open http://localhost:8080). No build step, no install.

- **WASD / arrow keys** — thrust (with drift)
- **E or Space** — fire the scanner
- **Click** — set a waypoint the ship steers to on its own; hold the mouse
  to thrust straight toward the cursor
- **P or Esc** — pause
- **Enter / Space / click** — launch, or fly again after the mission ends

Win by charting all 6 survey targets before the 4:00 mission clock runs
out. Lose by letting the clock expire, or by running out of fuel adrift.

## Files

- `game/index.html` — canvas + HUD shell
- `game/src/config.js` — tuning constants
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — star map generation and the rules
- `game/src/ship.js` — ship physics: thrust, drift, fuel
- `game/src/input.js` — keyboard + mouse
- `game/src/scan.js` — scanner pulse, reveals, sounds
- `game/src/render.js` — canvas drawing: space, planets, ship, effects
- `game/src/hud.js` — HUD, minimap, discovery log, toasts, panels
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|end`)
- `game/src/main.js` — game loop, screens, wiring

The three screenshots in `screenshots/` are real renders of the game's own
code in headless Chromium: the title screen, mid-mission play, and the
mission-complete screen.

<sub>Entered on [make.fun](https://make.fun/?ref=eqqafqn2&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
