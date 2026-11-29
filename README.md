# Lullock — the bedtime puzzle that dims you to sleep

[![make.fun](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun)
[![rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/Hoshine-yosa/u-lullock-20261129/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/Hoshine-yosa/u-lullock-20261129/reward.svg)](https://make.fun)

One slow rotating puzzle, one session, no score, no timer, no fail state.
Turn the wheel, settle each of the eight dream motes into its matching
wedge, and watch the room dim and quiet as you go. When the last mote
settles, the wheel closes into a full moon and the session ends on four
slow breaths — in, out — and a good night.

## Play

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No install, no network: every script, style and sound is a file
under `game/`, and the sounds are synthesized in code.

- **Drag** the wheel, or hold **← →** (or **A / D**), to turn it slowly.
- When a wedge lines up under its matching mote, the pair glows and a
  thread joins them — press **Space**, or tap the mote, to settle it in.
- **M** toggles the sound; **R** begins a fresh session.

## How it is built

All original art, sound and code, drawn and synthesized in the browser —
no image or audio files, no libraries, no build step.

| File | Job |
| --- | --- |
| `game/index.html` | The page: canvas, status line, module entry |
| `game/style.css` | The quiet page chrome around the canvas |
| `game/src/config.js` | Every number and colour the game is tuned from |
| `game/src/world.js` | The puzzle: wheel, motes, settling, dimming, breaths |
| `game/src/render.js` | Everything the player sees, painted on one canvas |
| `game/src/input.js` | Drag, keys, and tapping a ready mote |
| `game/src/audio.js` | The low hum and the soft settling chimes, synthesized |
| `game/src/shots.js` | The staged scenes behind `?shot=` for screenshots |
| `game/src/main.js` | The session loop and its wiring |

`?shot=start|mid|dim|breathe|night` stages a scene from the real rules,
so a screenshot shows a frame the game really reaches.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
