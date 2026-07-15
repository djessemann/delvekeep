# Design

## What Delvekeep is

A small fortress game about a single hill.

Seven dwarves arrive with a wagon. They dig in, feed themselves, get drunk, make things, and
meet whatever comes up the hill at them. Over a few in-game years the fortress either becomes
something that endures or it comes apart — and either way it leaves behind a chronicle worth
reading. That's the whole game. It fits on an iPad, works on a plane, and is drawn entirely in
CP437 glyphs in sixteen colors.

Its lineage is Dwarf Fortress, openly and gratefully. It inherits DF's ideas: dwarves with inner
lives, a fortress you shape by pointing at rock, and a simulation that produces stories nobody
wrote. It does not inherit DF's scale, and it isn't trying to. **DF is a 20-year simulation you
experience the surface of. Delvekeep is a small machine where you can see all the moving parts.**

## Pillars

**1. Every system is visible.**
If you can't see it on screen and act on it, it isn't in the game. This — not budget — is the
rule that decides what's in and what's out. Temperature isn't here because you'd never watch it
happen. Strange moods are here at full strength because you would. When a question comes up about
whether to add something, this is the test.

**2. The output is a story.**
Systems are judged on anecdotes per hour, not on fidelity. The combat log is the product; the
wound model underneath is a means to it. Fake the physics. Write the log well.

**3. A finger, not a keyboard.**
Every interaction is designed for touch from scratch, because there's no prior art to copy and
no fallback to hide behind. See `docs/INPUT.md`.

## The arc

Delvekeep has a shape. It is not an open-ended sandbox that stops when you get bored.

- **Year 1 — Dig in.** Shelter, food, booze, beds. The threat is starvation and your own
  disorganization.
- **Year 2 — Build.** Workshops, skills, quality, wealth. Migrants arrive. Wealth draws the first
  ambush.
- **Year 3+ — Hold.** Sieges scale on the wealth curve. Artifacts appear. At the top of the curve,
  a megabeast comes.

**Ending.** The fortress falls, or you retire it. Both are endings; neither is a failure state.
Either one produces the **Chronicle** — a generated history of your fortress: its dwarves and how
they died, its artifacts and who made them, its sieges, its best and worst days, pulled from the
log the game has been writing the whole time. The Chronicle is the thing you screenshot and send
to someone. It's the completion artifact and the reason all three pillars exist.

## Numbers

| | |
|---|---|
| Map | 96 × 96 × 6 (55,296 tiles) |
| Z-levels | 0 = deepest, 5 = sky. Surface at z=4. |
| Dwarves | 7 start, cap 20 |
| Sim tick | 15 Hz |
| Render | 60 Hz, decoupled from sim |
| Calendar | 4 seasons × 28 days. 1 day = 100 ticks. |
| Skills | 8 |
| Labors | 10 |
| Item types | ~30 |
| Materials | 8 (of 256 addressable) |
| Palette | 16 colors, fixed |

## Lineage — how DF's ideas land here

Read this column-by-column as *"the same idea, at this game's scale"* — not as a list of things
that are missing. Each right-hand cell is the finished 1.0 design.

| System | In Dwarf Fortress | In Delvekeep |
|---|---|---|
| **Setting** | Centuries of simulated history, civs, myths, Legends mode | One hill, generated directly. Civilizations are names on a caravan manifest. The history that matters is the one you make, and it's in the Chronicle. |
| **Depth** | ~200 z-levels, sky to magma sea | 6. Sky, surface, four down. Stone, ore, gems, one cavern. A fortress you can hold in your head. |
| **Dwarves** | ~50 skills, personality facets, values, goals, relationships, dreams | 8 skills, 3 trait tags, 4 needs. Every one legible on one sheet. |
| **Inner life** | Thoughts, emotions, stress, tantrum spirals, madness | One happiness meter, 8 thought sources, tantrums at the bottom. **Strange moods → artifacts, at full strength.** |
| **Work** | ~100 labors, manager, work orders, burrows, priorities | 10 labors on a toggle grid. Automatic hauling. If the labor's on and the job's reachable, they take it. |
| **Combat** | Per-limb bone/fat/muscle/nerve, organ punctures, momentum physics | 4 hit locations, 3 wound tiers, bleeding — in service of a log that reads like a saga. |
| **Medicine** | Diagnosis, sutures, casts, traction, crutches, soap | Hospital zone, a doctor, time, infection risk. |
| **Water & magma** | 7-level pressure flow, pumps, aquifers | Not modeled in 1.0. The fortress is a dry one. Water has a designed seam for a later release — see `EXTENDING.md`. |
| **Temperature** | Every tile and item, fire, melting | Not modeled. Seasons are narrative, not thermal. You'd never see the difference. |
| **Materials** | Hundreds of types, full material science | 30 items, 8 materials, **quality tiers** — which is the part you can actually see, because it feeds moods. |
| **Food** | Farming, brewing, cooking, milling, fishing, butchering, tanning, tallow, soap | Plot → 2 crops → still → booze; kitchen → meals. A chain you can hold in your head, that can still kill you. |
| **Animals** | Taming, breeding, pasture, war dogs, vermin | 3 species. **Cats adopt dwarves.** Non-negotiable. |
| **Governance** | Nobles, mandates, demands, hammerer, prison | One expedition leader, title only. This game's drama is external. |
| **Trade** | Caravans, depot, negotiation, civ ethics | An annual caravan and a list. |
| **Threats** | Ambush → siege, megabeasts, forgotten beasts, werebeasts, necromancers | Ambush → siege on a wealth curve, capped by one megabeast. A curve with a top, matching the arc. |
| **Machinery** | Levers, plates, gears, axles, minecarts, dwarven computing | Cage and spike traps. Dwarven engineering needs water to be interesting; it isn't in 1.0. |
| **Military** | Squads, uniforms, schedules, training, archery | One squad of 5. Station, defend, one uniform toggle. |
| **Modes** | Fortress, Adventure, Legends, Arena | One mode, done well. |

## The eight skills

Mining, Carpentry, Masonry, Farming, Brewing, Cooking, Crafting, Fighting.

Level 0–5 (Dabbling → Legendary), gained by doing. Level gates the quality tier of output and the
speed of the job. Nothing else — because nothing else would be visible.

## The ten labors

Mine, Chop, Haul, Build, Farm, Brew, Cook, Craft, Heal, Fight.

A grid of dwarves × labors, all toggles. Haul defaults on for everyone. No priorities, no burrows,
no manager: the whole labor system is one screen you can read in five seconds.

## Four needs

Food, Drink, Sleep, Social. Each decays; each has a satisfy action (eat, drink, sleep in a bed, be
near another dwarf while not working). Unmet needs feed thoughts, thoughts feed happiness.

## Eight thought sources

`ate a fine meal` · `drank booze` · `slept in a good bed` · `slept on the floor` ·
`admired a fine room` · `saw a corpse` · `was caught in the rain` · `made a masterwork`

Each has a valence and a decay. Happiness is a rolling sum, clamped. Bottom of the range for too
long → tantrum: the dwarf stops working and breaks a nearby item, which makes other dwarves
unhappy. That's the spiral, and it's fully visible on the Dwarves sheet.

## Strange moods

Random, ~1 per season, weighted toward high-skill dwarves. The dwarf seizes a workshop, demands
2–3 materials by name, stops eating and sleeping, and works until done. Output is an artifact: a
named item with a generated description, a permanent `admired a fine room` radius, a log entry,
and a line in the Chronicle. If materials aren't supplied in time, the dwarf goes berserk.

Roughly 200 lines of code, and the highest anecdote-per-line ratio in the game.

## Content data

Bay 12 released the `vanilla_*` raw text files into the public domain. Lift creature, plant, and
material definitions from them rather than authoring content by hand. Convert the subset you need
to JSON under `data/` at build time. Attribute in the README.

Delvekeep shares no code with Dwarf Fortress, which is closed-source and unavailable. This is a
clean-room game that owes DF its ideas and says so.
