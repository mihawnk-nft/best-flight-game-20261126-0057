# Langit Nusantara — Sky Courier

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/mihawnk-nft/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/mihawnk-nft/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)
![game](https://img.shields.io/badge/game-flight-green)
![license](https://img.shields.io/badge/license-MIT-lightgrey)

A complete, original flight game for the make.fun bounty
**"Make the best flight game"** (`best-flight-game-20261126-0057`).

You fly a small prop plane over an Indonesian-style archipelago: five
islands, a snowy volcano, open sea and one home runway — **Landasan Elang**
on Pulau Elang. Two modes share the same sky:

- **Mode Kurir** — fly a course of glowing sky rings and land back on the
  runway. Rings refill a little fuel, so a sortie is a real decision: push
  the throttle and risk the fuel, or fly smooth and save it for the landing.
- **Mode Arcade** — combat: 3 waves of enemy drones and fighters. Shoot
  them down, watch the auto-lock, survive their return fire, and earn coins
  for the Garage.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step — every file the game loads
lives under `game/`.

| Key | Action |
| --- | ------ |
| `←` / `→` or `A` / `D` | Switch mode (Kurir / Arcade) on the title screen |
| `1` / `2` / `3` | Pick a sortie on the title screen (Kurir mode) |
| `Enter` | Start flying (or click the TERBANG button) |
| `G` | Open the Garage (title screen) / landing gear (in flight) |
| `W` / `S` | Nose down / nose up (S pulls back to climb) |
| `↑` / `↓` | Nose down / nose up |
| `←` / `→` | Bank left / right — banking turns the plane |
| `Shift` / `Ctrl` | Throttle up / down |
| Mouse | Steer by pointer position (click also fires in Arcade) |
| `Space` | Brake (on the ground) — in Arcade: **fire the equipped weapon** |
| `B` | Brake in Arcade mode (Space is the trigger there) |
| `P` | Pause |
| `M` | Mute |
| `R` | Restart |
| `Esc` | Back to the title screen (from Garage / end screen) |

## The sorties (Mode Kurir)

1. **Ring Run** — 8 rings over Pulau Elang, then land. The gentle one.
2. **Island Hop** — 12 rings across the whole archipelago, light wind.
3. **Storm Ridge** — 10 rings around snowy Gunung Kabut, strong crosswind,
   then land.

## Mode Arcade

- **Waves:** 3 waves — Wave 1: 4 drones; Wave 2: 3 drones + 2 fighters;
  Wave 3: 4 drones + 3 fighters. Clear all three to win.
- **Enemies:** drones fly a weaving patrol; fighters shoot back with slow
  projectiles. Ramming an enemy costs 25 HP and destroys it.
- **Auto-lock:** the nearest enemy ahead inside a 40° cone is locked
  automatically — a gold diamond + `LOCK` marker follows it, and homing
  missiles steer toward it.
- **HUD:** HP/armor bar, wave and enemies left, score, coins, lock status.
- **Deterministic:** enemy spawns and behaviour use a seeded RNG, so every
  Arcade run plays the same from the same inputs.

## Scoring & coins

- Ring: **+100** (another **+50** for threading it dead centre)
- Landing: up to **+500**, by softness, speed, centreline and wings level
- Time bonus and fuel-remaining bonus on a finished sortie
- Crash or ditch in the sea, and the rings you already passed still count
- **Coins** (saved in the browser, spent in the Garage): Arcade kill
  **+25** (drone) / **+50** (fighter), wave-clear bonus **+50 / +75 / +100**,
  win bonus **+100**; Courier ring **+10**, dead-centre ring **+5**,
  landing **+50**

## Garage (press `G` on the title screen)

Spend coins on planes, weapons and paints. Prices track power: a more
expensive plane is faster, tougher and carries more fuel; a more expensive
weapon hits harder and/or fires faster. The selected plane, weapon and
paint are used in **both** modes, and the paint is visible on the plane
while flying.

**Planes** (Level = tier, stats scale with price):

| Plane | Lv | Price | Top speed | HP | Fuel |
| --- | --- | --- | --- | --- | --- |
| Cendrawasih-1 | 1 | free (starter) | 96 m/s | 100 | 100 |
| Elang Laut | 2 | 200 | 103 m/s | 120 | 115 |
| Garuda Cepat | 3 | 500 | 111 m/s | 140 | 130 |
| Rajawali Tempur | 4 | 1000 | 119 m/s | 170 | 150 |
| Bintang Nusantara | 5 | 2000 | 127 m/s | 200 | 180 |

**Weapons** (Level = tier):

| Weapon | Lv | Price | Damage | Fire rate | Notes |
| --- | --- | --- | --- | --- | --- |
| Meriam Standar | 1 | free (starter) | 1 | 0.22 s | straight shots |
| Senapan Mesin | 2 | 150 | 1 | 0.11 s | twice as fast |
| Meriam Berat | 3 | 400 | 3 | 0.35 s | heavy shells |
| Rudal Pemburu | 4 | 800 | 5 | 1.10 s | homing missiles, follow the lock |
| Laser Surya | 5 | 1500 | 4 | 0.16 s | fastest projectiles |

**Paints:** Merah-Putih (free), Biru Langit (free), Hijau Hutan (50),
Ungu Senja (100), Emas (150), Hitam Elang (200). The chosen colour is
drawn on the wings, fin and cheatline, with a preview in the Garage.

## What the screen shows

A chase view behind the plane: sea and islands, the runway ahead, the next
ring glowing gold with a guide line down to the ground. The HUD is fully lit:
compass tape, speed in knots, altitude in feet, artificial horizon, throttle
and fuel gauges, ring counter, mission clock, and a next-ring arrow when the
ring is off-screen. In Arcade the ring panel becomes an HP / wave / lock
panel, and enemies, tracers and missiles are drawn in the 3D scene.

## Screenshots

Four real renders of the game running in a browser (the gate allows at most
4 screenshots, so these are the four that show the most):

1. `1-start.jpg` — title screen: both modes, sortie cards, Garage button
2. `5-arcade.jpg` — Arcade combat: fighter exploding (fireball, smoke, debris), lock on the next fighter, HP bar, tracers
3. `6-garage.jpg` — Garage: planes, weapons and paints with level + price
4. `7-paint.jpg` — gold-painted plane flying the ring course

Taken with the `?shot=` poses in `shots.json` (poses `play`, `ring` and
`land` also exist in `shots.js` and can be re-rendered any time).

## Structure

```
main.ts            hand-in program: copies game/ + screenshots/ to /output,
                   writes dossier.json with vendor/makefun-game.ts
serve.ts           tiny static server for local play-testing
game/
  index.html       the page: one canvas, one module script
  src/
    config.js      every tunable number + sorties + Arcade tuning
    random.js      seeded RNG + value noise (deterministic world)
    world.js       islands, terrain height, runway, rings, clouds
    physics.js     flight model: lift, drag, turns, stall, landing
    input.js       keyboard + mouse
    audio.js       synthesized engine, wind, chimes (WebAudio, no files)
    missions.js    sortie flow, ring detection, scoring, Courier coins
    arcade.js      Arcade combat: waves, enemies, lock, bullets, missiles
    garage.js      Garage catalog + localStorage (coins, planes, weapons, paints)
    render.js      chase-view pseudo-3D renderer + the plane + Arcade entities
    hud.js         compass, tapes, horizon, gauges, menus, Garage screen
    shots.js       deterministic screenshot poses (?shot=start|arcade|garage|paint|play|ring|land)
    main.js        bootstrap + state machine + game loop
screenshots/        4 real renders of the game's own code
```

Screenshots are real renders of the game running in a browser, taken with the
`?shot=` poses in `shots.json`.

## License

MIT — see `LICENSE`.
