# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

An Arkanoid/Breakout browser game built with plain HTML, CSS and JavaScript — **zero dependencies**, no build step, no package manager, no test framework. The README, the specs, code comments, UI text and commit messages are all in **Spanish**; the user writes in Spanish.

Every feature is built **spec-first**: nothing larger than a bug fix lands without a spec in `specs/` that has been approved by the user. The specs are the source of truth for what the game does and why.

## Running

There is nothing to build. Serve the folder over HTTP and open the page in a browser (loading the spritesheet via `file://` can fail because `loadSpritesheet` draws the image onto a canvas):

```
npx serve .        # or: python -m http.server
```

There are no automated tests. Verification is manual, following each spec's "Prueba manual" notes and its acceptance criteria. Specs often suggest console shortcuts for testing (e.g. `state.bricks.forEach((b, i) => { b.alive = i === 0; })` to leave a single brick).

## Code layout

Three files at the repo root, all classic scripts (no ES modules — decided in SPEC 01):

- `index.html` — a single `<canvas id="game">` of 448×512 logical px. Loads `assets/spritesheet.js` then `game.js` with plain `<script>` tags. It must stay at the root because the spritesheet path is resolved relative to the page.
- `style.css` — centers the canvas and scales it with CSS keeping the aspect ratio, `image-rendering: pixelated`.
- `game.js` — all game logic, split into sections marked by `// ----` banner comments with Spanish names (`Estado`, `Sonido`, `Entrada`, …):
  - **Constants** at the top (`CANVAS_W`, `HUD_H`, `BRICK_W`, `PADDLE_SPEED`, `LEVEL_SPEEDS`, `MAX_DT`, …). Tunable values live here, never as magic numbers inside functions.
  - **A single `state` object** holding everything mutable: `mode`, `level`, `score`, `lives`, `paddle`, `ball`, `bricks`, `explosions`, `input`.
  - **`state.mode` is a state machine**: `'ready' | 'playing' | 'paused' | 'cleared' | 'won' | 'lost'`. Each spec that touches it documents its transitions in a `Desde | Evento | Hacia` table. Space/click go through `onAction()`, P through `togglePause()`.
  - **Loop**: `requestAnimationFrame` started from the `loadSpritesheet` callback → `frame(now)` → `update(dt, now)` + `draw(now)`. `dt` is in seconds, capped at `MAX_DT`; all speeds are px/s.
  - **Rendering** is entirely on the canvas, HUD and overlays included (`drawHud`, `drawOverlay`, `drawStateMessage`) — no DOM HUD.

Conventions: canvas-logical pixel coordinates, origin top-left, `x, y` is a rectangle's top-left corner. Sounds go through `playSound(name)`, which swallows `play()` rejections.

## Assets (already provided — build on them, don't replace them)

- `assets/spritesheet.js` — defines globals:
  - `SPRITES` — source rects (`sx, sy, sw, sh`) for `paddle`, `ball`, and `blocks.<color>` (gray, red, yellow, cyan, magenta, hotpink, green).
  - `EXPLOSION_FRAMES.<color>` — 4-frame break animation per block color; `EXPLOSION_DURATION` = 150 ms. Note: `EXPLOSION_FRAMES.gray` points to the same frames as `red`.
  - `loadSpritesheet(cb)` — loads `assets/spritesheet-breakout.png` and calls `cb` when ready.
  - `drawSprite(ctx, name, x, y, w, h)` — `name` is `'paddle'`, `'ball'`, or `'block_<color>'`. `drawFrame(ctx, frame, x, y, w, h)` draws a single explosion frame. Both are no-ops until the sheet has loaded.
- `assets/sounds/ball-bounce.mp3`, `assets/sounds/break-sound.mp3` — collision sound effects.

## Spec-driven development

### Skills

The `/spec` and `/spec-impl` skills come from `Klerith/fernando-skills`, pinned in `skills-lock.json`. They live in `.agents/skills/` (pinned source) and are mirrored in `.claude/skills/` (what Claude Code loads); keep both copies identical. Both skills set `disable-model-invocation`: only the user starts them.

- `/spec <descripción>` — clarifying questions in blocks of 3–5 (using `AskUserQuestion`), then writes `specs/NN-slug.md` in state `Borrador`. Writes no code and stops after saving.
- `/spec-impl NN-slug` — refuses unless the state is `Aprobado`. Requires a clean working tree, creates/switches to branch `spec-NN-slug`, summarizes the spec, then implements the plan **one step at a time, pausing for review after each step**.

### Lifecycle of a spec

```
/spec  →  Borrador  →  (user reviews, sets Aprobado by hand)  →  /spec-impl  →  verify criteria  →  Implementado
```

- Only the **user** changes a spec from `Borrador` to `Aprobado`. Never do it yourself.
- After implementing, verify every acceptance criterion, tick it (`- [x]`), and set the state to `Implementado`.
- Valid states (Spanish set, used consistently): `Borrador`, `En revisión`, `Aprobado`, `Implementado`, `Obsoleto`.

### Spec format (match it exactly)

File name `specs/NN-slug.md`: two-digit sequential number + Spanish kebab-case slug (`01-mvp-jugable.md`, `02-niveles-velocidad.md`). Structure, following `.claude/skills/spec/template.md` but with Spanish headings:

```markdown
# SPEC NN — Título corto

> **Estado:** Borrador
> **Depende de:** SPEC 01          (or "Ninguna")
> **Fecha:** YYYY-MM-DD
> **Objetivo:** Una sola frase.

## Alcance            → **Dentro:** / **Fuera de alcance (para futuras specs):**
## Modelo de datos    → real JS snippets, "Convenciones:" list, transitions table if state.mode changes
## Plan de implementación   → numbered steps, each runnable on its own and ending in "Prueba manual: …"
## Criterios de aceptación  → boolean checklist "- [ ] …"
## Decisiones         → "- **Sí:** … reason." / "- **No:** … reason."
## Riesgos            → "| Riesgo | Mitigación |" table (optional)
## Qué **no** entra en esta spec   → repeated out-of-scope list, ending "Cada uno de estos, si llega, irá en su propia spec."
```

Writing rules seen in existing specs: one idea per sentence, concrete names (exact files, constants, UI strings in backticks), no TODOs, no full functions — only data-structure snippets. Later specs describe changes as deltas over earlier ones ("el resto no cambia respecto a la SPEC 01") and quantify risks with numbers (e.g. tunneling checked against `MAX_DT` and the ball speed).

### Implementation rules

- **Implement what the spec says.** If something looks suboptimal, mention it as an observation, but don't change behavior silently — spec changes go into the spec.
- **Ambiguity → stop**, describe it, offer 2–3 concrete options, wait for the user.
- **Out-of-scope requests → don't implement them on the spec branch**; suggest noting them for a future spec. Each spec's "Fuera de alcance" list is the backlog of candidate specs.
- Respect earlier specs' decisions (e.g. no ES modules, canvas HUD, fixed 448×512 canvas, velocities in px/s) unless a new spec explicitly overrides them.

### Workflow config — `specs/.spec-config.yml`

- `AutoCreateBranch: true` — `/spec-impl` creates `spec-NN-slug` without asking.
- `AutoCommitSteps: false` — `/spec-impl` **never commits**; committing is the user's call. Only commit when explicitly asked.

Don't overwrite this file; the user owns its settings.

### Commit message conventions

Spanish, imperative third person, no prefix tags. Spec milestones use fixed phrasing:

- `Añade SPEC NN: <título en minúsculas>` — the spec file is added.
- `Implementa SPEC NN: <título en minúsculas>` — the implementation.
- `Marca la SPEC NN como implementada` — state change to `Implementado` / ticked criteria.
- Fixes and tweaks between specs: `Corrige …`, `Añade …`, etc.
