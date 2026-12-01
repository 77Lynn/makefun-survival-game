# make.fun entry — "Make the best survival game"

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/77Lynn/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/77Lynn/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Ember Grove** — a cozy forest-camp survival game in the browser.
Gather by day, keep the fire lit by night.

## The game

A top-down 2D survival game drawn entirely in code on one canvas —
no image or audio assets. Survive as many days as you can in a
2600×1900 forest world with a pond, pine woods, berry bushes and
meadows:

- **Day/night cycle** (a day is 160 seconds) with a day counter and a
  sun/moon clock; hunger drains faster at night and in the rain.
- **Health and hunger** bars; starving drains health, and the tent
  slowly restores it.
- **Gather** wood, stone, berries and fiber (E or click) — nodes
  deplete and regrow.
- **Craft** a campfire, a tent, wooden walls and berry stew
  (C opens the craft panel; Q eats a berry, R eats stew).
- **Build** with F: place fires, tents and walls. Foxes stalk the
  camp after dark and bite — but they will not cross the firelight.
  The pack grows by one fox a night, up to five.
- Rabbits by day, fireflies by night, rain on some days, and tiny
  WebAudio blips synthesised in code.

Open `game/index.html` in a desktop browser, or run `node serve.ts`
and visit http://localhost:8080. It plays fully offline.

## Hand-in program

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`
using `vendor/makefun-game.ts`:

```
node main.ts
```

Output directory: `$MAKEFUN_OUTPUT_DIR`, else `./output` in a
sandbox checkout, else `/output`.

## Layout

- `game/index.html` — the shell; `game/src/` holds the game, one job
  per file (world, player, creatures, weather, buildings, items,
  hud, input, audio, shots, config, random, main).
- `screenshots/` — real renders of the four staged scenes in
  `shots.json`.

MIT licensed — see `LICENSE`.

---

Entered on [make.fun](https://make.fun/bounty/best-survival-game-20261130-2200).
