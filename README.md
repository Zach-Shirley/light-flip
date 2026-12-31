# Light Flip

**Status: Finished (v1.1, December 2026).** Playable on desktop and phones, installable, plays offline.

A lamp-switching logic puzzle. Pressing a lamp flips it and the lamps directly above, below, left and right of it. Switch every lamp off. There are 48 puzzles: 30 square grids from 3×3 up to 7×7, ordered by how many presses they need, and 18 boards cut into pictures, from a key to a castle. Each has a par: the fewest presses possible, worked out by the game.

**Play:** https://zach-shirley.github.io/light-flip/

![Light Flip: a 5×5 grid of glowing yellow and dark purple lamps](docs/screenshot.png)

## How to play

- **Number clues** from level 7: some lamps say how many presses are needed on that lamp and the ones it touches. A generator picks them so that every board can be worked out without guessing, and a test checks it. A blue dot shows a pressed lamp, and lamps can be crossed off.
- Click or tap a lamp to press it. It flips, and so do its neighbours above, below, left and right: on goes off, off goes on.
- Switch every lamp off to finish the level.
- **Pictures** open after five solved levels. They have gaps, and two new lamps: one with arrows to its corners flips those instead, and one with side arrows flips its whole row. Most are mirror pictures, and their shortest answers are mirror pictures too.
- The first levels teach the game in short lines under the lamps. If you're well over par on a square, a line explains how to work down the rows. With a mouse, the lamps a press would flip are outlined.
- Pressing a lamp twice cancels out, so each lamp only ever needs pressing once (or not at all).
- Finish in par presses for ★★★, or within 3 more for ★★. **Hint** lights up a lamp worth pressing, but caps that level at ★★. **Undo** and **Restart** are always there.
- Keyboard: the arrow keys move a cursor, **Space** presses, **Z** undoes, **R** restarts, **H** gives a hint. Esc or P pauses.
- Solving a level opens the next one, and you can play up to three unsolved levels ahead.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5671
npm test
npm run build      # base "/"
BASE_PATH=/play/light-flip/ npm run build   # or: npx vite build --base=/play/light-flip/
```

On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `BASE_PATH`. When previewing a base-path build, pass the same `BASE_PATH` to `vite preview`.

## How it works

Vite and TypeScript with no runtime dependencies, drawn on a 2D canvas.

- `src/engine.ts` holds the rules, the level maker and the solver.
  - Each level is made by pressing random lamps on an all-off grid (seeded, so the levels are always the same). That means every level can be solved.
  - The solver treats the puzzle as equations over on/off (arithmetic mod 2). It solves them by Gaussian elimination, then tries every setting of the free presses to find the shortest solution. That shortest solution is the par, and it also powers the hints.
- `src/pictures.ts` holds the picture boards as small maps. `readMap` in `src/engine.ts` turns one into a list of what each press flips, and the same solver finds its par.
- `src/main.ts` draws the glowing lamps, with ripples on each press, and handles undo, hints, stars and saving. Lit lamps have a filament mark and dark lamps a ring, so on and off don't depend on colour alone.

All music and sound effects are synthesised in code with Web Audio (`src/audio.ts`): a calm original night tune in E major with music-box notes over soft pads, plus a chime for each flip. The live site is built and published to GitHub Pages by `.github/workflows/pages.yml` (tests, then a build with base path `/light-flip/`). `build/pwa-plugin.ts` writes a service worker that precaches the build relative to its own scope.

## Verification

- `npm test` (11 tests):
  - gaps, corner lamps and row lamps flip the right lamps;
  - the 30 squares kept their places, and every picture is solved in exactly its par;
  - every mirror picture has a mirror answer;
  - when pictures open, and where Continue goes;
  - a press flips the right lamps, including at edges and corners;
  - pressing twice undoes;
  - every level starts with lamps on, and its par solution switches them all off;
  - the solver's answer is the true fewest presses, checked by brute force on 40 random 3×3 and 4×4 puzzles;
  - the solver reports unsolvable patterns;
  - levels start at 3×3 and are ordered by par;
  - star rules.
- Headless Chromium (Playwright):
  - how-to, menu, play, levels and end screens at 1280×720, 390×844 and 844×390;
  - keyboard cursor, press, undo, hint (capping stars at ★★) and restart;
  - levels 1 to 10 solved with real clicks;
  - stars and bests saved;
  - level 1 solved by taps on phones;
  - the service worker registers;
  - no console errors.
- A separate AI play-test of the live game checked every level's par against its own search, and checked presses at every edge and corner, hints, stars, unlocking, pause and reload. Fixed in v1.1:
  - the level title covered the top lamps on landscape phones (it now sits above the grid, or is skipped where there's no room; the HUD shows the level and grid size);
  - a bigger grid could have a much lower par than the level before it, so levels are now ordered by par;
  - on narrow phones the level pill now reads "Lv N".
- Not tested: real phones and how the music sounds on phone speakers.

## Known limitations

- 48 fixed levels; there's no random or endless mode.

## Story

Part of Foundry's Arcade Classics set: quick, original takes on well-known genres for the Foundry Arcade, a hub of browser games aimed at roughly 11 to 13 year olds. Lamp-switching puzzles are a familiar genre. This game's own pieces are the generated levels with exact par, the hint system, the glowing-lamp look and the music.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, art, level maker, solver, synthesised audio and tests. Zach Shirley chose to build a quick set of original genre games for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

- No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.
