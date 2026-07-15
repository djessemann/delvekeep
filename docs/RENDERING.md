# Rendering

The whole map is a text terminal. Build a real one — not text on a canvas.

## Font

**Px437 IBM BIOS 8×8**, from VileR's Ultimate Oldschool PC Font Pack (`int10h.org/oldschool-pc-fonts`).

- It's the actual IBM PC ROM character set: pixel-exact CP437, all 256 glyphs.
- **8×8 (BIOS), not 8×16 (VGA)** — square cells, so the map isn't vertically stretched. Use the
  8×16 VGA variant for the off-grid text panels if you want, but never on the grid.
- Licensed CC BY-SA 4.0. Attribute VileR with a link to int10h.org in the README and the about
  sheet. ShareAlike only bites if you modify and redistribute the font itself, which you won't —
  ship it unmodified in `public/fonts/`.

Self-host it. Don't rely on a CDN; this is an offline app.

## Atlas

At load, once:

1. Render all 256 glyphs into an offscreen canvas as a 16×16 grid, white on transparent, at the
   cell size × `devicePixelRatio`, with `imageSmoothingEnabled = false`.
2. Upload as a single `TEXTURE_2D`. `NEAREST` filtering, no mipmaps, no premultiplied alpha.
3. Rebuild on zoom change and on `webglcontextrestored`.

Tint the white glyph with the foreground color in the fragment shader. Don't bake per-color atlases.

## Renderer

WebGL2, instanced quads. One instance per visible cell.

- One static unit-quad VBO (4 verts).
- One per-instance buffer, `DYNAMIC_DRAW`, updated each frame from the composed cell buffer:
  `{ gridX: u16, gridY: u16, glyph: u8, fg: u8, bg: u8, flags: u8 }` — 8 bytes/instance.
- `gl.drawArraysInstanced(TRIANGLE_STRIP, 0, 4, cellCount)`.
- Vertex shader computes screen position from `gridX/gridY` + camera uniform, and atlas UV from
  `glyph`. Fragment shader: `mix(bgColor, fgColor, texture(atlas, uv).a)`.

At 80×45 that's 3,600 instances. Redraw everything every frame — dirty tracking is not needed
and not worth the bugs.

Palette lives in a `uniform vec3 palette[16]`, indexed by `fg`/`bg`. Nothing outside it.

## Palette — exactly these 16

```ts
export const PALETTE = [
  '#000000', // 0  black
  '#0000AA', // 1  blue
  '#00AA00', // 2  green
  '#00AAAA', // 3  cyan
  '#AA0000', // 4  red
  '#AA00AA', // 5  magenta
  '#AA5500', // 6  brown
  '#AAAAAA', // 7  light gray
  '#555555', // 8  dark gray
  '#5555FF', // 9  light blue
  '#55FF55', // 10 light green
  '#55FFFF', // 11 light cyan
  '#FF5555', // 12 light red
  '#FF55FF', // 13 light magenta
  '#FFFF55', // 14 yellow
  '#FFFFFF', // 15 white
] as const;
```

Standard CGA/EGA. **No additions, no in-between values, no alpha.** Working inside 16 colors is
most of what makes this read as authentic, and it makes every color decision for you.

## Zoom

Integer cell sizes only: `8, 12, 16, 24, 32`. Pinch snaps to the nearest step and rebuilds the
atlas. **Never scale the atlas texture non-integrally** — bitmap glyphs at fractional scale look
like wet newspaper, and that single detail is the difference between "authentic" and "cheap."

## Depth

Render the z-level below the current one underneath it, tinted to ~35% brightness (multiply the
fg color, keep the glyph). This is the only thing that makes a 3D fortress legible in text; DF
does it and it's not optional. The `dim-underlayer` cell flag drives it in the shader.

Unrevealed tiles (`hidden` flag) render as solid black — not as their terrain. Digging reveals
neighbors.

## Starter glyph table

CP437 code points. Extend as needed; keep it in one table in `shared/constants.ts`.

| Thing | Glyph | CP437 | Color |
|---|---|---|---|
| Dwarf | `☺` | 0x01 | 15 white, or by profession |
| Undug stone | `█` | 0xDB | by material |
| Floor | `·` | 0xFA | 8 dark gray |
| Open air | ` ` | 0x20 | — |
| Up stair | `<` | 0x3C | 7 |
| Down stair | `>` | 0x3E | 7 |
| Up/down stair | `X` | 0x58 | 7 |
| Ramp | `▲` | 0x1E | by material |
| Tree | `♣` | 0x05 | 2 green |
| Shrub | `,` | 0x2C | 2 green |
| Ore vein | `*` | 0x2A | by metal |
| Gem | `♦` | 0x04 | by gem |
| Boulder | `*` | 0x2A | by stone |
| Door | `+` | 0x2B | by material |
| Cat | `c` | 0x63 | 6 brown |
| Dog | `d` | 0x64 | 6 brown |
| Goblin | `g` | 0x67 | 2 green |
| Corpse / food | `%` | 0x25 | contextual |
| Barrel | `∩` | 0xEF | 6 brown |
| Water | `≈` | 0xF7 | 1 blue |

(`≈` is reserved, not used in 1.0 — see `EXTENDING.md`.)

Stockpiles and zones are a **background color tint**, not a glyph. Designations blink between
their glyph and the designation marker at 2 Hz.

## Off-grid UI

The toolbar, z-rail, and bottom sheets are plain DOM over the canvas. They may use the 8×16 VGA
font and the same 16-color palette, but they are not part of the terminal and don't go through
the renderer. Keep them chunky — 44pt minimum touch targets.
