import { W, H, D, N, idx, Terr, FL } from '../shared/constants';

// Struct-of-arrays map storage. Never an array of tile objects.
export class World {
  terrain = new Uint8Array(N); // Terr
  material = new Uint8Array(N); // index into MATERIALS
  flags = new Uint8Array(N); // FL.*
  comp = new Uint16Array(N); // connectivity component id, 0 = impassable
  // Item present on tile: index into an item glyph, 0 = none. Kept small for 1.0.
  item = new Uint8Array(N); // ItemGlyph id (see items.ts)
  itemAmt = new Uint8Array(N); // stack count on tile

  inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
  }

  t(x: number, y: number, z: number): Terr {
    return this.terrain[idx(x, y, z)] as Terr;
  }
  mat(x: number, y: number, z: number): number {
    return this.material[idx(x, y, z)];
  }
  flag(x: number, y: number, z: number, f: number): boolean {
    return (this.flags[idx(x, y, z)] & f) !== 0;
  }
  setFlag(x: number, y: number, z: number, f: number, on: boolean): void {
    const i = idx(x, y, z);
    if (on) this.flags[i] |= f;
    else this.flags[i] &= ~f;
  }

  // A tile you can stand on: floor, ramp, stair, updown. Not wall, not open air (unless a floor beneath).
  passable(x: number, y: number, z: number): boolean {
    if (!this.inBounds(x, y, z)) return false;
    const i = idx(x, y, z);
    const tt = this.terrain[i];
    return (
      tt === Terr.FLOOR ||
      tt === Terr.RAMP ||
      tt === Terr.UPSTAIR ||
      tt === Terr.DOWNSTAIR ||
      tt === Terr.UPDOWN
    );
  }

  isWall(x: number, y: number, z: number): boolean {
    return this.inBounds(x, y, z) && this.terrain[idx(x, y, z)] === Terr.WALL;
  }

  // Reveal a tile and its neighbours (called when a wall is dug out).
  reveal(x: number, y: number, z: number): void {
    for (let dz = -1; dz <= 1; dz++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx,
            ny = y + dy,
            nz = z + dz;
          if (this.inBounds(nx, ny, nz)) this.flags[idx(nx, ny, nz)] &= ~FL.HIDDEN;
        }
  }
}

export { W, H, D };
