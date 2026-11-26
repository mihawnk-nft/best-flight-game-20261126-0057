# Langit Nusantara — Sky Courier

![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)
![game](https://img.shields.io/badge/game-flight-green)
![license](https://img.shields.io/badge/license-MIT-lightgrey)

A complete, original flight game for the make.fun bounty
**"Make the best flight game"** (`best-flight-game-20261126-0057`).

You fly **Cendrawasih-1**, a small red-and-white prop plane, over an
Indonesian-style archipelago: five islands, a snowy volcano, open sea and one
home runway — **Landasan Elang** on Pulau Elang. Each sortie sends you through
a course of glowing sky rings and back down to the runway. Rings refill a
little fuel, so a sortie is a real decision: push the throttle and risk the
fuel, or fly smooth and save it for the landing.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step — every file the game loads
lives under `game/`.

| Key | Action |
| --- | ------ |
| `1` / `2` / `3` | Pick a sortie on the title screen |
| `Enter` | Start flying |
| `W` / `S` | Throttle up / down |
| `↑` / `↓` | Pitch down / up (pull back to climb) |
| `←` / `→` | Bank left / right — banking turns the plane |
| Mouse | Steer by pointer position |
| `G` | Landing gear up / down |
| `Space` | Brake (on the ground) |
| `P` | Pause |
| `M` | Mute |
| `R` | Restart the sortie |

## The sorties

1. **Ring Run** — 8 rings over Pulau Elang, then land. The gentle one.
2. **Island Hop** — 12 rings across the whole archipelago, light wind.
3. **Storm Ridge** — 10 rings around snowy Gunung Kabut, strong crosswind,
   then land.

## Scoring

- Ring: **+100** (another **+50** for threading it dead centre)
- Landing: up to **+500**, by softness, speed, centreline and wings level
- Time bonus and fuel-remaining bonus on a finished sortie
- Crash or ditch in the sea, and the rings you already passed still count

## What the screen shows

A chase view behind the plane: sea and islands, the runway ahead, the next
ring glowing gold with a guide line down to the ground. The HUD is fully lit:
compass tape, speed in knots, altitude in feet, artificial horizon, throttle
and fuel gauges, ring counter, mission clock, and a next-ring arrow when the
ring is off-screen.

## Structure

```
main.ts            hand-in program: copies game/ + screenshots/ to /output,
                   writes dossier.json with vendor/makefun-game.ts
serve.ts           tiny static server for local play-testing
game/
  index.html       the page: one canvas, one module script
  src/
    config.js      every tunable number + the three sorties
    random.js      seeded RNG + value noise (deterministic world)
    world.js       islands, terrain height, runway, rings, clouds
    physics.js     flight model: lift, drag, turns, stall, landing
    input.js       keyboard + mouse
    audio.js       synthesized engine, wind, chimes (WebAudio, no files)
    missions.js    sortie flow, ring detection, scoring
    render.js      chase-view pseudo-3D renderer + the plane
    hud.js         compass, tapes, horizon, gauges, menus
    shots.js       deterministic screenshot poses (?shot=start|play|ring|land)
    main.js        bootstrap + state machine + game loop
screenshots/        4 real renders of the game's own code
```

Screenshots are real renders of the game running in a browser, taken with the
`?shot=` poses in `shots.json`.

## License

MIT — see `LICENSE`.
