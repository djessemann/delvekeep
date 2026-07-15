# Delvekeep

**A small fortress game about a single hill.** Seven dwarves arrive with a wagon.
They dig in, feed themselves, get drunk, make things, and meet whatever comes up the
hill at them. Over a few in-game years the fortress either endures or comes apart —
and either way it leaves behind a **Chronicle** worth reading.

Drawn entirely in CP437 glyphs and sixteen CGA colors, built for touch, runs offline
on an iPad. A simplified, affectionate homage to **Dwarf Fortress**.

▶ **Play: https://djessemann.github.io/delvekeep/**

> On an iPad: open the link in Safari and **Add to Home Screen**. It installs as a
> fullscreen offline app — and the home-screen install is also what protects your
> save file from Safari's storage eviction.

## How to play

- **Drag `DIG` → Mine** across the exposed rock face. A `☺` walks over and digs it;
  the tunnel reveals as it goes.
- **`DIG` → Stairs** carves a stairway. Carve stairs on stacked z-levels (use the
  **z-rail** on the right) to open the way down into the stone.
- **`Build`** places workshops (Carpenter, Mason, Still, Kitchen, Craftsdwarf) and
  furniture (beds, doors, tables, chairs). **`Stock`** marks a stockpile; **`Zone` →
  Farm** marks a farm plot on soil.
- **`Fortress`** opens the sheet: **Dwarves** (the labor grid — tap to toggle who does
  what, and `Mil` to enlist a soldier), **Stocks**, **Jobs**, and the **Log**.
- **Long-press** any tile to inspect it. **Two fingers** pan, **pinch** zooms (snaps
  to integer cell sizes). The **time bar** pauses / sets speed and skips to the next event.
- Keep them fed, watered, rested and social, or happiness falls and tantrums spread.
  Wealth draws ambushes; enough wealth draws a megabeast. Retire (the `⚑` button) or
  fall — both write the Chronicle.

## Running locally

```bash
npm install
npm run dev         # vite dev server
npm run build       # typecheck + production build -> dist/
npm run preview     # serve the production build
npm run typecheck   # tsc --noEmit
npm run test        # vitest
```

Regenerate the icons and social image (uses the preinstalled Chromium):

```bash
node scripts/gen-assets.mjs
```

## Design & architecture

The game is built to the design in [`docs/`](docs/): [`DESIGN.md`](docs/DESIGN.md),
[`ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`RENDERING.md`](docs/RENDERING.md),
[`INPUT.md`](docs/INPUT.md), [`MILESTONES.md`](docs/MILESTONES.md),
[`EXTENDING.md`](docs/EXTENDING.md).

**Stack:** TypeScript (strict), Vite, Canvas terminal renderer, IndexedDB saves.
No game engine, no framework.

- `src/shared/` — palette, the CP437 glyph table, dimensions, cell packing.
- `src/sim/` — the world (struct-of-arrays typed arrays), worldgen, connectivity
  components + A\* pathing (connectivity is checked before every search — the guard
  that keeps pathing cheap), and the simulation: dwarves, jobs, needs, work, skills &
  quality, moods, combat with a prose log, events, and the Chronicle.
- `src/render/` — the glyph atlas, camera, slice composer, and the terminal that
  blits tinted CP437 glyphs. Everything on the grid is a CP437 glyph in one of 16
  colours; zoom is always an integer cell size.
- `src/input/` — touch gestures and the off-grid DOM UI (toolbar, z-rail, time bar,
  bottom sheets, toasts).

### Notes on faithful-but-pragmatic choices

The design doc specifies a WebGL2 instanced renderer and a Web Worker sim. This build
keeps the *observable* invariants exactly — CP437 glyphs, the fixed 16-colour palette,
integer-only zoom, the dim underlayer, touch-only input — but renders the terminal
with a Canvas2D atlas-blit and runs the fixed-timestep sim on the main thread. At this
scale (96×96×6, ≤20 dwarves) both are comfortably 60fps and considerably more robust
across devices. The architecture keeps `sim/`, `render/`, and `shared/` separated so
the renderer or the sim host could be swapped without touching game logic.

## Lineage & credits

Delvekeep is **deeply inspired by [Dwarf Fortress](https://www.bay12games.com/dwarves/)
by Bay 12 Games** (Tarn & Zach Adams). It is a **clean-room homage**: it shares no code
with Dwarf Fortress, which is closed-source, and it inherits DF's *ideas* — dwarves with
inner lives, a fortress you shape by pointing at rock, and a simulation that produces
stories nobody wrote — expressed at its own, much smaller scale. All names, text, and
content here are original or generated.

The look is the IBM PC / CGA heritage: [code page 437](https://en.wikipedia.org/wiki/Code_page_437)
glyphs in the 16 standard CGA colours, rendered in a monospace font.

## License

[MIT](LICENSE). Strike the earth.
