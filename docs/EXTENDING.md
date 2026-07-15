# Scope & Extension

## Read this first

**1.0 is complete.** Nothing on this page is missing from the game — the game is the thing
described in `DESIGN.md`, and it's whole. This page exists for two reasons: to say clearly what
is *out*, so it doesn't creep in; and to record where the architecture already has room, so that
if there's ever a 1.1, it lands as a release instead of a rewrite.

**Nothing here gets built during 1.0.** Not partially, not behind a flag, not "stubbed for later."
A system half-added ahead of its release is worse than one that isn't there — it costs
maintenance, it misleads the next reader, and it never gets finished. If a task seems to need
something from this page, stop and say so.

## Seams already in the architecture

These are deliberate. They cost nothing now and they're what makes a later release cheap.

| Seam | Where | What it buys |
|---|---|---|
| **Content is data** | `data/*.json`, converted from DF raws | New creatures, plants, materials, items are new rows. No code. |
| **16 spare cell flag bits** | `shared/pack.ts` — bits 16–31 | Water depth, smoke, gas, temperature can ride the existing snapshot protocol with no changes to it. |
| **Depth is a constant** | `D = 6` in `shared/constants.ts` | World storage, connectivity, and the z-rail all derive from it. Deeper fortresses are a constant bump plus worldgen and rail layout — not a rewrite. |
| **Map size is a constant** | `W`, `H` in `shared/constants.ts` | Same. Watch A\* and flood-fill cost; both scale linearly in tile count. |
| **Tick order is a list** | `sim/worker.ts` | New systems slot into `sim/systems/` and register at a position. Fluids would sit between movement and work. |
| **Materials are `Uint8`-indexed** | `world.material` | 8 in use, 256 addressable. |
| **Glyph table is one table** | `shared/constants.ts` | New content is new rows, one place. |
| **Saves are versioned from day one** | `sim/save.ts` | Migration hooks exist before they're needed, which is the only time it's cheap to add them. |

Keep these seams honest as you build. They're free now and expensive to retrofit.

## Candidate releases

Ordered by what a player would miss most. **None of this is committed.**

**1.1 — Water.** Three levels, no pressure. The single most-missed system, and the one that turns
digging from a layout puzzle into a hazard. Rides the spare cell flag bits, slots into the tick
order between movement and work, needs a hard cap on active-tile count per tick or it eats the
frame budget — which is exactly the trap DF fell into. Ships with wells, and `≈` is already in
the glyph table.

**1.2 — The deep.** 12–16 z-levels, real caverns, magma at the bottom. Needs water first (magma
without water is a lava lamp) and a connectivity/pathing perf pass at the new tile count.
Unlocks a genuine reason to dig down rather than out.

**1.3 — Engineering.** Levers, pressure plates, floodgates, bridges. Only worth building after
water, because water is the reason any of it is interesting.

**1.4 — Bestiary.** Forgotten beasts, werebeasts, necromancers. Mostly data plus one system each,
which is why it's cheap and why it's tempting to do early. Don't — a bigger bestiary before the
combat log is great is just more text nobody reads.

**Desktop / keyboard.** Deliberately post-1.0. If a keyboard path exists during development, it
becomes the path of least resistance and the touch model never gets properly solved. Pillar 3
depends on there being no fallback.

## Permanently out

Not "later." These are a different game, and building them would make Delvekeep worse rather than
bigger:

- **Adventure mode, Arena** — a different game entirely.
- **Legends / world history simulation** — Delvekeep's history is the one you make. That's the
  Chronicle, and adding a pre-written history would dilute it.
- **Nobles, mandates, justice** — this game's drama comes up the hill from outside.
- **Dwarven computing, minecart physics** — the reward for depth you can't see is depth you can't
  see.
- **50 skills, 100 labors, hundreds of item types** — violates pillar 1 by construction.
