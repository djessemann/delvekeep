import { World } from './world';
import { W, H, idx } from '../shared/constants';
import { forEachNeighbor } from './nav';

// A*. Octile-ish heuristic. ALWAYS call after a connectivity check: if comp[from]
// !== comp[to], the target is unreachable and we must never search.

const unpackXYZ = (i: number): [number, number, number] => {
  const z = Math.floor(i / (W * H));
  const rem = i - z * W * H;
  const y = Math.floor(rem / W);
  return [rem - y * W, y, z];
};

function heuristic(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const dx = Math.abs(ax - bx),
    dy = Math.abs(ay - by),
    dz = Math.abs(az - bz);
  const dmin = Math.min(dx, dy),
    dmax = Math.max(dx, dy);
  return dmax + 0.41 * dmin + 2 * dz;
}

// Min-heap keyed by f-score.
class Heap {
  private items: number[] = []; // tile idx
  private f: number[] = [];
  get size(): number {
    return this.items.length;
  }
  push(i: number, fs: number): void {
    this.items.push(i);
    this.f.push(fs);
    let c = this.items.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (this.f[p] <= this.f[c]) break;
      this.swap(p, c);
      c = p;
    }
  }
  pop(): number {
    const top = this.items[0];
    const last = this.items.length - 1;
    this.swap(0, last);
    this.items.pop();
    this.f.pop();
    let c = 0;
    const n = this.items.length;
    while (true) {
      const l = 2 * c + 1,
        r = 2 * c + 2;
      let s = c;
      if (l < n && this.f[l] < this.f[s]) s = l;
      if (r < n && this.f[r] < this.f[s]) s = r;
      if (s === c) break;
      this.swap(s, c);
      c = s;
    }
    return top;
  }
  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.f[a], this.f[b]] = [this.f[b], this.f[a]];
  }
}

export interface PathOpts {
  // treat these wall tiles as valid destinations (for mining/chopping: stand adjacent).
  adjacentTo?: number; // target tile idx we want to be next to (not on)
}

// Returns a list of packed tile indices from the tile AFTER `from` up to and
// including `to` (or an adjacent tile). null if unreachable.
export function findPath(
  world: World,
  from: number,
  to: number,
  opts: PathOpts = {},
): Int32Array | null {
  if (from === to) return new Int32Array(0);

  const [tx, ty, tz] = unpackXYZ(to);

  // For "adjacent" goals (mine a wall), the goal is any passable tile next to `to`.
  const goalSet = new Set<number>();
  if (opts.adjacentTo !== undefined) {
    forEachNeighbor(world, tx, ty, tz, () => {}); // noop; wall has no neighbors
    // enumerate passable tiles adjacent to the wall tile across its 3x3x3 nbhd
    for (let dz = -1; dz <= 1; dz++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const nx = tx + dx,
            ny = ty + dy,
            nz = tz + dz;
          if (world.passable(nx, ny, nz)) goalSet.add(idx(nx, ny, nz));
        }
    if (goalSet.size === 0) return null;
  } else {
    if (!world.passable(tx, ty, tz)) return null;
    goalSet.add(to);
  }

  // connectivity guard: from must share a component with at least one goal tile.
  const cf = world.comp[from];
  let reachable = false;
  for (const g of goalSet) if (world.comp[g] === cf && cf !== 0) reachable = true;
  if (!reachable) return null;

  const open = new Heap();
  const gScore = new Map<number, number>();
  const came = new Map<number, number>();
  gScore.set(from, 0);
  const [fx, fy, fz] = unpackXYZ(from);
  open.push(from, heuristic(fx, fy, fz, tx, ty, tz));

  let found = -1;
  let guard = 0;
  const maxExpand = W * H * 2; // safety cap; connectivity guard makes this rare
  while (open.size > 0 && guard++ < maxExpand) {
    const cur = open.pop();
    if (goalSet.has(cur)) {
      found = cur;
      break;
    }
    const g = gScore.get(cur)!;
    const [cx, cy, cz] = unpackXYZ(cur);
    forEachNeighbor(world, cx, cy, cz, (nx, ny, nz, cost) => {
      const ni = idx(nx, ny, nz);
      const ng = g + cost;
      const known = gScore.get(ni);
      if (known === undefined || ng < known) {
        gScore.set(ni, ng);
        came.set(ni, cur);
        open.push(ni, ng + heuristic(nx, ny, nz, tx, ty, tz));
      }
    });
  }

  if (found < 0) return null;
  const rev: number[] = [];
  let n: number | undefined = found;
  while (n !== undefined && n !== from) {
    rev.push(n);
    n = came.get(n);
  }
  rev.reverse();
  return Int32Array.from(rev);
}

export { idx };
