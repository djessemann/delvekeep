// Entity + item + job types for the sim.

export const SKILL_NAMES = [
  'Mining', 'Carpentry', 'Masonry', 'Farming', 'Brewing', 'Cooking', 'Crafting', 'Fighting',
] as const;
export type SkillName = (typeof SKILL_NAMES)[number];
export const SK = {
  MINE: 0, CARP: 1, MASON: 2, FARM: 3, BREW: 4, COOK: 5, CRAFT: 6, FIGHT: 7,
} as const;

export const LABOR_NAMES = [
  'Mine', 'Chop', 'Haul', 'Build', 'Farm', 'Brew', 'Cook', 'Craft', 'Heal', 'Fight',
] as const;
export const LB = {
  MINE: 0, CHOP: 1, HAUL: 2, BUILD: 3, FARM: 4, BREW: 5, COOK: 6, CRAFT: 7, HEAL: 8, FIGHT: 9,
} as const;

export const NEED_NAMES = ['Food', 'Drink', 'Sleep', 'Social'] as const;
export const ND = { FOOD: 0, DRINK: 1, SLEEP: 2, SOCIAL: 3 } as const;

export const SKILL_LEVELS = ['Dabbling', 'Novice', 'Adequate', 'Skilled', 'Expert', 'Legendary'];
export const QUALITY = ['', '-well-crafted-', '+finely-made+', '*superior*', '≡exceptional≡', '☼masterwork☼'];

export interface Thought {
  text: string;
  valence: number; // + good, - bad
  ttl: number; // ticks remaining
}

export interface Wound {
  part: string;
  tier: number; // 1 minor, 2 serious, 3 crippling
  bleeding: boolean;
  treated: boolean;
}

export interface Dwarf {
  id: number;
  name: string;
  x: number;
  y: number;
  z: number;
  skills: Uint8Array; // 8, level 0-5
  xp: Float32Array; // 8
  labors: boolean[]; // 10
  traits: string[];
  needs: Float32Array; // 4, 0..1 (1 = fully satisfied)
  happiness: number; // 0..100
  thoughts: Thought[];
  job: Job | null;
  path: Int32Array | null;
  pathStep: number;
  carrying: number; // item id or -1
  wounds: Wound[];
  hp: number;
  maxHp: number;
  bleed: number;
  mood: Mood | null;
  restingUntil: number;
  tantrum: number; // ticks of tantrum remaining
  dead: boolean;
  cause?: string;
  isMilitary: boolean;
  adoptedBy: number; // for cats: dwarf id; for dwarves: unused
  profession: string;
}

export interface Mood {
  workshopId: number;
  needs: string[]; // material descriptions demanded
  progress: number; // 0..1
  gathered: number;
  berserkAt: number; // tick deadline
  claimedItems: number[];
}

export const enum IKind {
  BOULDER, LOG, SEED, PLANT, DRINK, MEAL, CRAFT, GEM, BAR, BED, DOOR, TABLE, CHAIR, BARREL, CORPSE, ARTIFACT,
}

export interface Item {
  id: number;
  kind: IKind;
  mat: number; // material index
  quality: number; // 0..5
  x: number;
  y: number;
  z: number;
  carriedBy: number; // dwarf id or -1
  reserved: boolean; // claimed by a job
  stored: boolean; // in a stockpile
  name?: string; // artifacts
  desc?: string;
}

export const enum BKind {
  CARPENTER, MASON, STILL, KITCHEN, CRAFTSDWARF, FARM,
}

export interface Building {
  id: number;
  kind: BKind;
  x: number;
  y: number;
  z: number;
  progress: number; // production progress 0..1
  worker: number; // dwarf id or -1
}

export const enum JKind {
  DIG, CHOP, CHANNEL, STAIRS, HAUL, BUILD_WORKSHOP, BUILD_FURNITURE, PRODUCE, PLANT, HARVEST, EAT, DRINK, SLEEP, FIGHT, HEAL, MOOD_GATHER,
}

export interface Job {
  kind: JKind;
  tx: number;
  ty: number;
  tz: number;
  item?: number; // item id for haul/eat/drink/build
  building?: number; // building id
  buildKind?: number; // BKind or furniture IKind for build orders
  produce?: number; // IKind to produce
  progress: number;
  labor: number;
  skill: number;
  targetDwarf?: number; // for fight/heal
  destStock?: number; // stockpile tile idx for haul
}

export interface Animal {
  id: number;
  kind: 'cat' | 'dog';
  name: string;
  x: number;
  y: number;
  z: number;
  path: Int32Array | null;
  pathStep: number;
  wander: number;
  adopts: number; // dwarf id or -1
}

export interface Invader {
  id: number;
  name: string;
  kind: 'goblin' | 'troll' | 'beast';
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  path: Int32Array | null;
  pathStep: number;
  target: number; // dwarf id or -1
  glyph: number;
  color: number;
}
