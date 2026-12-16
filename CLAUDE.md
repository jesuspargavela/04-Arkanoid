# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

An Arkanoid/Breakout browser game built with plain HTML, CSS and JavaScript — **zero dependencies**, no build step, no package manager, no test framework. The game itself is **not implemented yet**; only assets exist so far. The README and the user write in Spanish.

## Running

There is nothing to build. Serve the folder over HTTP and open the page in a browser (loading the spritesheet via `file://` can fail because `loadSpritesheet` draws the image onto a canvas):

```
npx serve .        # or: python -m http.server
```

## Assets (already provided — build on them, don't replace them)

- `assets/spritesheet.js` — a classic (non-module) script that defines globals. Load it with a plain `<script>` tag before the game code:
  - `SPRITES` — source rects (`sx, sy, sw, sh`) for `paddle`, `ball`, and `blocks.<color>` (gray, red, yellow, cyan, magenta, hotpink, green).
  - `EXPLOSION_FRAMES.<color>` — 4-frame break animation per block color; `EXPLOSION_DURATION` = 150 ms.
  - `loadSpritesheet(cb)` — loads `assets/spritesheet-breakout.png` (path relative to the page, so the HTML page must sit at the repo root) and calls `cb` when ready. Start the game loop from this callback.
  - `drawSprite(ctx, name, x, y, w, h)` — `name` is `'paddle'`, `'ball'`, or `'block_<color>'`. `drawFrame(ctx, frame, x, y, w, h)` draws a single explosion frame. Both are no-ops until the sheet has loaded.
- `assets/sounds/ball-bounce.mp3`, `assets/sounds/break-sound.mp3` — collision sound effects.

## Workflow: spec-driven development

The repo uses the `spec` / `spec-impl` skills (in `.agents/skills/`, pinned in `skills-lock.json`):

- `/spec <feature>` — asks clarifying questions, then writes `specs/NN-slug.md` (state `Draft`) and seeds `specs/.spec-config.yml`. Writes no code.
- `/spec-impl NN-slug` — only runs on a spec whose state is Approved; creates branch `spec-NN-slug` and implements it step by step. Behavior is controlled by `AutoCreateBranch` / `AutoCommitSteps` in `specs/.spec-config.yml`.

Large features should go through a spec before code is written. When specs exist, follow their conventions (language, numbering, section names).
