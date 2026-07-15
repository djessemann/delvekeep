# Build order

Seven milestones to **1.0 — a finished game.** Not a prototype, not a vertical slice with an
expansion pack implied. `docs/EXTENDING.md` covers what's out and why; none of it is built here.

Build in order. Don't start N+1 until N meets its definition of done. Each requires
`npm run typecheck` and `npm run test` to pass.

Every milestone has a **Comes later** list naming the milestone that owns each item. Nothing on
those lists is dropped — it's scheduled. Don't pull it forward.

Ship quality at every step. There's no cleanup pass at the end; M7 is the last milestone, not the
polish one.

---

## M1 — The terminal

A pan/zoom/z-navigable ASCII view of a static map. No sim.

**Build:** Vite + TS + PWA scaffold. Font atlas. WebGL2 instanced renderer. Palette. Camera with
integer zoom. Z-rail. Dim underlayer. A hardcoded map (a hill, some stone, a cave) from a stub.

**Done when:** on a real iPad, in landscape, installed to the home screen, offline, you can pan,
pinch and change z-levels at a steady 60fps — and it looks like a place.

**Comes later:** worker and sim (M2), tools (M2), any dwarves (M2).

---

## M2 — Dig

One dwarf, real map gen, working designations.

**Build:** Web Worker + snapshot protocol. Typed-array world. `worldgen.ts`. Connectivity
components. A\*. Dig designation via drag-rect. One dwarf who paths to a designated wall, removes
it, and reveals its neighbors.

**Done when:** you point at rock, a `☺` walks over and digs it, and the tunnel reveals as it goes.
Designating a sealed-off pocket does nothing pathological — verify the dwarf rejects it instantly
via the component check, with no search.

**Comes later:** jobs beyond mining (M3), hauling (M3), needs (M4).

---

## M3 — The fortress works

Seven dwarves, jobs, hauling, stockpiles.

**Build:** Job queue + assignment. Labor grid. Hauling. Stockpile zones. Boulders as items.
Carpentry and masonry workshops. The Fortress sheet: Dwarves, Stocks, Jobs tabs.

**Done when:** you designate a room, seven dwarves dig it out, haul the stone to a pile, and build
a door — with no intervention beyond the designations.

**Comes later:** food and needs (M4), skills and quality (M5), threats (M6).

---

## ▲ Checkpoint — play it for a week

**Stop. Put M1–M3 on the iPad and play it on the couch every evening for a week.**

This is not a go/no-go on the project — the design is settled and the game is getting built. It's
the last cheap moment to fix the one thing with no prior art: **pillar 3, a finger not a keyboard.**
Everything after M3 adds systems on top of the interaction model, and every one of them makes the
model more expensive to change.

The question is whether pointing at rock and watching a `☺` go dig it is *already satisfying with
a finger*. If it isn't, the fix is in `docs/INPUT.md` and `docs/RENDERING.md` — never in more
simulation. Fix it here, then continue.

---

## M4 — Survival

**Build:** Four needs. Food, drink, sleep. Farm plots, 2 crops, still, kitchen. Beds and bedrooms.
Eight thought sources. Happiness. Tantrums. Calendar and seasons.

**Done when:** a fortress can starve, and a well-run one doesn't. A tantrum spiral is legible on the
Dwarves sheet as it happens.

**Comes later:** combat (M6), migrants (M7).

---

## M5 — Industry

**Build:** 8 skills with levels and gains. Quality tiers on crafted items. Crafting workshop. The
remaining ~30 item types and 8 materials, loaded from the converted DF raws. Room value →
`admired a fine room`.

**Done when:** a legendary mason makes a masterwork throne, a dwarf sees it, and gets happier —
and you can trace that whole chain in the UI without guessing.

**Comes later:** trade (M7).

---

## M6 — Danger

**Build:** Squad of 5, station/defend. Combat: 4 hit locations, 3 wound tiers, bleeding. Wealth
curve → ambush → siege. Hospital zone, doctor, infection. Cage and spike traps. Corpses.

**Done when:** goblins arrive on a wealth trigger, a dwarf loses a fight, and **the combat log
reads like something you'd want to paste to a friend.** That clause is the acceptance criterion,
not a garnish on it — the wound model exists to serve the log, per pillar 2.

**Comes later:** the megabeast (M7).

---

## M7 — 1.0

The release. Everything the game promises, complete.

**Build:** Migrant waves (cap 20). Annual caravan, flat buy/sell list. Strange moods → artifacts
with generated descriptions. Cats that adopt dwarves. The megabeast at the top of the wealth curve.
Log tab polish. **The Chronicle** — the generated fortress history on fall or retirement, per
`DESIGN.md`.

**Done when:** you play a fortress from wagon to ending, read the Chronicle, and want to send it to
someone. Then hand it to three people who've never played Dwarf Fortress and watch them get to
year 2 without you talking.

That's 1.0. Ship it.
