import { describe, it, expect } from 'vitest';
import { World } from './world';
import { recomputeConnectivity, connected } from './connectivity';
import { findPath } from './path';
import { Terr, idx, SURFACE_Z } from '../shared/constants';

function floor(w: World, x: number, y: number, z = SURFACE_Z): void {
  w.terrain[idx(x, y, z)] = Terr.FLOOR;
}

describe('connectivity + A*', () => {
  it('finds a path across an open room and labels one component', () => {
    const w = new World();
    for (let y = 5; y <= 9; y++) for (let x = 5; x <= 9; x++) floor(w, x, y);
    recomputeConnectivity(w);
    const from = idx(5, 5, SURFACE_Z);
    const to = idx(9, 9, SURFACE_Z);
    expect(connected(w, from, to)).toBe(true);
    const path = findPath(w, from, to);
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThan(0);
    // last step is the destination
    expect(path![path!.length - 1]).toBe(to);
  });

  it('rejects an unreachable target in O(1) via the component guard', () => {
    const w = new World();
    for (let y = 5; y <= 7; y++) for (let x = 5; x <= 7; x++) floor(w, x, y);
    // an isolated floor tile far away, not connected to the room
    floor(w, 40, 40);
    recomputeConnectivity(w);
    const from = idx(5, 5, SURFACE_Z);
    const island = idx(40, 40, SURFACE_Z);
    expect(connected(w, from, island)).toBe(false);
    expect(findPath(w, from, island)).toBeNull();
  });

  it('connects z-levels only through stairs', () => {
    const w = new World();
    floor(w, 5, 5, SURFACE_Z);
    floor(w, 5, 5, SURFACE_Z - 1);
    recomputeConnectivity(w);
    // two separate floors, no stairs -> not connected
    expect(connected(w, idx(5, 5, SURFACE_Z), idx(5, 5, SURFACE_Z - 1))).toBe(false);
    // carve a stairway
    w.terrain[idx(5, 5, SURFACE_Z)] = Terr.UPDOWN;
    w.terrain[idx(5, 5, SURFACE_Z - 1)] = Terr.UPDOWN;
    recomputeConnectivity(w);
    expect(connected(w, idx(5, 5, SURFACE_Z), idx(5, 5, SURFACE_Z - 1))).toBe(true);
  });
});
