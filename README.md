# Sprout & Seasons

[![make.fun competition](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/vixcious/gardening-sprout-seasons/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/vixcious/gardening-sprout-seasons/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200)

A cozy 28-day gardening game for the browser: one garden, twelve beds, four seasons.
Plant radishes in spring, tomatoes in summer, pumpkins for autumn — and keep the snails
off your sprouts. Every crop grows on its own schedule, loves one season (double coins),
and rests in another. Rain waters the whole garden for free; sunny days dry the soil fast.

Built for the make.fun **best gardening game** bounty. No assets, no network: every plant
is drawn in code and every sound is synthesized with WebAudio.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **1–4** pick a seed, click a bed to plant · **Q** watering can · **E** harvest · **R** shovel
- **Space** sleep (end the day) · **P** pause
- Crops grow overnight in moist soil; two dry nights wilt a crop. Click a snail to shoo it.
- After Day 28 your score is coins + 5 per harvest. Beat your best year.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` into the
output directory and writes `dossier.json` with the vendored make.fun library.

## Layout

- `game/src/config.js` — field, crops, seasons, prices, layout
- `game/src/world.js` — the rules: planting, watering, snails, weather, day end
- `game/src/crops.js` — growth stages and season affinity
- `game/src/render.js` — all canvas drawing and particles
- `game/src/input.js` — mouse, keys, hit tests
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|spring|harvest|final`)
- `game/src/main.js` — boot and game loop

MIT licensed.
