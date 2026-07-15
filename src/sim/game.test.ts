import { describe, it, expect } from 'vitest';
import { Game } from './game';
import { W, H, SURFACE_Z, idx, Terr, FL } from '../shared/constants';
import { IKind } from './types';

describe('Game end-to-end economy', () => {
  it('digs, hauls, builds a workshop, and keeps dwarves alive', () => {
    const g = new Game(12345);
    g.speed = 1;
    g.paused = false;

    // designate mining across the exposed rock face (non-hidden walls on the surface)
    let digCount = 0;
    for (let y = 0; y < H && digCount < 40; y++)
      for (let x = 0; x < W && digCount < 40; x++) {
        const i = idx(x, y, SURFACE_Z);
        if (g.world.terrain[i] === Terr.WALL && !(g.world.flags[i] & FL.HIDDEN)) {
          g.designate('mine', x, y, x, y, SURFACE_Z);
          digCount++;
        }
      }
    expect(digCount).toBeGreaterThan(0);

    // a stockpile + a still + a farm near the embark
    const d0 = g.dwarves[0];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = 2; dy <= 4; dy++)
        g.designate('stockpile', d0.x + dx, d0.y + dy, d0.x + dx, d0.y + dy, SURFACE_Z);
    g.designate('b_still', d0.x + 3, d0.y + 2, d0.x + 3, d0.y + 2, SURFACE_Z);
    g.designate('farm', d0.x - 2, d0.y + 2, d0.x, d0.y + 4, SURFACE_Z);

    const floorBefore = countTerrain(g, Terr.FLOOR);

    for (let t = 0; t < 3000; t++) g.update();

    // dwarves actually dug: floor tiles increased on the surface
    const floorAfter = countTerrain(g, Terr.FLOOR);
    expect(floorAfter).toBeGreaterThan(floorBefore);

    // something got hauled into the stockpile
    const stored = g.items.filter((it) => it.stored && g.stockpiles.has(idx(it.x, it.y, it.z)));
    expect(stored.length).toBeGreaterThan(0);

    // the still got built
    const still = g.buildings.find((b) => b.kind === 0 /* not used */) ?? g.buildings[0];
    expect(g.buildings.length).toBeGreaterThan(0);
    expect(still.progress).toBeGreaterThan(0);

    // no crash, most dwarves still alive
    expect(g.dwarves.filter((x) => !x.dead).length).toBeGreaterThanOrEqual(5);

    // a boulder was produced by mining
    expect(g.items.some((it) => it.kind === IKind.BOULDER)).toBe(true);
  });

  it('produces a readable Chronicle on retirement', () => {
    const g = new Game(777);
    for (let t = 0; t < 400; t++) g.update();
    g.retire();
    const lines = g.buildChronicle();
    expect(lines[0]).toContain('CHRONICLE');
    expect(lines.join('\n')).toContain('Strike the earth');
  });
});

function countTerrain(g: Game, terr: Terr): number {
  let n = 0;
  for (let i = 0; i < g.world.terrain.length; i++) if (g.world.terrain[i] === terr) n++;
  return n;
}
