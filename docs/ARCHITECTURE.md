# Architecture

Built for the 1.0 game in `DESIGN.md`. Several choices here leave deliberate room for a
later release — those seams are catalogued in `EXTENDING.md`. Keep them honest; they're free
now and expensive to retrofit. Do not build *into* them during 1.0.

## Layout

```
src/
├── main.ts                 # bootstrap, worker spawn, RAF loop
├── shared/
│   ├── protocol.ts         # message types across the worker boundary
│   ├── constants.ts        # W, H, D, TICK_HZ, PALETTE, glyph enums
│   └── pack.ts             # cell pack/unpack helpers
├── sim/                    # WORKER ONLY — must not import anything from render/ or input/
│   ├── worker.ts           # message loop, tick scheduler
│   ├── world.ts            # typed-array map storage + accessors
│   ├── worldgen.ts
│   ├── connectivity.ts     # component labelling — read this before touching pathing
│   ├── path.ts             # A*
│   ├── jobs.ts             # job queue + assignment
│   ├── dwarves.ts          # entity array, needs, skills, traits
│   ├── systems/
│   │   ├── needs.ts
│   │   ├── movement.ts
│   │   ├── work.ts
│   │   ├── combat.ts
│   │   ├── mood.ts
│   │   └── events.ts       # migrants, caravan, ambush
│   ├── log.ts              # announcement + combat prose generation
│   └── save.ts
├── render/                 # MAIN THREAD ONLY
│   ├── terminal.ts         # WebGL2 instanced glyph renderer
│   ├── atlas.ts            # font → texture atlas at load
│   ├── camera.ts           # pan/zoom/z, all local, never round-trips to the worker
│   └── compose.ts          # sim snapshot → cell buffer
├── input/
│   ├── gestures.ts         # pointer events → intents
│   └── ui/                 # toolbar, z-rail, bottom sheets (plain DOM, off-grid only)
└── data/                   # JSON converted from DF raws at build time
```

`sim/` and `render/` share only `shared/`. Enforce it — if a sim file ever imports from
`render/`, the architecture has failed.

## Map storage

Struct-of-arrays. Never an array of tile objects.

```ts
const W = 96, H = 96, D = 6;
const N = W * H * D;              // 55,296

terrain:  Uint8Array(N)   // 0 air, 1 wall, 2 floor, 3 ramp, 4 upstair, 5 downstair, 6 updown
material: Uint8Array(N)   // index into MATERIALS
flags:    Uint8Array(N)   // bit 0 hidden, 1 designated-dig, 2 has-building, 3 stockpile...
comp:     Uint16Array(N)  // connectivity component id, 0 = impassable

idx(x, y, z) => z * W * H + y * W + x
```

All accessors go through `world.ts`. Nothing else indexes the arrays directly.

## Pathfinding — read this before writing any of it

**Use A\*. Do not build flow fields.** With 20 dwarves on 55K tiles, plain A* is comfortably
fast — DF's famous pathing collapse comes from 200+ dwarves on 16M tiles repathing constantly,
which is not this game's problem. Flow fields here would be complexity for nothing.

What actually matters:

1. **Connectivity components.** `connectivity.ts` labels every passable tile with a component
   id via flood fill (ramps and stairs connect z-levels). Recompute incrementally when the map
   changes. **Before running A\*, compare `comp[from]` and `comp[to]`. If they differ, the
   target is unreachable — fail in O(1) and never search.** A dwarf A*-ing toward a sealed-off
   tile and exhausting the entire map is *the* framerate killer. Guard it here.
2. **Repath rarely.** Path on job assignment, then cache. Repath only if the map dirties on a
   tile in your remaining path, or the job is reassigned. Never per tick.
3. Octile heuristic, allow diagonals on the same z, no diagonals through wall corners.

## Entities

20 dwarves. **No ECS.** A plain `Dwarf[]` with a systems pipeline over it is correct at this
scale; an ECS would be pure ceremony. Same for animals and invaders — separate small arrays.

```ts
interface Dwarf {
  id: number; name: string;
  x: number; y: number; z: number;
  skills: Uint8Array;        // 8 entries, level 0-5
  traits: string[];          // 3 tags
  needs: Float32Array;       // 4 entries, 0-1
  happiness: number;
  thoughts: Thought[];
  job: Job | null;
  path: Int32Array | null;   // packed tile indices
  pathStep: number;
  wounds: Wound[];
  mood: Mood | null;
}
```

## Tick order — fixed, 15 Hz

1. Calendar
2. Needs decay
3. Event checks (migrant, caravan, ambush, strange mood)
4. Job assignment — idle dwarves claim reachable jobs matching their labors
5. Pathing — only for dwarves that need a new path
6. Movement
7. Work progress
8. Combat
9. Mood / thoughts / happiness
10. Log flush
11. Snapshot post

## Worker protocol

Main → worker, on user action:

```ts
type Command =
  | { t: 'designate'; kind: 'dig'|'chop'|'clear'; rect: Rect; z: number }
  | { t: 'build'; kind: BuildKind; x: number; y: number; z: number }
  | { t: 'zone'; kind: ZoneKind; rect: Rect; z: number }
  | { t: 'labor'; dwarf: number; labor: number; on: boolean }
  | { t: 'speed'; value: 0|1|2|3 }
  | { t: 'save' } | { t: 'load'; slot: string };
```

Worker → main, every tick:

```ts
interface Snapshot {
  t: 'frame';
  tick: number;
  date: { season: number; day: number };
  cells: Uint32Array;      // TRANSFERABLE. Two full z-slices: current z and z-1.
  entities: EntityLite[];  // small — id, x, y, z, glyph, color, name
  log: string[];           // new announcements since last tick
  alerts: Alert[];
}
```

**Post whole z-slices, not the viewport.** 96×96×2 = 18,432 cells = 72KB as `Uint32Array`, at
15 Hz ≈ 1.1 MB/s. Trivial. The payoff: the main thread holds the entire slice, so **panning and
zooming are pure main-thread operations at 60fps that never round-trip to the worker.** Viewport
snapshots would make pan feel laggy. This is the whole reason for the design.

Allocate a fresh buffer per tick. It's 72KB; the GC is fine with it. If profiling ever disagrees,
double-buffer and transfer the old one back with the next command — but don't do that up front.

## Cell packing

```
bits  0-7   glyph index (CP437, 0-255)
bits  8-11  foreground palette index (0-15)
bits 12-15  background palette index (0-15)
bits 16-31  flags (dim-underlayer, designated, selected, ...)
            ~4 of 16 in use. Deliberate headroom - see EXTENDING.md.
```

`shared/pack.ts` owns pack/unpack. Both sides import it.

## Saves

Serialize the sim state (typed arrays as raw buffers + a JSON header) and store in IndexedDB
via `idb`. Autosave each season change and on `visibilitychange`. **Version the format from day
one and put the migration hook in before it's needed** — it's the only time it's cheap.

**iPad note:** Safari evicts script-writable storage after ~7 days of non-use — *except* for
web apps installed to the home screen. "Add to Home Screen" isn't a nicety here; it's what
protects the save file. Prompt for install after the first successful embark.

## Other iPad gotchas

- Handle `webglcontextlost` / `webglcontextrestored`. Unhandled, backgrounding the app gives you
  a permanent black screen. Rebuild the atlas on restore.
- `touch-action: none` on the canvas, or Safari steals your drags for scroll.
- Cap the canvas backing store at 2× DPR. 3× on a large iPad is wasted fill rate.
- Pause the sim on `visibilitychange`. Don't let it run in a backgrounded tab.
