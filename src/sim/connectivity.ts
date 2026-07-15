import { World } from './world';
import { N, W, H, D, idx } from '../shared/constants';
import { forEachNeighbor } from './nav';

// Label every passable tile with a connectivity component id via flood fill.
// A* consults these ids to reject unreachable targets in O(1) — the single most
// important guard for framerate. Recomputed whenever the map's passability changes.
export function recomputeConnectivity(world: World): void {
  world.comp.fill(0);
  let next = 1;
  const stack: number[] = [];
  for (let z = 0; z < D; z++)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = idx(x, y, z);
        if (world.comp[i] !== 0 || !world.passable(x, y, z)) continue;
        const id = next++;
        stack.length = 0;
        stack.push(i);
        world.comp[i] = id;
        while (stack.length) {
          const cur = stack.pop()!;
          const cz = Math.floor(cur / (W * H));
          const rem = cur - cz * W * H;
          const cy = Math.floor(rem / W);
          const cx = rem - cy * W;
          forEachNeighbor(world, cx, cy, cz, (nx, ny, nz) => {
            const ni = idx(nx, ny, nz);
            if (world.comp[ni] === 0 && world.passable(nx, ny, nz)) {
              world.comp[ni] = id;
              stack.push(ni);
            }
          });
        }
      }
}

export function connected(world: World, a: number, b: number): boolean {
  const ca = world.comp[a];
  return ca !== 0 && ca === world.comp[b];
}

export { N };
