import { chromium } from 'playwright-core';

const EXE = '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell';
const URL = process.env.URL || 'http://localhost:4173/delvekeep/';

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2 });

const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);

// start the game
await page.click('#start');
await page.waitForTimeout(400);

// set speed 3x
await page.click('[data-speed="3"]');

// drive real gameplay through the game API: mine the exposed rock face, dig a
// stairway down, lay a stockpile, place a still and a farm near the wagon.
await page.evaluate(() => {
  const g = window.delvekeep.game;
  const W = 96, H = 96, SURF = 4;
  const idx = (x, y, z) => z * W * H + y * W + x;
  // mine every exposed surface wall
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = idx(x, y, SURF);
      if (g.world.terrain[i] === 1 && !(g.world.flags[i] & 1)) g.designate('mine', x, y, x, y, SURF);
    }
  const d = g.dwarves[0];
  // stairway down the same column across z
  for (let z = 0; z <= SURF; z++) g.designate('stairs', d.x, d.y + 5, d.x, d.y + 5, z);
  for (let dx = -1; dx <= 1; dx++) for (let dy = 2; dy <= 4; dy++) g.designate('stockpile', d.x + dx, d.y + dy, d.x + dx, d.y + dy, SURF);
  g.designate('b_still', d.x + 3, d.y + 2, d.x + 3, d.y + 2, SURF);
  g.designate('b_carpenter', d.x + 4, d.y + 2, d.x + 4, d.y + 2, SURF);
  g.designate('farm', d.x - 3, d.y + 2, d.x - 1, d.y + 4, SURF);
});

// let the sim run
await page.waitForTimeout(9000);

const state = await page.evaluate(() => {
  const g = window.delvekeep.game;
  return {
    tick: g.tick, day: g.day, season: g.season,
    dwarves: g.dwarves.length,
    alive: g.dwarves.filter((d) => !d.dead).length,
    items: g.items.length,
    wealth: Math.floor(g.computeWealth()),
    logCount: g.log.length,
    lastLogs: g.log.slice(-6).map((l) => l.text),
    boulders: g.items.filter((it) => it.kind === 0).length,
    storedItems: g.items.filter((it) => it.stored).length,
    buildingsDone: g.buildings.filter((b) => b.progress >= 1).length,
    floors: (() => { let n = 0; for (let i = 0; i < g.world.terrain.length; i++) if (g.world.terrain[i] === 2) n++; return n; })(),
  };
});
console.log('STATE', JSON.stringify(state, null, 2));

// open fortress sheet
await page.click('.tool:has-text("Fortress")').catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: 'scripts/shot-sheet.png' });
// close sheet
await page.click('#sheet-close').catch(() => {});
await page.waitForTimeout(200);

// gather diagnostics from the running game
const diag = await page.evaluate(() => {
  // @ts-ignore
  return { note: 'ran' };
});

await page.screenshot({ path: 'scripts/shot-game.png' });

console.log('DIAG', JSON.stringify(diag));
console.log('ERRORS', errors.length);
for (const e of errors.slice(0, 20)) console.log(e);

await browser.close();
process.exit(errors.length ? 1 : 0);
