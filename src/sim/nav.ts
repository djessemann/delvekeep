import { World } from './world';
import { W, H, idx, Terr } from '../shared/constants';

// Movement graph. Same-z 8-connectivity (no corner cutting through walls),
// vertical movement via stairs and ramps only.

const canDown = (t: Terr): boolean => t === Terr.DOWNSTAIR || t === Terr.UPDOWN;
const canUp = (t: Terr): boolean => t === Terr.UPSTAIR || t === Terr.UPDOWN;

export function forEachNeighbor(
  world: World,
  x: number,
  y: number,
  z: number,
  fn: (nx: number, ny: number, nz: number, cost: number) => void,
): void {
  if (!world.passable(x, y, z)) return;
  // same z
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx,
        ny = y + dy;
      if (!world.passable(nx, ny, z)) continue;
      if (dx !== 0 && dy !== 0) {
        // no cutting corners through walls
        if (!world.passable(x + dx, y, z) || !world.passable(x, y + dy, z)) continue;
        fn(nx, ny, z, 1.41);
      } else {
        fn(nx, ny, z, 1);
      }
    }
  const here = world.t(x, y, z);
  // down
  if (canDown(here)) {
    const below = world.inBounds(x, y, z - 1) ? world.t(x, y, z - 1) : Terr.AIR;
    if (canUp(below)) fn(x, y, z - 1, 2);
  }
  if (world.inBounds(x, y, z - 1) && world.t(x, y, z - 1) === Terr.RAMP) fn(x, y, z - 1, 2);
  // up
  if (canUp(here)) {
    const above = world.inBounds(x, y, z + 1) ? world.t(x, y, z + 1) : Terr.AIR;
    if (canDown(above)) fn(x, y, z + 1, 2);
  }
  if (here === Terr.RAMP && world.inBounds(x, y, z + 1) && world.passable(x, y, z + 1))
    fn(x, y, z + 1, 2);
}

export { W, H, idx };
