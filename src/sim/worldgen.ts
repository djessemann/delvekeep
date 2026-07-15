import { World } from './world';
import { RNG } from './rng';
import { W, H, D, SURFACE_Z, idx, Terr, FL, MAT } from '../shared/constants';

export interface GenResult {
  world: World;
  embark: { x: number; y: number; z: number }; // where the wagon lands
  trees: { x: number; y: number; z: number }[];
}

// A single hill. Open grass in front, a rock face to dig into, four stone
// levels below with ore, gems, and one cavern. Everything underground starts hidden.
export function generate(seed: number): GenResult {
  const world = new World();
  const rng = new RNG(seed);

  // value-noise-ish hill: rock line runs across the map; north of it is hill (rock), south is plain.
  const hillEdge = new Int16Array(W);
  let base = Math.floor(H * 0.55);
  for (let x = 0; x < W; x++) {
    base += rng.range(-1, 1);
    base = Math.max(Math.floor(H * 0.42), Math.min(Math.floor(H * 0.66), base));
    hillEdge[x] = base;
  }

  const trees: { x: number; y: number; z: number }[] = [];

  // ---- Surface, z=4 ----
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = idx(x, y, SURFACE_Z);
      if (y < hillEdge[x] - 1) {
        // inside the hill: solid rock wall (revealed only at the exposed face)
        world.terrain[i] = Terr.WALL;
        world.material[i] = surfaceStone(rng);
        world.flags[i] = FL.HIDDEN;
      } else {
        // open grassy plain
        world.terrain[i] = Terr.FLOOR;
        world.material[i] = MAT.SOIL;
        // trees + shrubs scatter, thicker near the treeline
        if (y > hillEdge[x] + 2 && rng.chance(0.05)) {
          trees.push({ x, y, z: SURFACE_Z });
        }
      }
    }
  }
  // reveal the frontmost (southernmost) rock-face wall of each column so there is
  // always exposed stone to dig into. Walls are y <= hillEdge-2; floor is y >= hillEdge-1.
  for (let x = 0; x < W; x++) {
    const face = hillEdge[x] - 2;
    if (face >= 0) world.flags[idx(x, face, SURFACE_Z)] &= ~FL.HIDDEN;
  }

  // ---- Sky, z=5: open air over everything ----
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = idx(x, y, 5);
      world.terrain[i] = Terr.AIR;
      world.material[i] = MAT.SOIL;
    }

  // ---- Underground, z=0..3: solid stone, hidden, with veins + a cavern ----
  for (let z = 0; z <= 3; z++) {
    const stone = z <= 1 ? MAT.GRANITE : z === 2 ? MAT.SLATE : MAT.SANDSTONE;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = idx(x, y, z);
        world.terrain[i] = Terr.WALL;
        world.material[i] = stone;
        world.flags[i] = FL.HIDDEN;
      }
    scatterVeins(world, rng, z);
  }
  carveCavern(world, rng);

  // embark point: on the plain, a few tiles south of the rock face midline
  const ex = Math.floor(W / 2);
  const ey = Math.min(H - 3, hillEdge[ex] + 4);
  const embark = { x: ex, y: ey, z: SURFACE_Z };

  return { world, embark, trees };
}

function surfaceStone(rng: RNG): number {
  return rng.chance(0.5) ? MAT.GRANITE : MAT.SLATE;
}

// Ore + gem veins: small clusters of special material inside the stone.
function scatterVeins(world: World, rng: RNG, z: number): void {
  const veins = rng.range(6, 12);
  for (let v = 0; v < veins; v++) {
    const cx = rng.int(W),
      cy = rng.int(H);
    const kind = rng.next();
    let mat: number = MAT.COPPER;
    if (z <= 1) mat = kind < 0.5 ? MAT.IRON : kind < 0.8 ? MAT.COPPER : MAT.GOLD;
    else mat = kind < 0.7 ? MAT.COPPER : MAT.IRON;
    const size = rng.range(4, 14);
    let x = cx,
      y = cy;
    for (let s = 0; s < size; s++) {
      if (x > 0 && x < W && y > 0 && y < H) world.material[idx(x, y, z)] = mat;
      x += rng.range(-1, 1);
      y += rng.range(-1, 1);
      x = Math.max(0, Math.min(W - 1, x));
      y = Math.max(0, Math.min(H - 1, y));
    }
  }
  // gems: rare single tiles marked via material MARBLE reused as "gem-bearing" — kept simple.
  const gems = rng.range(3, 7);
  for (let g = 0; g < gems; g++) {
    const x = rng.int(W),
      y = rng.int(H);
    world.material[idx(x, y, z)] = MAT.MARBLE;
  }
}

// One open cavern on z=1: a blobby cave of floor, still hidden until discovered.
function carveCavern(world: World, rng: RNG): void {
  const z = 1;
  const cx = rng.range(20, W - 20),
    cy = rng.range(20, H - 20);
  const blobs = rng.range(5, 9);
  for (let b = 0; b < blobs; b++) {
    const bx = cx + rng.range(-12, 12),
      by = cy + rng.range(-12, 12),
      r = rng.range(3, 7);
    for (let y = by - r; y <= by + r; y++)
      for (let x = bx - r; x <= bx + r; x++) {
        if (x <= 1 || y <= 1 || x >= W - 1 || y >= H - 1) continue;
        const dx = x - bx,
          dy = y - by;
        if (dx * dx + dy * dy <= r * r) {
          const i = idx(x, y, z);
          world.terrain[i] = Terr.FLOOR;
          world.material[i] = MAT.SLATE;
        }
      }
  }
}

export { D };
