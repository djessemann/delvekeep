// Delvekeep — shared constants. Imported by both sim and render.
// Everything on the grid is a CP437 glyph in one of these 16 colors. No exceptions.

export const W = 96;
export const H = 96;
export const D = 6; // 0 = deepest, 5 = sky, surface at z=4
export const SURFACE_Z = 4;
export const N = W * H * D; // 55,296

export const TICK_HZ = 15;

export const idx = (x: number, y: number, z: number): number => z * W * H + y * W + x;

// ---- Palette: exactly the 16 CGA/EGA colors. No additions, no alpha. ----
export const PALETTE: readonly string[] = [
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

// Palette as [r,g,b] triplets in 0..255, for tinting the glyph atlas.
export const PALETTE_RGB: readonly [number, number, number][] = PALETTE.map((h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
]);

// Named palette indices for readability.
export const C = {
  BLACK: 0,
  BLUE: 1,
  GREEN: 2,
  CYAN: 3,
  RED: 4,
  MAGENTA: 5,
  BROWN: 6,
  LGRAY: 7,
  DGRAY: 8,
  LBLUE: 9,
  LGREEN: 10,
  LCYAN: 11,
  LRED: 12,
  LMAGENTA: 13,
  YELLOW: 14,
  WHITE: 15,
} as const;

// ---- CP437 -> Unicode, all 256 code points. The atlas renders these. ----
export const CP437: readonly string[] = (() => {
  const low = [
    ' ', '☺', '☻', '♥', '♦', '♣', '♠', '•',
    '◘', '○', '◙', '♂', '♀', '♪', '♫', '☼',
    '►', '◄', '↕', '‼', '¶', '§', '▬', '↨',
    '↑', '↓', '→', '←', '∟', '↔', '▲', '▼',
  ];
  const mid: string[] = [];
  for (let i = 0x20; i <= 0x7e; i++) mid.push(String.fromCharCode(i));
  const high = [
    '⌂', // 0x7f
    'Ç', 'ü', 'é', 'â', 'ä', 'à', 'å', 'ç',
    'ê', 'ë', 'è', 'ï', 'î', 'ì', 'Ä', 'Å',
    'É', 'æ', 'Æ', 'ô', 'ö', 'ò', 'û', 'ù',
    'ÿ', 'Ö', 'Ü', '¢', '£', '¥', '₧', 'ƒ',
    'á', 'í', 'ó', 'ú', 'ñ', 'Ñ', 'ª', 'º',
    '¿', '⌐', '¬', '½', '¼', '¡', '«', '»',
    '░', '▒', '▓', '│', '┤', '╡', '╢', '╖',
    '╕', '╣', '║', '╗', '╝', '╜', '╛', '┐',
    '└', '┴', '┬', '├', '─', '┼', '╞', '╟',
    '╚', '╔', '╩', '╦', '╠', '═', '╬', '╧',
    '╨', '╤', '╥', '╙', '╘', '╒', '╓', '╫',
    '╪', '┘', '┌', '█', '▄', '▌', '▐', '▀',
    'α', 'ß', 'Γ', 'π', 'Σ', 'σ', 'µ', 'τ',
    'Φ', 'Θ', 'Ω', 'δ', '∞', 'φ', 'ε', '∩',
    '≡', '±', '≥', '≤', '⌠', '⌡', '÷', '≈',
    '°', '∙', '·', '√', 'ⁿ', '²', '■', ' ',
  ];
  return [...low, ...mid, ...high];
})();

// ---- Glyph code points we use, by name (values are CP437 indices) ----
export const G = {
  SPACE: 0x20,
  DWARF: 0x01, // ☺
  CAT: 0x63, // c
  DOG: 0x64, // d
  GOBLIN: 0x67, // g
  TROLL: 0x54, // T
  BEAST: 0x44, // D (dragon/megabeast)
  WALL: 0xdb, // █
  WALL_SOFT: 0xb2, // ▓
  FLOOR: 0xfa, // ·
  GRASS: 0x22, // "  (we use ' for grass tufts)
  GRASS_TUFT: 0x27, // '
  UP: 0x3c, // <
  DOWN: 0x3e, // >
  UPDOWN: 0x58, // X
  RAMP: 0x1e, // ▲
  TREE: 0x05, // ♣
  SHRUB: 0x2c, // ,
  ORE: 0x2a, // *
  GEM: 0x04, // ♦
  BOULDER: 0x2a, // *
  DOOR: 0x2b, // +
  CORPSE: 0x25, // %
  BARREL: 0xef, // ∩
  WATER: 0xf7, // ≈ (reserved, not used in 1.0)
  BED: 0xba, // ║ used for bed
  TABLE: 0xd0, // ╨
  CHAIR: 0xd2, // ╥
  DOOR_OPEN: 0x27,
  SHADE1: 0xb0, // ░
  SHADE2: 0xb1, // ▒
  SHADE3: 0xb2, // ▓
  BULLET: 0x07, // •
  DIG_MARK: 0xf7, // used as designation marker overlay
} as const;

// ---- Terrain kinds ----
export const enum Terr {
  AIR = 0,
  WALL = 1,
  FLOOR = 2,
  RAMP = 3,
  UPSTAIR = 4,
  DOWNSTAIR = 5,
  UPDOWN = 6,
}

// ---- Tile flags (world.flags Uint8) ----
export const FL = {
  HIDDEN: 1 << 0,
  DIG: 1 << 1,
  BUILDING: 1 << 2,
  STOCKPILE: 1 << 3,
  CHOP: 1 << 4,
  FARM: 1 << 5,
  CHANNEL: 1 << 6,
  ZONE: 1 << 7,
} as const;

// ---- Cell flags (packed into render cell, bits 16+) ----
export const CF = {
  DIM: 1 << 0,
  DESIGNATED: 1 << 1,
  SELECTED: 1 << 2,
  STOCKPILE: 1 << 3,
  ZONE: 1 << 4,
  BLINK: 1 << 5,
} as const;

// ---- Materials (index into this table) ----
export interface Material {
  name: string;
  color: number; // palette index
  glyphColor: number;
  hard: boolean;
}
export const MATERIALS: readonly Material[] = [
  { name: 'soil', color: C.BROWN, glyphColor: C.BROWN, hard: false }, // 0
  { name: 'granite', color: C.LGRAY, glyphColor: C.LGRAY, hard: true }, // 1
  { name: 'slate', color: C.DGRAY, glyphColor: C.DGRAY, hard: true }, // 2
  { name: 'sandstone', color: C.YELLOW, glyphColor: C.BROWN, hard: true }, // 3
  { name: 'marble', color: C.WHITE, glyphColor: C.LGRAY, hard: true }, // 4
  { name: 'copper ore', color: C.LRED, glyphColor: C.LRED, hard: true }, // 5
  { name: 'iron ore', color: C.LCYAN, glyphColor: C.LCYAN, hard: true }, // 6
  { name: 'gold ore', color: C.YELLOW, glyphColor: C.YELLOW, hard: true }, // 7
] as const;

export const MAT = {
  SOIL: 0,
  GRANITE: 1,
  SLATE: 2,
  SANDSTONE: 3,
  MARBLE: 4,
  COPPER: 5,
  IRON: 6,
  GOLD: 7,
} as const;
