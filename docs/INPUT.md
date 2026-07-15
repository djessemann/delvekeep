# Input

Classic DF is 100% keyboard. Every keybind here has to become a gesture or a persistent control,
and there is no prior art to copy. **This file is the game's riskiest surface — when in doubt,
prefer a visible persistent control over a hidden gesture.**

**No keyboard support, at all.** Not as a fallback, not for debugging. If one exists it becomes
the path of least resistance and the touch model never gets properly solved. This is pillar 3 and
it's load-bearing; a desktop path is a post-1.0 question (`EXTENDING.md`), not a dev convenience.

## Gestures

| Gesture | Action |
|---|---|
| One-finger drag on grid | **Designate a rectangle** with the active tool |
| Two-finger drag | Pan |
| Pinch | Zoom (snaps to integer cell sizes) |
| Long-press (400ms) | Inspect tile → bottom sheet |
| Tap on empty grid with no tool | Deselect / dismiss sheet |

One-finger drag is reserved for designation — it's the highest-frequency action and it maps
exactly onto DF's rectangle designations (`d`, `k`). That's a lucky break; don't spend it on pan.

Live preview the designation rect while dragging: highlight cells with the designation glyph and
show a `12 × 8` count near the finger. Release commits. Drag off-canvas cancels.

## Persistent controls

**Bottom toolbar** — five items, that's the budget:

`Dig` · `Build` · `Zone` · `Stock` · `Inspect`

Selecting one opens a one-level submenu above it (Dig → Mine/Channel/Chop/Remove). Never two
levels. Active tool is always visibly latched — the player must never be unsure what a drag will do.

**Z-rail** — a vertical control pinned to the right edge, always visible, showing all 6 levels
with the current one marked and a depth label. Drag or tap to change.

DF uses transient `<` / `>` keys, which is wrong for touch: on an iPad, depth needs to be a
persistent, visible object rather than a state you have to remember. The rail also gives you a
free place to surface per-level info later (dwarf count, unread alerts).

**Time bar** — top left. `⏸ 1× 2× 3×` plus a *skip to next event* button. Skip runs the sim
fast-forward until the next announcement of Alert level or higher, or 1 in-game day, whichever
comes first. Date and season sit next to it.

## Panels

**One Fortress sheet, four tabs:** `Dwarves` · `Stocks` · `Jobs` · `Log`.

DF's information lives in deep nested screens; that structure does not survive contact with a
touchscreen. Collapse it to this. If something doesn't fit in four tabs, it's a sign the feature
is out of scope.

- **Dwarves** — the labor grid (dwarves × 10 labors, toggles), tap a name for detail.
- **Stocks** — flat item list with counts, grouped by category.
- **Jobs** — the current queue, and what each dwarf is doing.
- **Log** — announcements and combat prose, reverse chronological, filterable.

**Rules:**
- Bottom sheets only. **No modals, ever.** The map stays visible and the sim keeps running.
- Sheets are dismissible with a downward swipe.
- Inspect results go in a small sheet that doesn't cover the inspected tile — offset the camera
  if it would.

## Announcements

Two channels:
- **Toast** — transient, top center, for notable events. Tappable to jump the camera to the site.
- **Log tab** — everything, permanent.

Alert-level events (siege, tantrum, death, artifact completed) auto-pause and toast until
dismissed. Nothing else pauses.

## Layout

Landscape-first. At 1180×820pt with 12px cells that's roughly 98×68 cells of terminal after the
toolbar and rail — a real fortress view. Portrait letterboxes the grid; it does not get its own
layout.

Minimum touch target 44pt everywhere. Safe-area insets respected — the z-rail must not sit under
the home indicator.
