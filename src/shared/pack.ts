// Cell packing. Both render and (nominal) sim import this.
//   bits  0-7   glyph index (CP437, 0-255)
//   bits  8-11  foreground palette index (0-15)
//   bits 12-15  background palette index (0-15)
//   bits 16-31  flags (CF.*)

export const packCell = (glyph: number, fg: number, bg: number, flags = 0): number =>
  ((glyph & 0xff) | ((fg & 0xf) << 8) | ((bg & 0xf) << 12) | ((flags & 0xffff) << 16)) >>> 0;

export const cellGlyph = (c: number): number => c & 0xff;
export const cellFg = (c: number): number => (c >>> 8) & 0xf;
export const cellBg = (c: number): number => (c >>> 12) & 0xf;
export const cellFlags = (c: number): number => (c >>> 16) & 0xffff;
