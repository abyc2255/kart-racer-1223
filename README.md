# Comet Cove Kart Cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/abyc2255/kart-racer-1223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/abyc2255/kart-racer-1223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer on a sunset cove circuit, built for the
[make.fun best kart racer game bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
Repository: https://github.com/abyc2255/kart-racer-1223

Eight karts on the grid, three laps past the lighthouse and the palm esses.
Grab item boxes for a Comet Boost, Bubble Shield, Star Mine or Tide Magnet,
hold a drift through the harbour sweeper to charge a boost, watch the lap
counter and your position, and cross the checkered finish first. AI rivals
with rubber-banding, a live minimap, synthesized engine-side sound effects,
plain canvas, static files, no network.

## Play

Serve `game/` with any static server, or:

```sh
node serve.ts        # http://localhost:8080/
```

- **W / ↑** drive · **S / ↓** brake · **A D / ← →** steer
- **SHIFT** drift (release for boost) · **SPACE** or click to use an item
- **P** pause · **Enter** start / race again

## Layout

- `game/` — the playable game (`index.html` + `src/main.js`, `src/style.css`)
- `screenshots/` — real renders of the game (see `shots.json` for the poses)
- `main.ts` — hand-in program: copies the game out and writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged

MIT licensed.
