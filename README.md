# Santacollider 2 · Raffle Draw

A grand-prize raffle draw for **SANTACOLLIDER 2**, the Toronto tech community holiday party by [Supercollider](https://supercollider.ca). It's a slot machine for the projector: the Supercollider logo sits above one reel per ticket digit. Press Space and the reels spin, then stop left to right, each one slower than the last. The logo pulses while they spin.

It runs entirely in the browser: no backend, no build step, no dependencies. The winner is picked with `crypto.getRandomValues`, evenly across every ticket in every range, **before** the reels start. The reels only reveal that number.

## Run it

Open the deployed URL, or serve the folder locally:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Once the page has loaded it needs no network (fonts are in the repo, sound is generated in the browser).

## On the night

1. Press **S** and enter the ticket ranges from each roll you handed out, e.g. `123001-123250` and `124001-124200`. Check the eligible count.
2. Press **F** for fullscreen.
3. Press **Space** (or the presenter clicker) to draw.
4. If the winner isn't in the room, press **R**. Their ticket is excluded and the draw runs again.

| Key | Action |
| --- | --- |
| Space / Enter / PageDown / → | Draw |
| R | Redraw, excluding the last winner |
| S | Settings (ranges, digits, excluded tickets, sound) |
| M | Sound on / off |
| F | Fullscreen |
| Esc | Reset the reels |

Settings are saved in the browser's localStorage.

## Code

- `js/draw.js`: range parsing and the even winner pick. `js/timing.js`: when each reel stops.
- `js/slot.js`: the reels. `js/main.js`: keys, settings, and running a draw.
- `js/audio.js`: sound effects generated with Web Audio. `js/fx.js`: snow and confetti.
- `css/base.css`: brand tokens from the Supercollider site, the logo, and the logo's pulse. `css/slot.css`: the reels.

Tests: `node --test tests/*.mjs`

## Deploy

Hosted on Railway as a static site. Railpack detects `index.html` and serves it with Caddy. To deploy by hand: `railway up`.

## Credits

Fonts: Orbitron and JetBrains Mono, both under the SIL Open Font License 1.1.
