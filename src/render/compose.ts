import { Game } from '../sim/game';
import {
  W, H, idx, Terr, FL, MATERIALS, MAT, C, G, CF, SURFACE_Z,
} from '../shared/constants';
import { packCell } from '../shared/pack';
import { IKind } from '../sim/types';

// Build a full W*H cell slice for a z-level. Cheap enough to redo per frame.
export function composeSlice(game: Game, z: number, blink: boolean): Uint32Array {
  const out = new Uint32Array(W * H);
  const w = game.world;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = idx(x, y, z);
      out[y * W + x] = tileCell(game, i, x, y, z, blink);
    }
  }
  // trees on this z
  for (const ti of game.treeTiles) {
    const tz = Math.floor(ti / (W * H));
    if (tz !== z) continue;
    const rem = ti - tz * W * H;
    const ty = Math.floor(rem / W);
    const tx = rem - ty * W;
    if (w.flags[ti] & FL.HIDDEN) continue;
    let flags = 0;
    if (w.flags[ti] & FL.CHOP) flags |= CF.DESIGNATED;
    out[ty * W + tx] = packCell(G.TREE, C.GREEN, C.BLACK, flags);
  }
  // items (stored + loose)
  for (const it of game.items) {
    if (it.carriedBy >= 0 || it.z !== z) continue;
    if (w.flags[idx(it.x, it.y, it.z)] & FL.HIDDEN) continue;
    const [g, fg] = itemGlyph(it.kind, it.mat);
    let bg: number = C.BLACK;
    if (game.stockpiles.has(idx(it.x, it.y, it.z))) bg = C.BLUE;
    out[it.y * W + it.x] = packCell(g, fg, bg);
  }
  // buildings (workshops) as letters
  for (const b of game.buildings) {
    if (b.z !== z) continue;
    const done = b.progress >= 1;
    const glyph = ['C', 'M', 'S', 'K', 'W', 'F'][b.kind].charCodeAt(0);
    out[b.y * W + b.x] = packCell(glyph, done ? C.YELLOW : C.DGRAY, C.BLACK, done ? 0 : CF.DESIGNATED);
  }
  return out;
}

function tileCell(game: Game, i: number, _x: number, _y: number, z: number, blink: boolean): number {
  const w = game.world;
  const t = w.terrain[i];
  const flags = w.flags[i];
  if (flags & FL.HIDDEN) return packCell(0x20, C.BLACK, C.BLACK);

  let bg: number = C.BLACK;
  if (flags & FL.STOCKPILE) bg = C.BLUE;
  if (flags & FL.FARM) bg = C.GREEN;

  // designation overlay: blink between terrain and marker
  const designated = flags & (FL.DIG | FL.CHOP);
  let cellFlags = 0;
  if (designated) cellFlags |= CF.DESIGNATED;

  const mat = MATERIALS[w.material[i]] ?? MATERIALS[MAT.GRANITE];

  switch (t) {
    case Terr.WALL: {
      if (designated && blink) return packCell(0xf7, C.YELLOW, bg, cellFlags | CF.BLINK); // ≈ dig marker
      // ore/gem veins show as * / ♦
      if (w.material[i] >= MAT.COPPER) return packCell(G.ORE, mat.glyphColor, C.BLACK, cellFlags);
      if (w.material[i] === MAT.MARBLE) return packCell(G.GEM, C.LCYAN, C.BLACK, cellFlags);
      return packCell(G.WALL, mat.color, C.BLACK, cellFlags);
    }
    case Terr.FLOOR: {
      if (designated && blink) return packCell(0xf7, C.YELLOW, bg, cellFlags | CF.BLINK);
      const isGrass = w.material[i] === MAT.SOIL && z >= SURFACE_Z;
      if (isGrass) return packCell(G.GRASS_TUFT, C.GREEN, bg, cellFlags); // ' grass
      return packCell(G.FLOOR, C.DGRAY, bg, cellFlags); // ·
    }
    case Terr.UPDOWN: return packCell(G.UPDOWN, C.LGRAY, bg, cellFlags);
    case Terr.DOWNSTAIR: return packCell(G.DOWN, C.LGRAY, bg, cellFlags);
    case Terr.UPSTAIR: return packCell(G.UP, C.LGRAY, bg, cellFlags);
    case Terr.RAMP: return packCell(G.RAMP, mat.color, bg, cellFlags);
    case Terr.AIR:
    default:
      return packCell(0x20, C.BLACK, bg);
  }
}

function itemGlyph(kind: IKind, mat: number): [number, number] {
  const m = MATERIALS[mat] ?? MATERIALS[MAT.GRANITE];
  switch (kind) {
    case IKind.BOULDER: return [G.BOULDER, m.glyphColor];
    case IKind.LOG: return [0x2f, C.BROWN]; // /
    case IKind.SEED: return [0x2e, C.LGREEN]; // .
    case IKind.PLANT: return [0x2c, C.MAGENTA]; // ,
    case IKind.DRINK: return [G.BARREL, C.BROWN];
    case IKind.MEAL: return [G.CORPSE, C.LRED];
    case IKind.CRAFT: return [0xf0, C.YELLOW]; // ≡ (CP437 0xF0)
    case IKind.GEM: return [G.GEM, C.LCYAN];
    case IKind.BAR: return [0x3d, C.LGRAY]; // =
    case IKind.BED: return [G.BED, C.BROWN];
    case IKind.DOOR: return [G.DOOR, C.BROWN];
    case IKind.TABLE: return [G.TABLE, C.LGRAY];
    case IKind.CHAIR: return [G.CHAIR, C.LGRAY];
    case IKind.BARREL: return [G.BARREL, C.BROWN];
    case IKind.CORPSE: return [G.CORPSE, C.LRED];
    case IKind.ARTIFACT: return [0x0f, C.YELLOW]; // ☼
  }
  return [G.BOULDER, C.LGRAY];
}
