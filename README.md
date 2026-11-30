# Senja Rimba — Survive the Clearing

![best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/dikafebrianyanto-a11y/best-survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/dikafebrianyanto-a11y/best-survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A survival game for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200): one survivor, one clearing, a day and a half of light — and teeth in the dark.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080). No network, no build step.

- **WASD / arrows** — move
- **E (hold)** — gather: chop trees for wood, break rocks for stone, pick berries
- **Space / click** — swing the axe (aim with the mouse)
- **1 / 2 / 3** — build a campfire (6 wood, 4 stone), a palisade (5 wood), a tent (10 wood, 3 stone)
- **Q** — eat berries · **F** — eat cooked meat · **C** — cook raw meat at a campfire
- **P** — pause · **M** — mute

## The game

- **A day that turns**: each day lasts three minutes, the last stretch of it night. Daylight is for gathering and building; night is for staying close to the fire.
- **Hunger and health**: hunger drains all day and eats health when it runs out. Berries keep you going, cooked meat restores you properly — but raw meat is a gamble.
- **Warmth and rest**: a lit campfire slowly heals anyone standing by it and holds the wolves at the edge of its light. A tent rests you faster and stretches your food further.
- **The pack**: wolves come with the dark, more of them every night. They circle a campfire, they are stopped by palisades, and they drop raw meat when your axe finds them.
- **A clearing worth learning**: trees, boulders and berry bushes scattered by a seeded random, a pond to walk around, fireflies after dark, and a new day every time you live to see dawn.

## Layout

- `game/index.html` — the page
- `game/src/main.js` — boot and the fixed-step loop
- `game/src/world.js` — rules: gathering, building, hunger, wolves, day and night
- `game/src/render.js` — canvas drawing, night lighting, HUD and panels
- `game/src/shots.js` — the staged screenshot scenes and the survivor autopilot
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sounds (WebAudio, no files)
- `game/src/config.js` — every tuning number in one place
- `main.ts` — the program that hands the game in (copies `game/` and `screenshots/`, writes `dossier.json`)
- `screenshots/` — four real renders of the game's own code: day, build, night, threat
