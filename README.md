# VOIDLIGHT PROSPECTOR — a space exploration game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/forfito10/best-space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/forfito10/best-space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Chart all six worlds of the Veil Reach. Mine its asteroid belt. Investigate
anomalies. Bring the cargo home to Waystation Kestrel — before your fuel runs
out or a solar flare catches you in the inner system.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **WASD / arrow keys** — thrust (inertia physics; the ship drifts)
- **Click** — set a course; the autopilot flies there
- **SPACE** — scan pulse: reveals planets and anomalies in range
- **E (hold)** — survey a world, mine an asteroid, investigate an anomaly
- **P** — pause · **M** — mute · **R** — restart

Survey all six worlds, then dock at Waystation Kestrel to finish the
expedition. Docking refuels, repairs and sells your cargo. Solar flares
build every ~48 seconds — clear the inner system when the warning sounds.

## What is in the game

- One seeded star system (seeded RNG, fixed-step simulation): a star with
  solar flares, six distinct worlds (desert, ocean, volcanic, ringed giant,
  ice, rogue), a drifting mineable asteroid belt, three hidden anomalies,
  nebulae and a home station
- A full HUD: credits, cargo hold, fuel and hull, objectives, a discovery
  log of everything found, a live star-chart minimap and a compass to the
  nearest uncharted objective
- Procedural WebAudio sounds (scan pings, survey chimes, impacts) — no
  audio files, no network requests; the whole game is static files under
  `game/`

## Entered on [make.fun](https://make.fun/?ref=forfito10&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards
