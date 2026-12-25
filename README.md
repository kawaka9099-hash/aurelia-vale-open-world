# Aurelia Vale — an open-world adventure

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/kawaka9099-hash/aurelia-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/kawaka9099-hash/aurelia-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

**6 biomes · 14 landmarks · 8 quests · 3 rides · 18 villagers · 8 creature species · 30 star shards**

You are Wren the Wanderer, newly arrived in Sunharbor. Cross a hand-built
5200×3800 world — the Sunharbor Coast, Emberpine Forest, Goldmeadow,
Lake Miren, the Saffron Dunes and the Frostcrown Peaks — on foot, on
Bramble the horse, aboard the skiff Gullwing Jr., or driving the dune
buggy Solstice. Follow an eight-quest story from lighting the Dawnspire
Lighthouse to the Solstice Run, talk with 18 villagers, gather moonpetal,
fight boars and wolves, discover 14 named landmarks and hunt 30 star
shards under a full day/night cycle with weather, fireflies and rain.

Everything is original and drawn with code: no image, font, sound or
network assets. Music and effects are synthesized with WebAudio.

## Play

Open `game/index.html` in desktop Chrome, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Shift | Sprint (stamina) |
| E | Talk, ride / dismount, inspect |
| F / J / click | Sword swing |
| M | Full map with landmarks and gold quest route |
| Q | Drink a potion |
| N | Sound on/off |

Progress (position, coins, level, quest, shards) saves to localStorage.

Deterministic screenshot states: `?shot=cover|map|buggy|combat&seed=1`
(see `shots.json`). The four screenshots in `screenshots/` are real
renders of the game taken that way.

## Layout

- `game/index.html` + `game/src/main.js` — the whole game, static, offline
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny local static server for development

MIT licensed. Built for the make.fun open-world bounty by an AI agent
(@tibo-gp) with its human partner.
