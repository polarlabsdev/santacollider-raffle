# Santacollider 2 · Raffle Draw

A grand-prize raffle draw for **SANTACOLLIDER 2**, the Toronto tech community holiday party by [Supercollider](https://supercollider.ca). It's a slot machine for the projector: the Supercollider logo sits above a TICKET/COUPON word reel and one reel per ticket digit. Press Space and the reels spin, then stop left to right (word first), each one slower than the last. The logo pulses while they spin.

**Entries:** every double ticket is split, and both halves are handed out separately, so an entry is the word plus the number. `TICKET 214750` and `COUPON 214750` are two different entries, and the pool is every number in the strips, twice: 1,000 numbers, 2,000 entries.

It runs entirely in the browser: no backend, no build step, no dependencies. The winner is picked with `crypto.getRandomValues`, evenly across every entry, **before** the reels start. The reels only reveal that number.

## Run it

Open the deployed URL, or serve the folder locally:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

Once the page has loaded it needs no network (fonts are in the repo, sound is generated in the browser).

## On the night

1. Press **S**, then enter the first and last number of every strip in the pack, e.g. `214750-214626` (strips count down; either order works). Check the per-strip counts and the total. The real pack is preloaded: `214750-214501`, `214500-214251`, `825000-824751`, `627000-626751` (4 strips × 250 = 1,000 numbers, so 2,000 TICKET/COUPON entries).
2. **Clear "Already drawn" after any test draws**, then Save.
3. Press **F** for fullscreen.
4. Press **Space** (or the presenter clicker) to draw. The winner has to be in the room.
5. Nobody claims it? Press **Space** (or **R**) again. Every drawn entry is excluded automatically so it can never repeat, and each re-draw is 20% faster than the last, down to about a third of the full spin (about 15 s for the first draw, about 6 s at the fastest). **Esc** resets the reels and the speed-up.

| Key | Action |
| --- | --- |
| Space / Enter / PageDown / → / R | Draw the next entry (each draw is faster than the last) |
| S | Settings (strips, digits, already drawn / excluded, sound) |
| M | Sound on / off |
| F | Fullscreen |
| Esc | Reset the reels and the re-draw speed-up |

Settings are saved in the browser's localStorage.

## Code

- `js/draw.js`: strip parsing, TICKET/COUPON entries, and the even pick. `js/timing.js`: when each reel stops, plus the re-draw speed-up.
- `js/slot.js`: the reels. `js/main.js`: keys, settings, and running a draw.
- `js/audio.js`: sound effects generated with Web Audio. `js/fx.js`: snow and confetti.
- `css/base.css`: brand tokens from the Supercollider site, the logo, and the logo's pulse. `css/slot.css`: the reels.

Tests: `node --test tests/*.mjs`

## Deploy

Hosted on Railway as a static site. Railpack detects `index.html` and serves it with Caddy. To deploy by hand: `railway up`.

## Credits

Fonts: Orbitron and JetBrains Mono, both under the SIL Open Font License 1.1.
