# Santacollider 2 · Raffle Draw

A grand-prize raffle draw for **SANTACOLLIDER 2**, the Toronto tech community holiday party by [Supercollider](https://supercollider.ca). It runs full screen on a projector and reveals the winning ticket one digit at a time, slowing down more on each digit.

It runs entirely in the browser: no backend, no build step, no dependencies. The winner is picked with `crypto.getRandomValues`, evenly across every ticket in every range, **before** the animation starts. The animation only reveals that number.

## Run it

Open the deployed URL, or serve the folder locally:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Once the page has loaded it needs no network (fonts are in the repo, sound is generated in the browser).

## On the night

1. Press **S** and enter the ticket ranges from each roll you handed out, e.g. `123001-123250` and `124001-124200`. Check the eligible count.
2. Press **F** for fullscreen and **H** to hide the controls hint.
3. Press **Space** (or the presenter clicker) to draw.
4. If the winner isn't in the room, press **R**. Their ticket is excluded and the draw runs again.

| Key | Action |
| --- | --- |
| Space / Enter / PageDown / → | Draw |
| R | Redraw, excluding the last winner |
| 1–5 | Concept: Collider Slot · Particle Accelerator · North Pole Mainframe · North Pole Express · Snow-Globe Draw |
| T | Cycle theme: Brand + Light Xmas · Neon Xmas Arcade · Ugly Sweater 8-bit |
| S | Settings (ranges, digits, excluded tickets, defaults, sound) |
| M | Sound on / off |
| F | Fullscreen |
| H | Hide / show the controls hint |
| Esc | Clear the stage |

Settings are saved in the browser's localStorage.

## Code

- `js/draw.js`: range parsing and the even winner pick. `js/timing.js`: the shared suspense schedule.
- `js/concepts/*.js`: one file per concept. Each exports `{ id, label, mount, run, reset, unmount }`.
- `css/themes/*.css`: one file per theme. Each overrides the brand tokens from `css/base.css`.
- `js/audio.js`: sound effects generated with Web Audio. `js/fx.js`: snow and confetti.

Tests: `node --test tests/*.mjs`

## Deploy

Hosted on Railway as a static site. Railpack detects `index.html` and serves it with Caddy. To deploy by hand: `railway up`.

## Credits

Fonts: Orbitron, JetBrains Mono and Press Start 2P, all under the SIL Open Font License 1.1.
