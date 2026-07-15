import './style.css';
import { Game } from './sim/game';
import { GameSave } from './sim/game';
import { Camera } from './render/camera';
import { Terminal } from './render/terminal';
import { Controls } from './input/controls';
import { Gestures } from './input/gestures';
import { idbGet, idbPut, SAVE_VERSION } from './sim/save';

const SPLASH_ART = `
   ___      _         _
  |   \\ ___| |_ _____| |_____ ___ _ __
  | |) / -_) \\ V / -_) / / -_) -_) '_ \\
  |___/\\___|_|\\_/\\___|_\\_\\___\\___| .__/
                                 |_|
        #####   ^   ###
      ##  *  ###/|\\## ♣ ##
    ## █▓█ ☺ ####|#### ▓█ ##
   #  █>█   ,  ##v##  , █<█  #
`;

const CREDIT = `Delvekeep 1.0 · a small fortress about a single hill.
A touch homage to Dwarf Fortress by Bay 12 Games — clean-room, shares no code.
Built in TypeScript, CP437, and 16 colors. Strike the earth.`;

const canvas = document.getElementById('term') as HTMLCanvasElement;
const cam = new Camera();
let game = new Game();

const terminal = new Terminal(canvas, cam);
const onZoomChanged = () => terminal.onZoomChanged();

const controls = new Controls(game, cam, newGame);
new Gestures(canvas, cam, controls, () => game, onZoomChanged);

document.getElementById('splash-art')!.textContent = SPLASH_ART;
document.getElementById('splash-credit')!.textContent = CREDIT;

const SLOT = 'auto';
let started = false;

function newGame(): void {
  game = new Game();
  controls.setGame(game);
  game.autosaveHook = () => void save();
  cam.cx = game.dwarves[0]?.x ?? 48;
  cam.cy = game.dwarves[0]?.y ?? 60;
  cam.setZ(4);
  cam.clamp();
  controls.refreshZrail();
  controls.syncSpeedButtons();
}

async function save(): Promise<void> {
  try {
    await idbPut(SLOT, game.snapshot());
  } catch {
    /* storage may be unavailable; never let it break play */
  }
}

async function tryLoad(): Promise<boolean> {
  try {
    const s = await idbGet<GameSave>(SLOT);
    if (s && s.version === SAVE_VERSION && s.dwarves?.length) {
      game.load(s);
      controls.setGame(game);
      game.autosaveHook = () => void save();
      const d = game.dwarves.find((x) => !x.dead) ?? game.dwarves[0];
      if (d) { cam.cx = d.x; cam.cy = d.y; cam.setZ(d.z); cam.clamp(); }
      controls.refreshZrail();
      controls.syncSpeedButtons();
      return true;
    }
  } catch {
    /* fall through to new game */
  }
  return false;
}

// ---- start flow ----
const splash = document.getElementById('splash')!;
const startBtn = document.getElementById('start')!;
let hasSave = false;
void tryLoad().then((ok) => {
  hasSave = ok;
  if (ok) startBtn.textContent = 'RETURN TO THE KEEP';
  else game.autosaveHook = () => void save();
});

startBtn.addEventListener('click', () => {
  splash.classList.add('hidden');
  started = true;
  if (!hasSave) newGame();
  else { cam.clamp(); controls.refreshZrail(); }
  game.paused = false;
  controls.syncSpeedButtons();
});

// add a Retire button to the topbar menu via long-press on population — simpler: a small menu button
addMenuButton();

// expose for debugging / automated smoke tests
(window as unknown as { delvekeep: unknown }).delvekeep = {
  get game() { return game; },
  cam,
};

// ---- fixed-timestep sim @ 15 Hz, render @ RAF ----
const STEP = 1000 / 15;
let acc = 0;
let last = performance.now();

function frame(now: number): void {
  const dt = Math.min(250, now - last);
  last = now;
  if (started) {
    acc += dt;
    let iters = 0;
    while (acc >= STEP && iters < 6) {
      game.update(); // advances `speed` sim-steps when unpaused
      acc -= STEP;
      iters++;
    }
    controls.updateHud();
  }
  terminal.render(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- lifecycle ----
window.addEventListener('resize', () => terminal.resize());
window.addEventListener('orientationchange', () => setTimeout(() => terminal.resize(), 200));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { game.paused = true; controls.syncSpeedButtons(); void save(); }
});
// periodic autosave
setInterval(() => { if (started && !game.ended) void save(); }, 20000);

function addMenuButton(): void {
  const bar = document.getElementById('topbar')!;
  const sep = document.createElement('span');
  sep.className = 'sep'; sep.textContent = '│';
  const retire = document.createElement('button');
  retire.className = 'tbtn';
  retire.textContent = '⚑';
  retire.title = 'Retire the fortress (writes the Chronicle)';
  retire.addEventListener('click', () => {
    if (game.ended) { controls.showChronicle(); return; }
    if (confirm('Retire the fortress? This ends the game and writes the Chronicle.')) {
      game.retire();
      controls.showChronicle();
    }
  });
  bar.appendChild(sep);
  bar.appendChild(retire);
}

// ---- PWA service worker ----
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
