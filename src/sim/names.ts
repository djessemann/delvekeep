import { RNG } from './rng';

// Dwarven-ish names. Two syllable-ish parts + an epithet surname, DF flavor.
const FIRST = [
  'Urist', 'Dodok', 'Kadol', 'Litast', 'Sibrek', 'Zulban', 'Ineth', 'Meng',
  'Datan', 'Vabok', 'Reg', 'Onol', 'Cog', 'Bomrek', 'Erush', 'Tholtig',
  'Aban', 'Deler', 'Feb', 'Goden', 'Ilral', 'Kel', 'Logem', 'Nish',
  'Oddom', 'Rigoth', 'Solon', 'Tekkud', 'Uvash', 'Zon', 'Asen', 'Bidok',
];
const SUR_A = [
  'Boat', 'Gear', 'Axe', 'Rock', 'Iron', 'Gold', 'Oil', 'Ale',
  'Bronze', 'Copper', 'Mountain', 'Deep', 'Cave', 'Rune', 'Bone', 'Beard',
  'Silver', 'Coal', 'Anvil', 'Forge', 'Stone', 'Blood', 'Storm', 'Hammer',
];
const SUR_B = [
  'murdered', 'halls', 'guild', 'plans', 'towers', 'planks', 'mirrors', 'blades',
  'shields', 'bridges', 'keys', 'coins', 'wheels', 'roads', 'vaults', 'gates',
];

export function dwarfName(rng: RNG): string {
  const first = rng.pick(FIRST);
  const sur = rng.pick(SUR_A) + rng.pick(SUR_B);
  return `${first} ${sur}`;
}

const GOBLIN_FIRST = ['Ngok', 'Snasho', 'Ustuth', 'Rezal', 'Mork', 'Grul', 'Xax', 'Bruq', 'Zog', 'Nakh'];
const GOBLIN_SUR = ['the Foul', 'Skullsplitter', 'the Wretch', 'Bonegnaw', 'the Cruel', 'Redfang', 'the Vile'];
export function goblinName(rng: RNG): string {
  return `${rng.pick(GOBLIN_FIRST)} ${rng.pick(GOBLIN_SUR)}`;
}

const CAT_NAMES = ['Mittens', 'Boots', 'Whiskers', 'Shadow', 'Smoke', 'Tiber', 'Rus', 'Meph', 'Cinders', 'Grum'];
export function catName(rng: RNG): string {
  return rng.pick(CAT_NAMES);
}

const ARTIFACT_A = ['Ruled', 'Gilded', 'Golden', 'Iron', 'Silent', 'Burning', 'Deep', 'Ancient', 'Sacred', 'Bloody'];
const ARTIFACT_B = ['Halls', 'Kings', 'Mountains', 'Passages', 'Whispers', 'Oaths', 'Embers', 'Roads', 'Coins', 'Bones'];
export function artifactName(rng: RNG, kind: string): string {
  return `${rng.pick(ARTIFACT_A)}${rng.pick(ARTIFACT_B)}, the ${kind}`;
}
