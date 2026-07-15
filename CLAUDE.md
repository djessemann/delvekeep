# Delvekeep

A small fortress game about a single hill. Seven dwarves arrive, dig in, and either build
something that endures or produce a good story failing. Runs in a browser, offline, on an iPad,
in 16 colors and CP437 glyphs.

Deeply inspired by Dwarf Fortress. It is not a clone of it, not a port of it, and not a subset
of it — it's a smaller, complete game that inherits DF's ideas and expresses them at its own
scale. **1.0 is a finished product, not a prototype.** Someone who plays it and never gets an
update has a whole game.

This file is always in your context. It is deliberately short. Read the doc for the task you're
on — don't read all of them at once.

| Working on | Read |
|---|---|
| What the game is, its pillars, its arc | `docs/DESIGN.md` |
| Code layout, data model, worker protocol, tick order | `docs/ARCHITECTURE.md` |
| The terminal renderer, font atlas, palette, glyphs | `docs/RENDERING.md` |
| Touch gestures, panels, controls | `docs/INPUT.md` |
| What to build now and when it's done | `docs/MILESTONES.md` |
| What's deliberately out, and where the seams are | `docs/EXTENDING.md` |

## Stack — locked, do not substitute

- TypeScript (strict), Vite, `vite-plugin-pwa`
- WebGL2 for the terminal renderer. No canvas 2D `fillText`, no DOM-per-cell.
- Simulation runs in a Web Worker. Main thread renders and handles input. Nothing else.
- IndexedDB (via `idb`) for saves. No `localStorage`.
- Vitest for tests.
- No game engine, no React, no state library, no ECS library. Vanilla TS.

## Commands

```bash
npm run dev         # vite dev server
npm run build       # production build
npm run typecheck   # tsc --noEmit  — must pass before any milestone is done
npm run test        # vitest run
```

## Invariants — never violate these

1. **Everything on the map grid is a CP437 glyph in one of 16 palette colors.** No sprites,
   no images, no anti-aliased text on the grid, no colors outside `PALETTE`.
2. **Zoom is an integer cell size** (8/12/16/24/32px). Never fractional. Bitmap glyphs at
   fractional scale look like mud.
3. **The sim never touches the DOM and never blocks on the main thread.** All sim state lives
   in the worker.
4. **Map storage is struct-of-arrays typed arrays**, never an array of tile objects.
5. **Never run A\* toward a target without checking the connectivity component first.** This
   is the single mistake that destroys DF's framerate. See `docs/ARCHITECTURE.md`.
6. **The combat log and announcement text are gameplay features, not debug output.** Write
   them like prose. They are the reason anyone plays this.
7. **Landscape-first.** Portrait may letterbox; it does not get a separate layout.

## Scope

`docs/DESIGN.md` defines what's in. `docs/EXTENDING.md` lists what's deliberately out of 1.0 —
some of it is a possible future release with an architectural seam already waiting for it, and
some of it is permanently a different game. **Either way, none of it gets built during 1.0.**

If a task seems to require something from the out-of-scope list, stop and say so rather than
building it. A system half-added ahead of its release is worse than one that isn't there.

## Working agreement

- **One milestone at a time.** Do not start milestone N+1 until N meets its definition of done.
- **Do not add systems that aren't in the current milestone**, even if they're "almost free."
- `npm run typecheck` and `npm run test` must pass before you call a milestone complete.
- When the design doc doesn't specify something, pick the boring option and note the choice in
  a comment. Do not invent new mechanics.
- Prefer deleting code over adding flags to it.
- Ship quality at every milestone. There is no cleanup pass at the end.
