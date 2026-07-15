import { World } from './world';
import { generate } from './worldgen';
import { RNG } from './rng';
import { recomputeConnectivity } from './connectivity';
import { findPath } from './path';
import { dwarfName, goblinName, catName, artifactName } from './names';
import {
  Dwarf, Item, Building, Job, Animal, Invader,
  IKind, BKind, JKind, SK, LB, ND, QUALITY, SKILL_LEVELS,
} from './types';
import {
  W, H, D, SURFACE_Z, idx, Terr, FL, MAT, MATERIALS,
} from '../shared/constants';
import { SAVE_VERSION } from './save';

export interface GameSave {
  version: number;
  seed: number;
  rng: number;
  tick: number; day: number; season: number; year: number;
  terrain: Uint8Array; material: Uint8Array; flags: Uint8Array;
  dwarves: Dwarf[]; animals: Animal[]; invaders: Invader[]; items: Item[]; buildings: Building[];
  stockpiles: number[]; farmTiles: number[]; treeTiles: number[]; stairDesignations: number[];
  farmGrowth: [number, number][];
  pendingBuilds: { site: number; kind: 'workshop' | 'furniture'; b: number; furn?: IKind; needLog: boolean }[];
  artifactSites: { x: number; y: number; z: number }[];
  log: LogEntry[];
  artifacts: { name: string; desc: string; by: string; year: number }[];
  deaths: { name: string; cause: string; year: number; season: number }[];
  wealth: number; population: number; speed: 0 | 1 | 2 | 3;
  ids: { item: number; build: number; ent: number };
  pacing: { lastMigrant: number; lastCaravan: number; lastAmbush: number; moodCooldown: number; megabeast: boolean };
  ended: boolean; endingKind: 'fallen' | 'retired' | null;
}

export interface Toast {
  text: string;
  color: number;
  tick: number;
  jump?: { x: number; y: number; z: number };
  alert: boolean;
}
export interface LogEntry {
  text: string;
  color: number;
  season: number;
  day: number;
  year: number;
  cat: 'work' | 'social' | 'combat' | 'event' | 'system';
}

const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const TICKS_PER_DAY = 100;

export type ToolKind =
  | 'mine' | 'channel' | 'stairs' | 'chop' | 'remove'
  | 'stockpile' | 'farm'
  | 'b_carpenter' | 'b_mason' | 'b_still' | 'b_kitchen' | 'b_craftsdwarf'
  | 'f_bed' | 'f_door' | 'f_table' | 'f_chair'
  | 'inspect';

export class Game {
  world: World;
  rng: RNG;
  seed: number;
  tick = 0;
  day = 1;
  season = 0;
  year = 1;

  dwarves: Dwarf[] = [];
  animals: Animal[] = [];
  invaders: Invader[] = [];
  items: Item[] = [];
  buildings: Building[] = [];
  stockpiles: Set<number> = new Set(); // tile idx that are stockpile
  farmTiles: Set<number> = new Set();
  private itemById = new Map<number, Item>();
  private nextItemId = 1;
  private nextBuildId = 1;
  private nextEntId = 1;

  log: LogEntry[] = [];
  toasts: Toast[] = [];
  wealth = 0;
  artifacts: { name: string; desc: string; by: string; year: number }[] = [];
  deaths: { name: string; cause: string; year: number; season: number }[] = [];
  chronicleReady = false;
  ended = false;
  endingKind: 'fallen' | 'retired' | null = null;

  paused = false;
  speed: 0 | 1 | 2 | 3 = 1;
  dirty = true; // map/connectivity needs recompute
  private connDirty = true;
  population = 0;

  // migration / events pacing
  private lastMigrant = 0;
  private lastCaravan = -1;
  private lastAmbush = 0;
  private moodCooldown = 0;
  private megabeastCome = false;

  constructor(seed?: number) {
    this.seed = seed ?? Math.floor(performance.now() * 1000) % 2147483647 ^ 0x9e3779b9;
    this.rng = new RNG(this.seed);
    const g = generate(this.seed);
    this.world = g.world;
    // place trees as items on surface (rendered as ♣)
    for (const t of g.trees) {
      // mark tree via a boulder-less item of kind LOG-source; we track trees with a set
      this.treeTiles.add(idx(t.x, t.y, t.z));
    }
    // scatter shrubs are cosmetic; skip as items
    this.spawnEmbark(g.embark);
    recomputeConnectivity(this.world);
    this.connDirty = false;
    this.announce('The wagon arrives at the hill. Seven dwarves and a dream of stone.', 14, 'event');
    this.announce('Drag DIG across the rock face to begin. STAIRS carve a way down.', 7, 'system');
  }

  treeTiles: Set<number> = new Set();

  // ---------------------------------------------------------------- embark
  private spawnEmbark(e: { x: number; y: number; z: number }): void {
    const professions = ['Miner', 'Miner', 'Woodworker', 'Mason', 'Farmer', 'Brewer', 'Expedition Leader'];
    for (let i = 0; i < 7; i++) {
      const d = this.makeDwarf(e.x + (i % 4) - 1, e.y + Math.floor(i / 4), e.z, professions[i]);
      // seed starting skills by profession
      if (i < 2) d.skills[SK.MINE] = 2;
      if (i === 2) { d.skills[SK.CARP] = 2; }
      if (i === 3) { d.skills[SK.MASON] = 2; }
      if (i === 4) { d.skills[SK.FARM] = 2; }
      if (i === 5) { d.skills[SK.BREW] = 2; d.skills[SK.COOK] = 1; }
      if (i === 6) { d.skills[SK.CRAFT] = 1; d.skills[SK.FIGHT] = 1; }
      this.setDefaultLabors(d, i);
      this.dwarves.push(d);
    }
    this.population = 7;
    // starting supplies: some drink, food, seeds, and a couple of logs/boulders near the wagon
    for (let k = 0; k < 6; k++) this.spawnItem(IKind.DRINK, MAT.SOIL, e.x - 1 + (k % 3), e.y + 1, e.z, 3);
    for (let k = 0; k < 5; k++) this.spawnItem(IKind.PLANT, MAT.SOIL, e.x - 1 + (k % 3), e.y + 2, e.z, 0);
    for (let k = 0; k < 4; k++) this.spawnItem(IKind.SEED, MAT.SOIL, e.x + 2, e.y + 1 + k, e.z, 0);
    for (let k = 0; k < 3; k++) this.spawnItem(IKind.LOG, MAT.SOIL, e.x + 3, e.y + k, e.z, 0);
    // a cat rode along
    this.spawnAnimal('cat', e.x, e.y - 1, e.z);
  }

  private makeDwarf(x: number, y: number, z: number, profession: string): Dwarf {
    const traitPool = ['brave', 'quick', 'gluttonous', 'cheerful', 'gloomy', 'hardy', 'lazy', 'proud', 'kind', 'stubborn'];
    const traits: string[] = [];
    while (traits.length < 3) {
      const t = this.rng.pick(traitPool);
      if (!traits.includes(t)) traits.push(t);
    }
    const needs = new Float32Array([0.9, 0.9, 0.9, 0.8]);
    return {
      id: this.nextEntId++,
      name: dwarfName(this.rng),
      x, y, z,
      skills: new Uint8Array(8),
      xp: new Float32Array(8),
      labors: new Array(10).fill(false),
      traits,
      needs,
      happiness: 65,
      thoughts: [],
      job: null,
      path: null,
      pathStep: 0,
      carrying: -1,
      wounds: [],
      hp: 40,
      maxHp: 40,
      bleed: 0,
      mood: null,
      restingUntil: 0,
      tantrum: 0,
      dead: false,
      isMilitary: false,
      adoptedBy: -1,
      profession,
    };
  }

  private setDefaultLabors(d: Dwarf, i: number): void {
    d.labors[LB.HAUL] = true;
    d.labors[LB.BUILD] = true;
    if (i < 2) d.labors[LB.MINE] = true;
    if (i === 2) { d.labors[LB.CHOP] = true; }
    if (i === 5) { d.labors[LB.BREW] = true; d.labors[LB.COOK] = true; }
    if (i === 4) { d.labors[LB.FARM] = true; }
    if (i === 6) { d.labors[LB.CRAFT] = true; d.labors[LB.HEAL] = true; }
    if (i === 3) { d.labors[LB.CRAFT] = true; }
  }

  // ---------------------------------------------------------------- items
  private spawnItem(kind: IKind, mat: number, x: number, y: number, z: number, quality: number, name?: string, desc?: string): Item {
    const it: Item = {
      id: this.nextItemId++, kind, mat, quality, x, y, z, carriedBy: -1, reserved: false, stored: false, name, desc,
    };
    this.items.push(it);
    this.itemById.set(it.id, it);
    return it;
  }
  private removeItem(id: number): void {
    const it = this.itemById.get(id);
    if (!it) return;
    this.itemById.delete(id);
    const i = this.items.indexOf(it);
    if (i >= 0) this.items.splice(i, 1);
  }

  private spawnAnimal(kind: 'cat' | 'dog', x: number, y: number, z: number): void {
    this.animals.push({ id: this.nextEntId++, kind, name: catName(this.rng), x, y, z, path: null, pathStep: 0, wander: 0, adopts: -1 });
  }

  // ---------------------------------------------------------------- log
  announce(text: string, color: number, cat: LogEntry['cat'], jump?: { x: number; y: number; z: number }, alert = false): void {
    this.log.push({ text, color, season: this.season, day: this.day, year: this.year, cat });
    if (this.log.length > 400) this.log.shift();
    if (alert || cat === 'combat' || cat === 'event') {
      this.toasts.push({ text, color, tick: this.tick, jump, alert });
      if (alert) this.paused = true;
    }
  }

  // ---------------------------------------------------------------- tools / commands
  designate(tool: ToolKind, x0: number, y0: number, x1: number, y1: number, z: number): void {
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    const ya = Math.min(y0, y1), yb = Math.max(y0, y1);
    for (let y = ya; y <= yb; y++)
      for (let x = xa; x <= xb; x++) {
        if (!this.world.inBounds(x, y, z)) continue;
        this.applyTool(tool, x, y, z);
      }
    this.connDirty = true;
    this.dirty = true;
  }

  private applyTool(tool: ToolKind, x: number, y: number, z: number): void {
    const i = idx(x, y, z);
    const w = this.world;
    switch (tool) {
      case 'mine':
        if (w.terrain[i] === Terr.WALL && !(w.flags[i] & FL.HIDDEN)) w.flags[i] |= FL.DIG;
        break;
      case 'stairs':
        // carve a stairway on any wall or floor tile
        if (w.terrain[i] === Terr.WALL) { if (!(w.flags[i] & FL.HIDDEN)) w.flags[i] |= FL.DIG | FL.CHANNEL /*reuse as stair marker*/; }
        else if (w.terrain[i] === Terr.FLOOR) { w.flags[i] |= FL.DIG | FL.CHANNEL; }
        this.stairDesignations.add(i);
        break;
      case 'channel':
        if (w.terrain[i] === Terr.FLOOR) { w.flags[i] |= FL.DIG; this.channelDesignations.add(i); }
        break;
      case 'chop':
        if (this.treeTiles.has(i)) w.flags[i] |= FL.CHOP;
        break;
      case 'remove':
        w.flags[i] &= ~(FL.DIG | FL.CHOP | FL.CHANNEL);
        this.stairDesignations.delete(i);
        this.channelDesignations.delete(i);
        if (this.stockpiles.has(i)) { this.stockpiles.delete(i); w.flags[i] &= ~FL.STOCKPILE; }
        if (this.farmTiles.has(i)) { this.farmTiles.delete(i); w.flags[i] &= ~FL.FARM; }
        break;
      case 'stockpile':
        if (w.terrain[i] === Terr.FLOOR && !(w.flags[i] & FL.HIDDEN)) { this.stockpiles.add(i); w.flags[i] |= FL.STOCKPILE; }
        break;
      case 'farm':
        if (w.terrain[i] === Terr.FLOOR && w.material[i] === MAT.SOIL && z <= SURFACE_Z) { this.farmTiles.add(i); w.flags[i] |= FL.FARM; }
        break;
      case 'b_carpenter': this.placeBuilding(BKind.CARPENTER, x, y, z); break;
      case 'b_mason': this.placeBuilding(BKind.MASON, x, y, z); break;
      case 'b_still': this.placeBuilding(BKind.STILL, x, y, z); break;
      case 'b_kitchen': this.placeBuilding(BKind.KITCHEN, x, y, z); break;
      case 'b_craftsdwarf': this.placeBuilding(BKind.CRAFTSDWARF, x, y, z); break;
      case 'f_bed': this.placeFurniture(IKind.BED, x, y, z); break;
      case 'f_door': this.placeFurniture(IKind.DOOR, x, y, z); break;
      case 'f_table': this.placeFurniture(IKind.TABLE, x, y, z); break;
      case 'f_chair': this.placeFurniture(IKind.CHAIR, x, y, z); break;
      case 'inspect': break;
    }
  }

  stairDesignations: Set<number> = new Set();
  channelDesignations: Set<number> = new Set();
  private pendingBuilds: { site: number; kind: 'workshop' | 'furniture'; b: number; furn?: IKind; needLog: boolean }[] = [];
  private buildById = new Map<number, Building>();

  private placeBuilding(kind: BKind, x: number, y: number, z: number): void {
    const i = idx(x, y, z);
    if (this.world.terrain[i] !== Terr.FLOOR || (this.world.flags[i] & (FL.HIDDEN | FL.BUILDING))) return;
    const b: Building = { id: this.nextBuildId++, kind, x, y, z, progress: 0, worker: -1 };
    this.buildings.push(b);
    this.buildById.set(b.id, b);
    this.world.flags[i] |= FL.BUILDING;
    // a workshop needs one log or boulder to construct
    this.pendingBuilds.push({ site: i, kind: 'workshop', b: b.id, needLog: kind === BKind.CARPENTER || kind === BKind.STILL || kind === BKind.KITCHEN });
  }
  private placeFurniture(furn: IKind, x: number, y: number, z: number): void {
    const i = idx(x, y, z);
    if (this.world.terrain[i] !== Terr.FLOOR || (this.world.flags[i] & (FL.HIDDEN | FL.BUILDING))) return;
    this.world.flags[i] |= FL.BUILDING;
    this.pendingBuilds.push({ site: i, kind: 'furniture', b: -1, furn, needLog: furn === IKind.BED || furn === IKind.DOOR || furn === IKind.TABLE || furn === IKind.CHAIR });
  }

  setLabor(dwarfId: number, labor: number, on: boolean): void {
    const d = this.dwarves.find((x) => x.id === dwarfId);
    if (d) d.labors[labor] = on;
  }
  toggleMilitary(dwarfId: number): void {
    const d = this.dwarves.find((x) => x.id === dwarfId);
    if (d) { d.isMilitary = !d.isMilitary; d.labors[LB.FIGHT] = d.isMilitary; }
  }

  // ================================================================ TICK
  update(): void {
    if (this.paused || this.ended) return;
    const steps = this.speed;
    for (let s = 0; s < steps; s++) this.step();
  }

  private step(): void {
    this.tick++;
    if (this.connDirty) { recomputeConnectivity(this.world); this.connDirty = false; }
    this.calendar();
    this.needsDecay();
    this.events();
    this.assignJobs();
    this.movement();
    this.work();
    this.combat();
    this.moodAndHappiness();
    this.decayToasts();
  }

  private calendar(): void {
    if (this.tick % TICKS_PER_DAY !== 0) return;
    this.day++;
    if (this.day > 28) {
      this.day = 1;
      this.season++;
      if (this.season > 3) { this.season = 0; this.year++; }
      this.announce(`— ${SEASONS[this.season]}, Year ${this.year} —`, 11, 'event');
      // seasonal caravan in autumn
      if (this.season === 2 && this.lastCaravan !== this.year) this.caravan();
      this.autosaveHook?.();
    }
  }

  autosaveHook: (() => void) | null = null;

  // ---------------------------------------------------------------- needs
  private needsDecay(): void {
    for (const d of this.dwarves) {
      if (d.dead) continue;
      d.needs[ND.FOOD] = Math.max(0, d.needs[ND.FOOD] - 0.00055);
      d.needs[ND.DRINK] = Math.max(0, d.needs[ND.DRINK] - 0.00075);
      d.needs[ND.SLEEP] = Math.max(0, d.needs[ND.SLEEP] - 0.0005);
      d.needs[ND.SOCIAL] = Math.max(0, d.needs[ND.SOCIAL] - 0.0002);
      // starvation / dehydration
      if (d.needs[ND.FOOD] <= 0 && this.rng.chance(0.002)) this.hurt(d, 'starvation', 3, 'starves to death');
      if (d.needs[ND.DRINK] <= 0 && this.rng.chance(0.003)) this.hurt(d, 'dehydration', 3, 'dies of thirst');
      if (d.bleed > 0) { d.hp -= d.bleed; if (d.hp <= 0) this.kill(d, 'bled out'); }
    }
  }

  // ---------------------------------------------------------------- events
  private events(): void {
    // migrants: after year 1, a wave each season while below cap
    if (this.season >= 1 && this.tick - this.lastMigrant > 2500 && this.population < 20 && this.year >= 1) {
      if (this.rng.chance(0.02)) this.migrants();
    }
    // ambush/siege on the wealth curve
    if (this.computeWealth() > 1500 && this.tick - this.lastAmbush > 2600) {
      if (this.rng.chance(0.02)) this.ambush();
    }
    // strange mood ~1 per season
    if (this.moodCooldown > 0) this.moodCooldown--;
    if (this.moodCooldown === 0 && this.tick > 500 && this.rng.chance(0.0006)) this.tryStrangeMood();
    // megabeast at the top of the curve
    if (!this.megabeastCome && this.computeWealth() > 9000) { this.megabeast(); this.megabeastCome = true; }
    // cats adopt
    if (this.tick % 600 === 0) this.maybeAdopt();
  }

  private migrants(): void {
    this.lastMigrant = this.tick;
    const n = Math.min(20 - this.population, this.rng.range(2, 5));
    if (n <= 0) return;
    const e = this.findOpenSurfaceNearWagon();
    const profs = ['Miner', 'Mason', 'Farmer', 'Craftsdwarf', 'Brewer', 'Cook', 'Fighter', 'Peasant'];
    for (let i = 0; i < n; i++) {
      const d = this.makeDwarf(e.x + (i % 3), e.y + Math.floor(i / 3), SURFACE_Z, this.rng.pick(profs));
      const s = this.rng.int(8); d.skills[s] = this.rng.range(1, 3);
      d.labors[LB.HAUL] = true; d.labors[LB.BUILD] = true;
      // enable a matching labor
      const laborForSkill = [LB.MINE, LB.CHOP, LB.FARM, LB.FARM, LB.BREW, LB.COOK, LB.CRAFT, LB.FIGHT][s % 8];
      d.labors[laborForSkill] = true;
      this.dwarves.push(d);
    }
    this.population += n;
    this.announce(`${n} migrant${n > 1 ? 's have' : ' has'} arrived, drawn by tales of the keep.`, 10, 'event', { x: e.x, y: e.y, z: SURFACE_Z });
    if (this.rng.chance(0.5)) this.spawnAnimal('cat', e.x, e.y, SURFACE_Z);
  }

  private caravan(): void {
    this.lastCaravan = this.year;
    const traded = this.rng.range(30, 120) + Math.floor(this.computeWealth() / 40);
    this.announce(`A caravan winds up the hill. You trade crafts for ${traded} coins of goods.`, 14, 'event');
    // convert some crafts into food+drink (abstracted trade)
    let sold = 0;
    for (const it of [...this.items]) {
      if (it.kind === IKind.CRAFT && !it.reserved && it.carriedBy < 0) { this.removeItem(it.id); sold++; if (sold >= 6) break; }
    }
    const e = this.findOpenSurfaceNearWagon();
    for (let k = 0; k < sold + 2; k++) this.spawnItem(this.rng.chance(0.5) ? IKind.DRINK : IKind.PLANT, MAT.SOIL, e.x + (k % 3), e.y + Math.floor(k / 3), SURFACE_Z, 2);
  }

  private ambush(): void {
    this.lastAmbush = this.tick;
    const wealth = this.computeWealth();
    const count = Math.min(10, 2 + Math.floor(wealth / 2500));
    const e = this.edgeSpawn();
    for (let i = 0; i < count; i++) {
      const troll = i === 0 && count >= 6;
      this.invaders.push({
        id: this.nextEntId++,
        name: goblinName(this.rng),
        kind: troll ? 'troll' : 'goblin',
        x: Math.max(0, Math.min(W - 1, e.x + this.rng.range(-2, 2))),
        y: Math.max(0, Math.min(H - 1, e.y + this.rng.range(-2, 2))),
        z: SURFACE_Z,
        hp: troll ? 60 : 22, maxHp: troll ? 60 : 22,
        path: null, pathStep: 0, target: -1,
        glyph: troll ? 0x54 : 0x67, color: troll ? 2 : 10,
      });
    }
    this.announce(`Ambush! ${count} goblins boil out of the treeline.`, 12, 'combat', { x: e.x, y: e.y, z: SURFACE_Z }, true);
  }

  private megabeast(): void {
    const e = this.edgeSpawn();
    this.invaders.push({
      id: this.nextEntId++, name: 'Ustuth Bonegnaw the World-Ender', kind: 'beast',
      x: e.x, y: e.y, z: SURFACE_Z, hp: 200, maxHp: 200, path: null, pathStep: 0, target: -1,
      glyph: 0x44, color: 12,
    });
    this.announce('The ground trembles. A megabeast has come to the hill. This is the end, or the making, of the keep.', 12, 'combat', { x: e.x, y: e.y, z: SURFACE_Z }, true);
  }

  private edgeSpawn(): { x: number; y: number } {
    const side = this.rng.int(3);
    if (side === 0) return { x: this.rng.int(W), y: H - 1 };
    if (side === 1) return { x: 0, y: this.rng.range(H / 2, H - 1) };
    return { x: W - 1, y: this.rng.range(H / 2, H - 1) };
  }

  private maybeAdopt(): void {
    for (const a of this.animals) {
      if (a.kind !== 'cat' || a.adopts >= 0) continue;
      if (this.rng.chance(0.15)) {
        const alive = this.dwarves.filter((d) => !d.dead);
        if (!alive.length) continue;
        const d = this.rng.pick(alive);
        a.adopts = d.id;
        this.announce(`${a.name} the cat has adopted ${d.name}. It is non-negotiable.`, 14, 'social');
        this.addThought(d, 'was adopted by a cat', 6, 900);
      }
    }
  }

  // ---------------------------------------------------------------- strange moods
  private tryStrangeMood(): void {
    const eligible = this.dwarves.filter((d) => !d.dead && !d.mood && d.tantrum === 0);
    if (!eligible.length) return;
    // weight toward high skill
    eligible.sort((a, b) => this.topSkill(b) - this.topSkill(a));
    const d = eligible[this.rng.int(Math.min(3, eligible.length))];
    const shop = this.buildings.find((b) => b.progress >= 1);
    if (!shop) return; // needs a workshop to seize
    const kinds = ['stones', 'logs', 'bars', 'gems'];
    const need = [this.rng.pick(kinds), this.rng.pick(kinds)];
    d.mood = { workshopId: shop.id, needs: need, progress: 0, gathered: 0, berserkAt: this.tick + 1600, claimedItems: [] };
    d.job = null;
    this.moodCooldown = 1800;
    this.announce(`${d.name} has been taken by a fey mood! They seize a workshop and demand ${need.join(' and ')}.`, 13, 'event', { x: shop.x, y: shop.y, z: shop.z }, true);
  }

  private topSkill(d: Dwarf): number {
    let m = 0; for (const s of d.skills) m = Math.max(m, s); return m;
  }

  // ---------------------------------------------------------------- job assignment
  private assignJobs(): void {
    for (const d of this.dwarves) {
      if (d.dead || d.tantrum > 0 || d.restingUntil > this.tick) continue;
      if (d.mood) { this.moodJob(d); continue; }
      if (d.job) continue;
      // 1. urgent needs
      if (d.needs[ND.DRINK] < 0.28 && this.tryDrink(d)) continue;
      if (d.needs[ND.FOOD] < 0.25 && this.tryEat(d)) continue;
      if (d.needs[ND.SLEEP] < 0.2) { this.startSleep(d); continue; }
      // 2. fight
      if (d.isMilitary && this.invaders.length && this.tryFight(d)) continue;
      // 3. heal
      if (d.labors[LB.HEAL] && this.tryHeal(d)) continue;
      // 4. designations
      if (d.labors[LB.MINE] && this.tryDig(d)) continue;
      if (d.labors[LB.CHOP] && this.tryChop(d)) continue;
      // 5. farm
      if (d.labors[LB.FARM] && this.tryFarm(d)) continue;
      // 6. build
      if (d.labors[LB.BUILD] && this.tryBuild(d)) continue;
      // 7. produce at workshops
      if (this.tryProduce(d)) continue;
      // 8. haul
      if (d.labors[LB.HAUL] && this.tryHaul(d)) continue;
      // idle: soft social / mild need top-ups
      if (d.needs[ND.DRINK] < 0.6 && this.tryDrink(d)) continue;
      if (d.needs[ND.FOOD] < 0.55 && this.tryEat(d)) continue;
      if (d.needs[ND.SLEEP] < 0.5) { this.startSleep(d); continue; }
    }
  }

  private tileOf(d: Dwarf): number { return idx(d.x, d.y, d.z); }

  private pathTo(d: Dwarf, targetTile: number, adjacent = false): Int32Array | null {
    return findPath(this.world, this.tileOf(d), targetTile, adjacent ? { adjacentTo: targetTile } : {});
  }

  private startJob(d: Dwarf, job: Job, targetTile: number, adjacent: boolean): boolean {
    const path = this.pathTo(d, targetTile, adjacent);
    if (path === null) return false;
    d.job = job;
    d.path = path;
    d.pathStep = 0;
    return true;
  }

  private tryDig(d: Dwarf): boolean {
    // find nearest designated dig tile that is reachable (adjacent)
    let best = -1, bestDist = Infinity;
    for (let z = 0; z < D; z++)
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = idx(x, y, z);
          if (!(this.world.flags[i] & FL.DIG)) continue;
          if (this.world.terrain[i] !== Terr.WALL && this.world.terrain[i] !== Terr.FLOOR) continue;
          if (this.reservedTiles.has(i)) continue;
          const dist = Math.abs(x - d.x) + Math.abs(y - d.y) + Math.abs(z - d.z) * 4;
          if (dist < bestDist) { bestDist = dist; best = i; }
        }
    if (best < 0) return false;
    const [x, y, z] = this.unpack(best);
    const isStair = this.stairDesignations.has(best);
    const job: Job = { kind: isStair ? JKind.STAIRS : JKind.DIG, tx: x, ty: y, tz: z, progress: 0, labor: LB.MINE, skill: SK.MINE };
    if (this.startJob(d, job, best, this.world.terrain[best] === Terr.WALL)) { this.reservedTiles.add(best); return true; }
    return false;
  }

  reservedTiles: Set<number> = new Set();

  private tryChop(d: Dwarf): boolean {
    let best = -1, bestDist = Infinity;
    for (const i of this.treeTiles) {
      if (!(this.world.flags[i] & FL.CHOP)) continue;
      if (this.reservedTiles.has(i)) continue;
      const [x, y, z] = this.unpack(i);
      const dist = Math.abs(x - d.x) + Math.abs(y - d.y) + Math.abs(z - d.z) * 4;
      if (dist < bestDist) { bestDist = dist; best = i; }
    }
    if (best < 0) return false;
    const [x, y, z] = this.unpack(best);
    const job: Job = { kind: JKind.CHOP, tx: x, ty: y, tz: z, progress: 0, labor: LB.CHOP, skill: SK.CARP };
    if (this.startJob(d, job, best, true)) { this.reservedTiles.add(best); return true; }
    return false;
  }

  private tryFarm(d: Dwarf): boolean {
    // plant on empty farm tile; harvest grown plant
    for (const i of this.farmTiles) {
      if (this.reservedTiles.has(i)) continue;
      const growth = this.farmGrowth.get(i) ?? -1;
      const [x, y, z] = this.unpack(i);
      if (growth < 0) {
        // needs planting; requires a seed item
        const seed = this.findItem((it) => it.kind === IKind.SEED);
        if (!seed) continue;
        const job: Job = { kind: JKind.PLANT, tx: x, ty: y, tz: z, item: seed.id, progress: 0, labor: LB.FARM, skill: SK.FARM };
        if (this.startJob(d, job, i, false)) { this.reservedTiles.add(i); seed.reserved = true; return true; }
      } else if (growth >= 1) {
        const job: Job = { kind: JKind.HARVEST, tx: x, ty: y, tz: z, progress: 0, labor: LB.FARM, skill: SK.FARM };
        if (this.startJob(d, job, i, false)) { this.reservedTiles.add(i); return true; }
      }
    }
    return false;
  }

  farmGrowth: Map<number, number> = new Map();

  private tryBuild(d: Dwarf): boolean {
    for (const pb of this.pendingBuilds) {
      if (this.buildReserved.has(pb.site)) continue;
      // need a log/boulder input?
      let input: Item | null = null;
      if (pb.needLog) {
        input = this.findItem((it) => (it.kind === IKind.LOG || it.kind === IKind.BOULDER));
        if (!input) continue;
      }
      const job: Job = {
        kind: pb.kind === 'workshop' ? JKind.BUILD_WORKSHOP : JKind.BUILD_FURNITURE,
        tx: this.unpack(pb.site)[0], ty: this.unpack(pb.site)[1], tz: this.unpack(pb.site)[2],
        item: input?.id, building: pb.b, buildKind: pb.furn, progress: 0, labor: LB.BUILD, skill: pb.furn === IKind.BED || pb.kind === 'workshop' ? SK.CARP : SK.MASON,
      };
      // path to input first (if any) else to the site
      const startTile = input ? idx(input.x, input.y, input.z) : pb.site;
      if (this.startJob(d, job, startTile, input ? true : false)) {
        this.buildReserved.add(pb.site);
        if (input) input.reserved = true;
        return true;
      }
    }
    return false;
  }
  buildReserved: Set<number> = new Set();

  private tryProduce(d: Dwarf): boolean {
    for (const b of this.buildings) {
      if (b.progress < 1 || b.worker >= 0) continue;
      const spec = this.produceSpec(b.kind);
      if (!spec) continue;
      if (!d.labors[spec.labor]) continue;
      const input = spec.input === null ? null : this.findItem((it) => spec.input!.includes(it.kind));
      if (spec.input !== null && !input) continue;
      // don't overproduce: cap loose+stored outputs
      if (this.countKind(spec.output) > spec.cap) continue;
      const job: Job = {
        kind: JKind.PRODUCE, tx: b.x, ty: b.y, tz: b.z, item: input?.id, building: b.id, produce: spec.output,
        progress: 0, labor: spec.labor, skill: spec.skill,
      };
      const startTile = input ? idx(input.x, input.y, input.z) : idx(b.x, b.y, b.z);
      if (this.startJob(d, job, startTile, input ? true : false)) {
        b.worker = d.id;
        if (input) input.reserved = true;
        return true;
      }
    }
    return false;
  }

  private produceSpec(kind: BKind): { input: IKind[] | null; output: IKind; labor: number; skill: number; cap: number } | null {
    switch (kind) {
      case BKind.STILL: return { input: [IKind.PLANT], output: IKind.DRINK, labor: LB.BREW, skill: SK.BREW, cap: 30 };
      case BKind.KITCHEN: return { input: [IKind.PLANT, IKind.DRINK], output: IKind.MEAL, labor: LB.COOK, skill: SK.COOK, cap: 20 };
      case BKind.CRAFTSDWARF: return { input: [IKind.BOULDER], output: IKind.CRAFT, labor: LB.CRAFT, skill: SK.CRAFT, cap: 24 };
      default: return null; // carpenter/mason produce only on build orders
    }
  }

  private tryHaul(d: Dwarf): boolean {
    if (!this.stockpiles.size) return false;
    // find a loose, unstored, unreserved item, and a free stockpile tile
    const it = this.findItem((x) => !x.stored && x.carriedBy < 0 && !this.onStockpile(x));
    if (!it) return false;
    const dest = this.freeStockpileTile();
    if (dest < 0) return false;
    const job: Job = { kind: JKind.HAUL, tx: this.unpack(dest)[0], ty: this.unpack(dest)[1], tz: this.unpack(dest)[2], item: it.id, destStock: dest, progress: 0, labor: LB.HAUL, skill: -1 };
    if (this.startJob(d, job, idx(it.x, it.y, it.z), true)) { it.reserved = true; this.reservedStock.add(dest); return true; }
    return false;
  }
  reservedStock: Set<number> = new Set();

  private tryDrink(d: Dwarf): boolean {
    const it = this.findItem((x) => x.kind === IKind.DRINK && x.carriedBy < 0);
    if (!it) return false;
    const job: Job = { kind: JKind.DRINK, tx: it.x, ty: it.y, tz: it.z, item: it.id, progress: 0, labor: -1, skill: -1 };
    if (this.startJob(d, job, idx(it.x, it.y, it.z), true)) { it.reserved = true; return true; }
    return false;
  }
  private tryEat(d: Dwarf): boolean {
    const it = this.findItem((x) => (x.kind === IKind.MEAL || x.kind === IKind.PLANT) && x.carriedBy < 0);
    if (!it) return false;
    const job: Job = { kind: JKind.EAT, tx: it.x, ty: it.y, tz: it.z, item: it.id, progress: 0, labor: -1, skill: -1 };
    if (this.startJob(d, job, idx(it.x, it.y, it.z), true)) { it.reserved = true; return true; }
    return false;
  }
  private startSleep(d: Dwarf): void {
    // find a free bed, else sleep on the floor where standing
    const bed = this.items.find((x) => x.kind === IKind.BED && x.stored === false && x.carriedBy < 0 && this.world.flag(x.x, x.y, x.z, FL.BUILDING));
    if (bed) {
      const job: Job = { kind: JKind.SLEEP, tx: bed.x, ty: bed.y, tz: bed.z, item: bed.id, progress: 0, labor: -1, skill: -1 };
      if (this.startJob(d, job, idx(bed.x, bed.y, bed.z), false)) return;
    }
    // floor sleep
    d.job = { kind: JKind.SLEEP, tx: d.x, ty: d.y, tz: d.z, progress: 0, labor: -1, skill: -1 };
    d.restingUntil = this.tick + 300;
    this.addThought(d, 'slept on the floor', -2, 600);
  }

  private tryFight(d: Dwarf): boolean {
    let best: Invader | null = null, bestDist = Infinity;
    for (const inv of this.invaders) {
      const dist = Math.abs(inv.x - d.x) + Math.abs(inv.y - d.y) + Math.abs(inv.z - d.z) * 4;
      if (dist < bestDist) { bestDist = dist; best = inv; }
    }
    if (!best) return false;
    const job: Job = { kind: JKind.FIGHT, tx: best.x, ty: best.y, tz: best.z, targetDwarf: best.id, progress: 0, labor: LB.FIGHT, skill: SK.FIGHT };
    return this.startJob(d, job, idx(best.x, best.y, best.z), true);
  }

  private tryHeal(d: Dwarf): boolean {
    const patient = this.dwarves.find((p) => !p.dead && p.id !== d.id && p.wounds.some((w) => !w.treated));
    if (!patient) return false;
    const job: Job = { kind: JKind.HEAL, tx: patient.x, ty: patient.y, tz: patient.z, targetDwarf: patient.id, progress: 0, labor: LB.HEAL, skill: -1 };
    return this.startJob(d, job, idx(patient.x, patient.y, patient.z), true);
  }

  private moodJob(d: Dwarf): void {
    if (d.job) return;
    const mood = d.mood!;
    if (this.tick > mood.berserkAt && mood.gathered < mood.needs.length) {
      // berserk
      d.mood = null;
      d.tantrum = 900;
      this.announce(`${d.name}'s mood curdles. They go berserk, unable to make what they saw in the dream.`, 12, 'event', { x: d.x, y: d.y, z: d.z }, true);
      return;
    }
    if (mood.gathered < mood.needs.length) {
      // gather any handy raw material (boulder/log/gem/bar/plant)
      const it = this.findItem((x) => [IKind.BOULDER, IKind.LOG, IKind.GEM, IKind.BAR].includes(x.kind) && x.carriedBy < 0);
      if (it) {
        const job: Job = { kind: JKind.MOOD_GATHER, tx: it.x, ty: it.y, tz: it.z, item: it.id, building: mood.workshopId, progress: 0, labor: -1, skill: -1 };
        if (this.startJob(d, job, idx(it.x, it.y, it.z), true)) { it.reserved = true; mood.claimedItems.push(it.id); }
      }
    } else {
      // work at the shop until artifact done
      const b = this.buildById.get(mood.workshopId)!;
      const job: Job = { kind: JKind.PRODUCE, tx: b.x, ty: b.y, tz: b.z, building: b.id, produce: IKind.ARTIFACT, progress: 0, labor: -1, skill: -1 };
      this.startJob(d, job, idx(b.x, b.y, b.z), false);
    }
  }

  // ---------------------------------------------------------------- movement
  private movement(): void {
    for (const d of this.dwarves) {
      if (d.dead) continue;
      if (d.tantrum > 0) { this.tantrumStep(d); continue; }
      if (d.restingUntil > this.tick) { this.restStep(d); continue; }
      if (!d.job) continue;
      const speed = d.traits.includes('quick') ? 2 : 1;
      for (let s = 0; s < speed; s++) this.advance(d);
    }
    for (const a of this.animals) this.animalStep(a);
    for (const inv of this.invaders) this.invaderStep(inv);
  }

  private advance(d: Dwarf): void {
    if (!d.job) return;
    if (d.path && d.pathStep < d.path.length) {
      // move one tile per few ticks for readable pace
      if (this.tick % 2 !== 0 && !d.traits.includes('quick')) return;
      const next = d.path[d.pathStep++];
      const [nx, ny, nz] = this.unpack(next);
      // validate still passable (map may have changed)
      if (!this.world.passable(nx, ny, nz)) { d.path = this.pathTo(d, idx(d.job.tx, d.job.ty, d.job.tz), this.needsAdjacent(d.job)); d.pathStep = 0; return; }
      d.x = nx; d.y = ny; d.z = nz;
      // carried item follows
      if (d.carrying >= 0) { const it = this.itemById.get(d.carrying); if (it) { it.x = nx; it.y = ny; it.z = nz; } }
      return;
    }
    // arrived at (or adjacent to) target; the work system handles progress
  }

  private needsAdjacent(job: Job): boolean {
    return job.kind === JKind.DIG || job.kind === JKind.STAIRS || job.kind === JKind.CHOP || job.kind === JKind.FIGHT || job.kind === JKind.HEAL;
  }

  private restStep(d: Dwarf): void {
    if (d.restingUntil <= this.tick) {
      d.needs[ND.SLEEP] = 1;
      if (d.job?.kind === JKind.SLEEP && d.job.item !== undefined) this.addThought(d, 'slept in a good bed', 3, 900);
      d.job = null;
    }
  }

  private tantrumStep(d: Dwarf): void {
    d.tantrum--;
    if (this.tick % 40 === 0) {
      // break a nearby item
      const it = this.items.find((x) => x.z === d.z && Math.abs(x.x - d.x) <= 2 && Math.abs(x.y - d.y) <= 2 && x.carriedBy < 0);
      if (it) {
        this.announce(`${d.name} is throwing a tantrum and destroys a ${this.itemLabel(it)}!`, 12, 'social', { x: d.x, y: d.y, z: d.z });
        this.removeItem(it.id);
        for (const o of this.dwarves) if (!o.dead && o.z === d.z && Math.abs(o.x - d.x) < 6 && Math.abs(o.y - d.y) < 6) this.addThought(o, 'saw a friend rage', -3, 500);
      }
    }
    if (d.tantrum === 0) { d.happiness = Math.max(30, d.happiness); this.announce(`${d.name} has calmed down.`, 7, 'social'); }
  }

  // ---------------------------------------------------------------- work resolution
  private work(): void {
    for (const d of this.dwarves) {
      if (d.dead || !d.job || d.tantrum > 0 || d.restingUntil > this.tick) continue;
      const job = d.job;
      const atStep = !d.path || d.pathStep >= d.path.length;
      if (!atStep) continue;
      // Are we where we need to be?
      this.resolveJob(d, job);
    }
  }

  private adjacentToTile(d: Dwarf, tx: number, ty: number, tz: number): boolean {
    return Math.abs(d.x - tx) <= 1 && Math.abs(d.y - ty) <= 1 && d.z === tz;
  }

  private resolveJob(d: Dwarf, job: Job): void {
    switch (job.kind) {
      case JKind.DIG: case JKind.STAIRS: this.doDig(d, job); break;
      case JKind.CHOP: this.doChop(d, job); break;
      case JKind.PLANT: this.doPlant(d, job); break;
      case JKind.HARVEST: this.doHarvest(d, job); break;
      case JKind.HAUL: this.doHaul(d, job); break;
      case JKind.BUILD_WORKSHOP: case JKind.BUILD_FURNITURE: this.doBuild(d, job); break;
      case JKind.PRODUCE: this.doProduce(d, job); break;
      case JKind.MOOD_GATHER: this.doMoodGather(d, job); break;
      case JKind.EAT: this.doConsume(d, job, true); break;
      case JKind.DRINK: this.doConsume(d, job, false); break;
      case JKind.SLEEP: this.doSleep(d, job); break;
      case JKind.FIGHT: this.doFight(d, job); break;
      case JKind.HEAL: this.doHeal(d, job); break;
    }
  }

  private jobSpeed(d: Dwarf, skill: number): number {
    const lvl = skill >= 0 ? d.skills[skill] : 1;
    return 0.02 + lvl * 0.012 + (d.traits.includes('hardy') ? 0.006 : 0) - (d.traits.includes('lazy') ? 0.006 : 0);
  }

  private doDig(d: Dwarf, job: Job): void {
    const i = idx(job.tx, job.ty, job.tz);
    if (!this.adjacentToTile(d, job.tx, job.ty, job.tz) && !(job.tx === d.x && job.ty === d.y && job.tz === d.z)) { d.job = null; this.reservedTiles.delete(i); return; }
    job.progress += this.jobSpeed(d, SK.MINE);
    if (job.progress < 1) return;
    const w = this.world;
    const mat = w.material[i];
    const wasStair = this.stairDesignations.has(i) || job.kind === JKind.STAIRS;
    if (wasStair) {
      w.terrain[i] = Terr.UPDOWN;
      this.stairDesignations.delete(i);
    } else {
      w.terrain[i] = Terr.FLOOR;
    }
    w.flags[i] &= ~(FL.DIG | FL.CHANNEL | FL.HIDDEN);
    w.reveal(job.tx, job.ty, job.tz);
    // produce a boulder sometimes (or ore/gem)
    if (mat >= MAT.COPPER) this.spawnItem(IKind.BOULDER, mat, job.tx, job.ty, job.tz, 0);
    else if (mat === MAT.MARBLE) { this.spawnItem(IKind.GEM, mat, job.tx, job.ty, job.tz, 0); this.announce(`${d.name} strikes a pocket of gems!`, 14, 'work', { x: job.tx, y: job.ty, z: job.tz }); }
    else if (this.rng.chance(0.5)) this.spawnItem(IKind.BOULDER, mat, job.tx, job.ty, job.tz, 0);
    this.gainXp(d, SK.MINE);
    this.reservedTiles.delete(i);
    this.connDirty = true;
    d.job = null;
  }

  private doChop(d: Dwarf, job: Job): void {
    const i = idx(job.tx, job.ty, job.tz);
    if (!this.adjacentToTile(d, job.tx, job.ty, job.tz)) { d.job = null; this.reservedTiles.delete(i); return; }
    job.progress += this.jobSpeed(d, SK.CARP);
    if (job.progress < 1) return;
    this.treeTiles.delete(i);
    this.world.flags[i] &= ~FL.CHOP;
    this.spawnItem(IKind.LOG, MAT.SOIL, job.tx, job.ty, job.tz, 0);
    this.gainXp(d, SK.CARP);
    this.reservedTiles.delete(i);
    d.job = null;
  }

  private doPlant(d: Dwarf, job: Job): void {
    const i = idx(job.tx, job.ty, job.tz);
    if (!this.adjacentToTile(d, job.tx, job.ty, job.tz) && this.tileOf(d) !== i) { d.job = null; this.reservedTiles.delete(i); return; }
    job.progress += this.jobSpeed(d, SK.FARM);
    if (job.progress < 1) return;
    if (job.item !== undefined) this.removeItem(job.item);
    this.farmGrowth.set(i, 0);
    this.gainXp(d, SK.FARM);
    this.reservedTiles.delete(i);
    d.job = null;
  }

  private doHarvest(d: Dwarf, job: Job): void {
    const i = idx(job.tx, job.ty, job.tz);
    if (!this.adjacentToTile(d, job.tx, job.ty, job.tz) && this.tileOf(d) !== i) { d.job = null; this.reservedTiles.delete(i); return; }
    job.progress += this.jobSpeed(d, SK.FARM);
    if (job.progress < 1) return;
    this.farmGrowth.set(i, -1);
    this.spawnItem(IKind.PLANT, MAT.SOIL, job.tx, job.ty, job.tz, 0);
    if (this.rng.chance(0.6)) this.spawnItem(IKind.SEED, MAT.SOIL, job.tx, job.ty, job.tz, 0);
    this.gainXp(d, SK.FARM);
    this.reservedTiles.delete(i);
    d.job = null;
  }

  private pickUp(d: Dwarf, itemId: number): boolean {
    const it = this.itemById.get(itemId);
    if (!it) return false;
    if (!this.adjacentToTile(d, it.x, it.y, it.z) && this.tileOf(d) !== idx(it.x, it.y, it.z)) return false;
    it.carriedBy = d.id; it.stored = false;
    d.carrying = it.id;
    return true;
  }

  private doHaul(d: Dwarf, job: Job): void {
    if (d.carrying < 0) {
      if (job.item === undefined || !this.pickUp(d, job.item)) { this.cancelJob(d, job); return; }
      // now path to stockpile
      d.path = this.pathTo(d, job.destStock!, false); d.pathStep = 0;
      if (!d.path) { this.dropCarry(d); this.cancelJob(d, job); }
      return;
    }
    // at destination
    const dest = job.destStock!;
    if (this.tileOf(d) !== dest && !this.adjacentToTile(d, this.unpack(dest)[0], this.unpack(dest)[1], this.unpack(dest)[2])) { this.cancelJob(d, job); this.dropCarry(d); return; }
    const it = this.itemById.get(d.carrying);
    if (it) { const [x, y, z] = this.unpack(dest); it.x = x; it.y = y; it.z = z; it.carriedBy = -1; it.stored = true; it.reserved = false; }
    d.carrying = -1;
    this.reservedStock.delete(dest);
    d.job = null;
  }

  private doBuild(d: Dwarf, job: Job): void {
    const site = idx(job.tx, job.ty, job.tz);
    if (job.item !== undefined && d.carrying < 0) {
      if (!this.pickUp(d, job.item)) { this.cancelBuild(d, job, site); return; }
      d.path = this.pathTo(d, site, false); d.pathStep = 0;
      if (!d.path) { this.dropCarry(d); this.cancelBuild(d, job, site); }
      return;
    }
    if (this.tileOf(d) !== site && !this.adjacentToTile(d, job.tx, job.ty, job.tz)) { this.cancelBuild(d, job, site); this.dropCarry(d); return; }
    job.progress += this.jobSpeed(d, job.skill);
    if (job.progress < 1) return;
    // consume input
    if (d.carrying >= 0) this.removeItem(d.carrying), (d.carrying = -1);
    const pb = this.pendingBuilds.find((p) => p.site === site);
    if (pb) this.pendingBuilds.splice(this.pendingBuilds.indexOf(pb), 1);
    this.buildReserved.delete(site);
    if (job.kind === JKind.BUILD_WORKSHOP) {
      const b = this.buildById.get(job.building!);
      if (b) { b.progress = 1; b.worker = -1; this.announce(`${d.name} completes the ${this.bkindName(b.kind)}.`, 10, 'work', { x: b.x, y: b.y, z: b.z }); }
    } else {
      // furniture item placed on tile
      const q = this.qualityRoll(d, job.skill);
      const furn = job.buildKind as IKind;
      const it = this.spawnItem(furn, MAT.GRANITE, job.tx, job.ty, job.tz, q);
      it.stored = true;
      this.gainXp(d, job.skill);
      if (q >= 3) { this.addThought(d, 'made a fine piece', 4, 900); this.announce(`${d.name} builds a ${QUALITY[q]}${this.itemLabel(it)}.`, 14, 'work', { x: job.tx, y: job.ty, z: job.tz }); }
    }
    d.job = null;
  }

  private doProduce(d: Dwarf, job: Job): void {
    const b = this.buildById.get(job.building!);
    if (!b) { this.cancelJob(d, job); return; }
    if (job.item !== undefined && d.carrying < 0 && job.produce !== IKind.ARTIFACT) {
      if (!this.pickUp(d, job.item)) { if (b) b.worker = -1; this.cancelJob(d, job); return; }
      d.path = this.pathTo(d, idx(b.x, b.y, b.z), false); d.pathStep = 0;
      if (!d.path) { this.dropCarry(d); b.worker = -1; this.cancelJob(d, job); }
      return;
    }
    if (this.tileOf(d) !== idx(b.x, b.y, b.z) && !this.adjacentToTile(d, b.x, b.y, b.z)) { b.worker = -1; this.dropCarry(d); this.cancelJob(d, job); return; }
    const skill = job.produce === IKind.ARTIFACT ? this.topSkillIndex(d) : job.skill;
    job.progress += this.jobSpeed(d, skill) * (job.produce === IKind.ARTIFACT ? 0.5 : 1);
    if (job.progress < 1) return;
    // consume input
    if (d.carrying >= 0) { this.removeItem(d.carrying); d.carrying = -1; }
    if (job.produce === IKind.ARTIFACT) { this.finishArtifact(d, b); return; }
    const q = this.qualityRoll(d, skill);
    const out = this.spawnItem(job.produce!, MAT.SOIL, b.x, b.y, b.z, q);
    this.gainXp(d, skill);
    b.worker = -1;
    if (q >= 4) this.announce(`${d.name} finishes ${QUALITY[q]}${this.itemLabel(out)}.`, 14, 'work', { x: b.x, y: b.y, z: b.z });
    d.job = null;
  }

  private doMoodGather(d: Dwarf, job: Job): void {
    const b = this.buildById.get(job.building!);
    if (d.carrying < 0) {
      if (job.item === undefined || !this.pickUp(d, job.item)) { d.job = null; return; }
      if (b) { d.path = this.pathTo(d, idx(b.x, b.y, b.z), false); d.pathStep = 0; }
      return;
    }
    if (b && this.tileOf(d) !== idx(b.x, b.y, b.z) && !this.adjacentToTile(d, b.x, b.y, b.z)) return;
    // deposit
    if (d.carrying >= 0) { this.removeItem(d.carrying); d.carrying = -1; }
    if (d.mood) d.mood.gathered++;
    d.job = null;
  }

  private finishArtifact(d: Dwarf, b: Building): void {
    const kinds = ['throne', 'statue', 'amulet', 'crown', 'coffer', 'figurine', 'scepter', 'goblet'];
    const kind = this.rng.pick(kinds);
    const name = artifactName(this.rng, kind);
    const desc = this.artifactDesc(d, kind);
    const it = this.spawnItem(IKind.ARTIFACT, MAT.GOLD, b.x, b.y, b.z, 5, name, desc);
    it.stored = true;
    this.artifacts.push({ name, desc, by: d.name, year: this.year });
    // permanent fine-room radius: mark nearby tiles as admired (cosmetic thought source)
    this.artifactSites.push({ x: b.x, y: b.y, z: b.z });
    d.mood = null;
    d.skills[this.topSkillIndex(d)] = 5;
    this.addThought(d, 'created a masterwork', 8, 4000);
    this.announce(`${d.name} has created ${name}! A masterwork ${kind}. ${desc}`, 13, 'event', { x: b.x, y: b.y, z: b.z }, true);
    d.job = null;
  }

  artifactSites: { x: number; y: number; z: number }[] = [];

  private artifactDesc(d: Dwarf, kind: string): string {
    const mats = ['gold', 'iron', 'granite', 'marble'];
    const scenes = ['dwarves toiling in the deep', 'a great siege repelled', 'the founding of the keep', 'a cat and a dwarf', 'the hill under a full moon'];
    return `This is a masterful ${this.rng.pick(mats)} ${kind}, made by ${d.name}. On it is an image of ${this.rng.pick(scenes)}.`;
  }

  private doConsume(d: Dwarf, job: Job, food: boolean): void {
    if (d.carrying < 0) {
      if (job.item === undefined || !this.pickUp(d, job.item)) { d.job = null; return; }
    }
    const it = this.itemById.get(d.carrying);
    if (!it) { d.job = null; d.carrying = -1; return; }
    if (food) {
      d.needs[ND.FOOD] = 1;
      if (it.kind === IKind.MEAL) this.addThought(d, 'ate a fine meal', it.quality >= 3 ? 4 : 2, 800);
    } else {
      d.needs[ND.DRINK] = 1;
      this.addThought(d, 'had a drink', 2, 700);
    }
    this.removeItem(it.id);
    d.carrying = -1;
    d.job = null;
  }

  private doSleep(d: Dwarf, job: Job): void {
    if (this.tileOf(d) !== idx(job.tx, job.ty, job.tz) && !this.adjacentToTile(d, job.tx, job.ty, job.tz)) { d.job = null; return; }
    d.restingUntil = this.tick + 350;
  }

  private doFight(d: Dwarf, job: Job): void {
    const inv = this.invaders.find((x) => x.id === job.targetDwarf);
    if (!inv) { d.job = null; return; }
    if (!this.adjacentToTile(d, inv.x, inv.y, inv.z)) { d.path = this.pathTo(d, idx(inv.x, inv.y, inv.z), true); d.pathStep = 0; if (!d.path) d.job = null; return; }
    if (this.tick % 8 !== 0) return;
    this.attack(d, inv);
    d.job = null; // re-acquire next tick
  }

  private doHeal(d: Dwarf, job: Job): void {
    const p = this.dwarves.find((x) => x.id === job.targetDwarf);
    if (!p || p.dead) { d.job = null; return; }
    if (!this.adjacentToTile(d, p.x, p.y, p.z)) { d.job = null; return; }
    job.progress += 0.05;
    if (job.progress < 1) return;
    for (const w of p.wounds) { w.treated = true; w.bleeding = false; }
    p.bleed = 0;
    this.announce(`${d.name} treats ${p.name}'s wounds.`, 10, 'combat');
    d.job = null;
  }

  private cancelJob(d: Dwarf, job: Job): void {
    if (job.item !== undefined) { const it = this.itemById.get(job.item); if (it) it.reserved = false; }
    if (job.destStock !== undefined) this.reservedStock.delete(job.destStock);
    d.job = null;
  }
  private cancelBuild(d: Dwarf, job: Job, site: number): void {
    this.buildReserved.delete(site);
    if (job.item !== undefined) { const it = this.itemById.get(job.item); if (it) it.reserved = false; }
    d.job = null;
  }
  private dropCarry(d: Dwarf): void {
    if (d.carrying < 0) return;
    const it = this.itemById.get(d.carrying);
    if (it) { it.carriedBy = -1; it.x = d.x; it.y = d.y; it.z = d.z; it.reserved = false; }
    d.carrying = -1;
  }

  // ---------------------------------------------------------------- combat
  private combat(): void {
    // grow crops
    if (this.tick % 20 === 0) {
      for (const [i, g] of this.farmGrowth) if (g >= 0 && g < 1) this.farmGrowth.set(i, Math.min(1, g + 0.05));
    }
    // invaders attack adjacent dwarves; dwarves defend
    for (const inv of this.invaders) {
      for (const d of this.dwarves) {
        if (d.dead) continue;
        if (this.adjacentToTile2(inv, d) && this.tick % 10 === 0) this.attackDwarf(inv, d);
      }
    }
    // remove dead invaders handled in step cleanup
    this.invaders = this.invaders.filter((i) => i.hp > 0);
    if (this.invaders.length === 0 && this.hadInvaders) {
      this.hadInvaders = false;
      this.announce('The last of the attackers falls. The hill is quiet again.', 10, 'combat');
    }
    if (this.invaders.length) this.hadInvaders = true;
    // check end conditions
    if (this.dwarves.every((d) => d.dead) && !this.ended) this.endGame('fallen');
  }
  hadInvaders = false;

  private adjacentToTile2(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
    return Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 && a.z === b.z;
  }

  private attack(d: Dwarf, inv: Invader): void {
    const skill = d.skills[SK.FIGHT];
    const dmg = this.rng.range(3, 8) + skill * 2 + (d.traits.includes('brave') ? 2 : 0);
    inv.hp -= dmg;
    const parts = ['head', 'torso', 'arm', 'leg'];
    const part = this.rng.pick(parts);
    const verbs = ['hacks', 'slashes', 'bashes', 'cleaves', 'strikes'];
    this.announce(`${d.name} ${this.rng.pick(verbs)} ${inv.name} in the ${part}${dmg > 8 ? ', and blood sprays!' : '.'}`, 10, 'combat', { x: inv.x, y: inv.y, z: inv.z });
    this.gainXp(d, SK.FIGHT);
    if (inv.hp <= 0) {
      this.announce(`${inv.name} has been slain by ${d.name}! A tale for the halls.`, 14, 'combat', { x: inv.x, y: inv.y, z: inv.z });
      this.spawnItem(IKind.CORPSE, MAT.SOIL, inv.x, inv.y, inv.z, 0);
      this.addThought(d, 'triumphed in battle', 5, 1500);
    }
  }

  private attackDwarf(inv: Invader, d: Dwarf): void {
    const parts = ['head', 'torso', 'left arm', 'right leg'];
    const part = this.rng.pick(parts);
    const dmg = inv.kind === 'beast' ? this.rng.range(10, 22) : inv.kind === 'troll' ? this.rng.range(6, 14) : this.rng.range(3, 9);
    const dodge = this.rng.chance(0.25 + d.skills[SK.FIGHT] * 0.06 + (d.traits.includes('quick') ? 0.15 : 0));
    if (dodge) { this.announce(`${inv.name} lunges at ${d.name}, who dances aside.`, 7, 'combat'); return; }
    const tier = dmg > 16 ? 3 : dmg > 9 ? 2 : 1;
    d.wounds.push({ part, tier, bleeding: tier >= 2, treated: false });
    if (tier >= 2) d.bleed += tier === 3 ? 0.4 : 0.15;
    d.hp -= dmg;
    const flavor = tier === 3 ? `The ${part} is mangled` : tier === 2 ? `The ${part} is torn open` : `A bruise blooms on the ${part}`;
    this.announce(`${inv.name} ${this.rng.pick(['gores', 'strikes', 'mauls', 'claws'])} ${d.name}. ${flavor}.`, 12, 'combat', { x: d.x, y: d.y, z: d.z });
    if (d.hp <= 0) this.kill(d, `slain by ${inv.name}`);
  }

  private invaderStep(inv: Invader): void {
    if (this.tick % 3 !== 0) return;
    // pick a target dwarf
    if (inv.target < 0 || !this.dwarves.find((d) => d.id === inv.target && !d.dead)) {
      const alive = this.dwarves.filter((d) => !d.dead);
      if (!alive.length) return;
      let best = alive[0], bd = Infinity;
      for (const d of alive) { const dist = Math.abs(d.x - inv.x) + Math.abs(d.y - inv.y) + Math.abs(d.z - inv.z) * 4; if (dist < bd) { bd = dist; best = d; } }
      inv.target = best.id;
      inv.path = findPath(this.world, idx(inv.x, inv.y, inv.z), idx(best.x, best.y, best.z), { adjacentTo: idx(best.x, best.y, best.z) });
      inv.pathStep = 0;
    }
    const target = this.dwarves.find((d) => d.id === inv.target);
    if (target && this.adjacentToTile2(inv, target)) return; // in melee
    if (inv.path && inv.pathStep < inv.path.length) {
      const [nx, ny, nz] = this.unpack(inv.path[inv.pathStep++]);
      if (this.world.passable(nx, ny, nz)) { inv.x = nx; inv.y = ny; inv.z = nz; }
    } else if (target) {
      inv.path = findPath(this.world, idx(inv.x, inv.y, inv.z), idx(target.x, target.y, target.z), { adjacentTo: idx(target.x, target.y, target.z) });
      inv.pathStep = 0;
      // if unreachable, shamble toward on surface
      if (!inv.path) { inv.x += Math.sign(target.x - inv.x); inv.y += Math.sign(target.y - inv.y); }
    }
  }

  private animalStep(a: Animal): void {
    if (this.tick % 6 !== 0) return;
    if (a.adopts >= 0) {
      const owner = this.dwarves.find((d) => d.id === a.adopts && !d.dead);
      if (owner) {
        if (Math.abs(owner.x - a.x) > 1 || Math.abs(owner.y - a.y) > 1 || owner.z !== a.z) {
          a.path = findPath(this.world, idx(a.x, a.y, a.z), idx(owner.x, owner.y, owner.z), { adjacentTo: idx(owner.x, owner.y, owner.z) });
          a.pathStep = 0;
          if (a.path && a.path.length) { const [nx, ny, nz] = this.unpack(a.path[0]); if (this.world.passable(nx, ny, nz)) { a.x = nx; a.y = ny; a.z = nz; } }
        }
        return;
      } else a.adopts = -1;
    }
    // wander
    const dx = this.rng.range(-1, 1), dy = this.rng.range(-1, 1);
    if (this.world.passable(a.x + dx, a.y + dy, a.z)) { a.x += dx; a.y += dy; }
  }

  private hurt(d: Dwarf, _cause: string, tier: number, deathMsg: string): void {
    d.hp -= tier * 6;
    if (d.hp <= 0) this.kill(d, deathMsg);
  }

  private kill(d: Dwarf, cause: string): void {
    if (d.dead) return;
    d.dead = true;
    d.cause = cause;
    this.population--;
    this.deaths.push({ name: d.name, cause, year: this.year, season: this.season });
    this.dropCarry(d);
    this.spawnItem(IKind.CORPSE, MAT.SOIL, d.x, d.y, d.z, 0, d.name);
    this.announce(`${d.name} has died — ${cause}. The keep mourns.`, 12, 'event', { x: d.x, y: d.y, z: d.z }, true);
    for (const o of this.dwarves) if (!o.dead) this.addThought(o, 'lost a friend to death', -6, 2000);
    if (this.dwarves.every((x) => x.dead)) this.endGame('fallen');
  }

  // ---------------------------------------------------------------- mood / happiness
  private moodAndHappiness(): void {
    if (this.tick % 15 !== 0) return;
    for (const d of this.dwarves) {
      if (d.dead) continue;
      // decay thoughts
      d.thoughts = d.thoughts.filter((t) => (t.ttl -= 15) > 0);
      // base target from thoughts + needs
      let target = 60;
      for (const t of d.thoughts) target += t.valence;
      target -= (1 - d.needs[ND.FOOD]) * 8;
      target -= (1 - d.needs[ND.DRINK]) * 10;
      target -= (1 - d.needs[ND.SLEEP]) * 8;
      target -= (1 - d.needs[ND.SOCIAL]) * 6;
      if (d.traits.includes('cheerful')) target += 6;
      if (d.traits.includes('gloomy')) target -= 6;
      // near artifact = admired a fine room
      for (const s of this.artifactSites) if (s.z === d.z && Math.abs(s.x - d.x) < 8 && Math.abs(s.y - d.y) < 8) { target += 5; break; }
      if (d.wounds.some((w) => !w.treated)) target -= 8;
      d.happiness += (target - d.happiness) * 0.05;
      d.happiness = Math.max(0, Math.min(100, d.happiness));
      // social satisfy when near others and idle
      if (!d.job) { for (const o of this.dwarves) if (o !== d && !o.dead && o.z === d.z && Math.abs(o.x - d.x) < 4 && Math.abs(o.y - d.y) < 4) { d.needs[ND.SOCIAL] = Math.min(1, d.needs[ND.SOCIAL] + 0.02); break; } }
      // tantrum trigger
      if (d.happiness < 18 && d.tantrum === 0 && this.rng.chance(0.01)) {
        d.tantrum = 600; d.job = null;
        this.announce(`${d.name} has thrown a tantrum!`, 12, 'social', { x: d.x, y: d.y, z: d.z }, true);
      }
    }
  }

  private addThought(d: Dwarf, text: string, valence: number, ttl: number): void {
    d.thoughts.push({ text, valence, ttl });
    if (d.thoughts.length > 12) d.thoughts.shift();
  }

  // ---------------------------------------------------------------- skills / quality
  private gainXp(d: Dwarf, skill: number): void {
    if (skill < 0) return;
    d.xp[skill] += 1;
    const need = 6 + d.skills[skill] * 6;
    if (d.xp[skill] >= need && d.skills[skill] < 5) {
      d.xp[skill] = 0; d.skills[skill]++;
      if (d.skills[skill] === 5) this.announce(`${d.name} has become a Legendary ${['Miner', 'Carpenter', 'Mason', 'Farmer', 'Brewer', 'Cook', 'Crafter', 'Fighter'][skill]}!`, 14, 'work');
    }
  }
  private qualityRoll(d: Dwarf, skill: number): number {
    const lvl = skill >= 0 ? d.skills[skill] : 0;
    let q = 0;
    if (this.rng.chance(0.1 + lvl * 0.14)) q = 1;
    if (this.rng.chance(lvl * 0.1)) q = 2;
    if (this.rng.chance(lvl * 0.06)) q = 3;
    if (lvl >= 4 && this.rng.chance(0.08)) q = 4;
    if (lvl >= 5 && this.rng.chance(0.06)) q = 5;
    if (q === 5) this.addThought(d, 'made a masterwork', 6, 1200);
    return q;
  }
  private topSkillIndex(d: Dwarf): number {
    let m = 0, mi = 0; for (let i = 0; i < d.skills.length; i++) if (d.skills[i] > m) { m = d.skills[i]; mi = i; } return mi;
  }

  // ---------------------------------------------------------------- helpers
  private findItem(pred: (it: Item) => boolean): Item | null {
    let best: Item | null = null, bd = Infinity;
    for (const it of this.items) {
      if (it.reserved || it.carriedBy >= 0) continue;
      if (!pred(it)) continue;
      // reachable check via component (approx: same comp as any dwarf spawn area) — cheap distance for now
      const d = it.x + it.y + it.z * 1000;
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  private countKind(k: IKind): number {
    let n = 0; for (const it of this.items) if (it.kind === k) n++; return n;
  }
  private onStockpile(it: Item): boolean {
    return it.stored && this.stockpiles.has(idx(it.x, it.y, it.z));
  }
  private freeStockpileTile(): number {
    for (const i of this.stockpiles) {
      if (this.reservedStock.has(i)) continue;
      const [x, y, z] = this.unpack(i);
      if (!this.items.some((it) => it.stored && it.x === x && it.y === y && it.z === z)) return i;
    }
    return -1;
  }
  private unpack(i: number): [number, number, number] {
    const z = Math.floor(i / (W * H));
    const rem = i - z * W * H;
    const y = Math.floor(rem / W);
    return [rem - y * W, y, z];
  }
  private findOpenSurfaceNearWagon(): { x: number; y: number } {
    return { x: Math.floor(W / 2), y: Math.min(H - 3, Math.floor(H * 0.62)) };
  }

  computeWealth(): number {
    let w = 0;
    for (const it of this.items) {
      const base = [2, 3, 1, 2, 4, 5, 8, 20, 10, 30, 30, 5, 5, 3, 0, 500][it.kind] ?? 2;
      w += base * (1 + it.quality);
    }
    for (const b of this.buildings) if (b.progress >= 1) w += 20;
    this.wealth = w;
    return w;
  }

  itemLabel(it: Item): string {
    if (it.name) return it.name;
    const mat = MATERIALS[it.mat]?.name ?? 'stone';
    switch (it.kind) {
      case IKind.BOULDER: return `${mat} boulder`;
      case IKind.LOG: return 'log';
      case IKind.SEED: return 'seeds';
      case IKind.PLANT: return 'plump helmet';
      case IKind.DRINK: return 'dwarven ale';
      case IKind.MEAL: return 'fine meal';
      case IKind.CRAFT: return `${mat} craft`;
      case IKind.GEM: return 'rough gem';
      case IKind.BAR: return `${mat} bar`;
      case IKind.BED: return 'bed';
      case IKind.DOOR: return 'door';
      case IKind.TABLE: return 'table';
      case IKind.CHAIR: return 'chair';
      case IKind.BARREL: return 'barrel';
      case IKind.CORPSE: return it.name ? `${it.name}'s corpse` : 'corpse';
      case IKind.ARTIFACT: return it.name ?? 'artifact';
    }
    return 'item';
  }
  bkindName(k: BKind): string {
    return ['Carpenter\'s Workshop', 'Mason\'s Workshop', 'Still', 'Kitchen', 'Craftsdwarf\'s Workshop', 'Farm Plot'][k];
  }

  // ---------------------------------------------------------------- toasts / ending
  private decayToasts(): void {
    this.toasts = this.toasts.filter((t) => this.tick - t.tick < 90 || t.alert);
  }

  retire(): void { if (!this.ended) this.endGame('retired'); }

  private endGame(kind: 'fallen' | 'retired'): void {
    this.ended = true;
    this.endingKind = kind;
    this.chronicleReady = true;
    this.paused = true;
  }

  // Skill level label for UI
  skillLabel(level: number): string { return SKILL_LEVELS[Math.min(level, 5)]; }

  // ---------------------------------------------------------------- save / load
  snapshot(): GameSave {
    return {
      version: SAVE_VERSION,
      seed: this.seed,
      rng: this.rng.getState(),
      tick: this.tick, day: this.day, season: this.season, year: this.year,
      terrain: this.world.terrain.slice(),
      material: this.world.material.slice(),
      flags: this.world.flags.slice(),
      dwarves: this.dwarves,
      animals: this.animals,
      invaders: this.invaders,
      items: this.items,
      buildings: this.buildings,
      stockpiles: Array.from(this.stockpiles),
      farmTiles: Array.from(this.farmTiles),
      treeTiles: Array.from(this.treeTiles),
      stairDesignations: Array.from(this.stairDesignations),
      farmGrowth: Array.from(this.farmGrowth.entries()),
      pendingBuilds: this.pendingBuilds,
      artifactSites: this.artifactSites,
      log: this.log,
      artifacts: this.artifacts,
      deaths: this.deaths,
      wealth: this.wealth,
      population: this.population,
      speed: this.speed,
      ids: { item: this.nextItemId, build: this.nextBuildId, ent: this.nextEntId },
      pacing: { lastMigrant: this.lastMigrant, lastCaravan: this.lastCaravan, lastAmbush: this.lastAmbush, moodCooldown: this.moodCooldown, megabeast: this.megabeastCome },
      ended: this.ended, endingKind: this.endingKind,
    };
  }

  load(s: GameSave): void {
    this.seed = s.seed;
    this.rng.setState(s.rng);
    this.tick = s.tick; this.day = s.day; this.season = s.season; this.year = s.year;
    this.world.terrain.set(s.terrain);
    this.world.material.set(s.material);
    this.world.flags.set(s.flags);
    this.dwarves = s.dwarves;
    this.animals = s.animals;
    this.invaders = s.invaders;
    this.items = s.items;
    this.buildings = s.buildings;
    this.stockpiles = new Set(s.stockpiles);
    this.farmTiles = new Set(s.farmTiles);
    this.treeTiles = new Set(s.treeTiles);
    this.stairDesignations = new Set(s.stairDesignations);
    this.channelDesignations = new Set();
    this.farmGrowth = new Map(s.farmGrowth);
    this.pendingBuilds = s.pendingBuilds;
    this.artifactSites = s.artifactSites;
    this.log = s.log;
    this.artifacts = s.artifacts;
    this.deaths = s.deaths;
    this.wealth = s.wealth;
    this.population = s.population;
    this.speed = s.speed;
    this.nextItemId = s.ids.item; this.nextBuildId = s.ids.build; this.nextEntId = s.ids.ent;
    this.lastMigrant = s.pacing.lastMigrant; this.lastCaravan = s.pacing.lastCaravan;
    this.lastAmbush = s.pacing.lastAmbush; this.moodCooldown = s.pacing.moodCooldown; this.megabeastCome = s.pacing.megabeast;
    this.ended = s.ended; this.endingKind = s.endingKind;
    // rebuild indexes + clear volatile job/reservation state so the sim re-plans cleanly
    this.itemById = new Map(this.items.map((it) => [it.id, it]));
    this.buildById = new Map(this.buildings.map((b) => [b.id, b]));
    for (const it of this.items) { it.reserved = false; if (it.carriedBy >= 0) { const c = this.dwarves.find((d) => d.id === it.carriedBy); if (!c) it.carriedBy = -1; } }
    for (const d of this.dwarves) { d.job = null; d.path = null; d.pathStep = 0; }
    for (const b of this.buildings) b.worker = -1;
    this.reservedTiles = new Set(); this.buildReserved = new Set(); this.reservedStock = new Set();
    this.toasts = [];
    recomputeConnectivity(this.world);
    this.connDirty = false;
    this.chronicleReady = this.ended;
  }

  // ---------------------------------------------------------------- chronicle
  buildChronicle(): string[] {
    const lines: string[] = [];
    lines.push(`THE CHRONICLE OF DELVEKEEP`);
    lines.push(`Founded in the Spring of Year 1. ${this.endingKind === 'fallen' ? 'Fallen' : 'Retired'} in the ${SEASONS[this.season]} of Year ${this.year}.`);
    lines.push('');
    lines.push(`In its time the keep grew to hold ${this.dwarves.length} dwarves, of whom ${this.dwarves.filter((d) => !d.dead).length} yet live.`);
    lines.push(`Its greatest wealth was reckoned at ${Math.floor(this.computeWealth())} coins.`);
    lines.push('');
    if (this.artifacts.length) {
      lines.push(`— ARTIFACTS —`);
      for (const a of this.artifacts) lines.push(`  ${a.name}, made by ${a.by} in Year ${a.year}. ${a.desc}`);
      lines.push('');
    }
    if (this.deaths.length) {
      lines.push(`— THE FALLEN —`);
      for (const d of this.deaths) lines.push(`  ${d.name}, ${d.cause}, in the ${SEASONS[d.season]} of Year ${d.year}.`);
      lines.push('');
    }
    const legends = this.dwarves.filter((d) => this.topSkill(d) >= 5);
    if (legends.length) {
      lines.push(`— LEGENDS —`);
      for (const d of legends) lines.push(`  ${d.name}, a legend of the craft, ${d.dead ? 'now dead' : 'still at work'}.`);
      lines.push('');
    }
    lines.push(`— A FEW DAYS WORTH REMEMBERING —`);
    const notable = this.log.filter((l) => l.cat === 'event' || l.cat === 'combat').slice(-14);
    for (const l of notable) lines.push(`  Y${l.year} ${SEASONS[l.season]} ${l.day}: ${l.text}`);
    lines.push('');
    lines.push(this.endingKind === 'fallen'
      ? `And so Delvekeep passed into legend, as all keeps must. Strike the earth.`
      : `And so the dwarves laid down their picks, content. The hill remembers. Strike the earth.`);
    return lines;
  }
}

export { SEASONS };
