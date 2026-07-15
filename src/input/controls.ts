import { Game, ToolKind, SEASONS } from '../sim/game';
import { Camera } from '../render/camera';
import { D, SURFACE_Z, idx, FL, Terr, MATERIALS } from '../shared/constants';
import { LABOR_NAMES, SKILL_NAMES, NEED_NAMES } from '../sim/types';

interface ToolDef {
  id: ToolKind;
  label: string;
  single?: boolean; // single-tile (buildings/furniture)
}
interface Group {
  id: string;
  label: string;
  tools: ToolDef[];
}

const GROUPS: Group[] = [
  {
    id: 'dig', label: 'Dig',
    tools: [
      { id: 'mine', label: 'Mine' },
      { id: 'channel', label: 'Channel' },
      { id: 'stairs', label: 'Stairs' },
      { id: 'chop', label: 'Chop' },
      { id: 'remove', label: 'Remove' },
    ],
  },
  {
    id: 'build', label: 'Build',
    tools: [
      { id: 'b_carpenter', label: 'Carpenter', single: true },
      { id: 'b_mason', label: 'Mason', single: true },
      { id: 'b_still', label: 'Still', single: true },
      { id: 'b_kitchen', label: 'Kitchen', single: true },
      { id: 'b_craftsdwarf', label: 'Crafts', single: true },
      { id: 'f_bed', label: 'Bed', single: true },
      { id: 'f_door', label: 'Door', single: true },
      { id: 'f_table', label: 'Table', single: true },
      { id: 'f_chair', label: 'Chair', single: true },
    ],
  },
  {
    id: 'zone', label: 'Zone',
    tools: [{ id: 'farm', label: 'Farm' }],
  },
  {
    id: 'stock', label: 'Stock',
    tools: [{ id: 'stockpile', label: 'Stockpile' }],
  },
  {
    id: 'inspect', label: 'Inspect',
    tools: [{ id: 'inspect', label: 'Inspect' }],
  },
];

export class Controls {
  activeTool: ToolKind | null = null;
  activeSingle = false;
  private activeGroup: string | null = null;
  private sheetTab = 0;

  private elDate = document.getElementById('date')!;
  private elPop = document.getElementById('pop')!;
  private elZrail = document.getElementById('zrail')!;
  private elToolbar = document.getElementById('toolbar')!;
  private elSubmenu = document.getElementById('submenu')!;
  private elToasts = document.getElementById('toastwrap')!;
  private elSheet = document.getElementById('sheet')!;
  private elSheetTabs = document.getElementById('sheet-tabs')!;
  private elSheetBody = document.getElementById('sheet-body')!;
  private elInspect = document.getElementById('inspect')!;
  private elPreview = document.getElementById('preview')!;
  private elPrevCount = document.getElementById('preview-count')!;
  private elChronicle = document.getElementById('chronicle')!;
  private elChronicleText = document.getElementById('chronicle-text')!;

  constructor(
    public game: Game,
    public cam: Camera,
    private onNewGame: () => void,
  ) {
    this.buildToolbar();
    this.buildZrail();
    this.buildSheetTabs();
    this.wireTopbar();
    document.getElementById('sheet-close')!.addEventListener('click', () => this.hideSheet());
    document.getElementById('chronicle-close')!.addEventListener('click', () => { this.elChronicle.classList.add('hidden'); this.onNewGame(); });
  }

  setGame(game: Game): void { this.game = game; this.hideSheet(); }

  // ---- toolbar ----
  private buildToolbar(): void {
    this.elToolbar.innerHTML = '';
    for (const g of GROUPS) {
      const b = document.createElement('button');
      b.className = 'tool';
      b.textContent = g.label;
      b.dataset.group = g.id;
      b.addEventListener('click', () => this.openGroup(g.id));
      this.elToolbar.appendChild(b);
    }
    const fort = document.createElement('button');
    fort.className = 'tool';
    fort.textContent = 'Fortress';
    fort.style.color = 'var(--c14)';
    fort.addEventListener('click', () => this.toggleSheet());
    this.elToolbar.appendChild(fort);
  }

  private openGroup(id: string): void {
    if (this.activeGroup === id) { this.closeGroup(); return; }
    this.activeGroup = id;
    const g = GROUPS.find((x) => x.id === id)!;
    this.elSubmenu.innerHTML = '';
    // auto-select the first tool of the group
    for (const t of g.tools) {
      const b = document.createElement('button');
      b.className = 'subtool';
      b.textContent = t.label;
      b.dataset.tool = t.id;
      b.addEventListener('click', () => this.selectTool(t));
      this.elSubmenu.appendChild(b);
    }
    this.selectTool(g.tools[0]);
    this.refreshToolbarHighlight();
  }
  private closeGroup(): void {
    this.activeGroup = null; this.activeTool = null; this.elSubmenu.innerHTML = '';
    this.refreshToolbarHighlight();
  }
  private selectTool(t: ToolDef): void {
    this.activeTool = t.id; this.activeSingle = !!t.single;
    for (const el of Array.from(this.elSubmenu.children)) el.classList.toggle('on', (el as HTMLElement).dataset.tool === t.id);
    this.refreshToolbarHighlight();
  }
  private refreshToolbarHighlight(): void {
    for (const el of Array.from(this.elToolbar.children)) {
      const g = (el as HTMLElement).dataset.group;
      el.classList.toggle('on', !!g && g === this.activeGroup);
    }
  }

  // ---- z-rail ----
  private buildZrail(): void {
    this.elZrail.innerHTML = '';
    const labels = ['-4', '-3', '-2', '-1', 'GND', 'SKY'];
    for (let z = D - 1; z >= 0; z--) {
      const b = document.createElement('button');
      b.className = 'zbtn';
      b.innerHTML = `${z === SURFACE_Z ? '▓' : z > SURFACE_Z ? '☁' : '█'}<small>${labels[z]}</small>`;
      b.dataset.z = String(z);
      b.addEventListener('click', () => { this.cam.setZ(z); this.refreshZrail(); });
      this.elZrail.appendChild(b);
    }
    this.refreshZrail();
  }
  refreshZrail(): void {
    for (const el of Array.from(this.elZrail.children)) {
      el.classList.toggle('on', Number((el as HTMLElement).dataset.z) === this.cam.z);
    }
  }

  // ---- top bar ----
  private wireTopbar(): void {
    for (const b of Array.from(document.querySelectorAll('[data-speed]'))) {
      b.addEventListener('click', () => {
        const s = Number((b as HTMLElement).dataset.speed) as 0 | 1 | 2 | 3;
        this.game.speed = s === 0 ? 1 : s;
        this.game.paused = s === 0;
        for (const o of Array.from(document.querySelectorAll('[data-speed]'))) o.classList.toggle('on', o === b);
      });
    }
    document.getElementById('skip')!.addEventListener('click', () => this.skipToEvent());
  }

  private skipToEvent(): void {
    const g = this.game;
    if (g.ended) return;
    const startLog = g.log.length;
    const startTick = g.tick;
    const wasPaused = g.paused;
    g.paused = false;
    const savedSpeed = g.speed;
    g.speed = 1;
    let guard = 0;
    while (guard++ < 4000) {
      g.update();
      if (g.log.length > startLog && g.log[g.log.length - 1].cat !== 'work') break;
      if (g.tick - startTick > 100) break; // ~1 day
      if (g.ended) break;
    }
    g.speed = savedSpeed;
    g.paused = wasPaused;
  }

  // ---- per-frame HUD ----
  updateHud(): void {
    const g = this.game;
    this.elDate.textContent = `${SEASONS[g.season]} ${g.day}, Year ${g.year}`;
    const alive = g.dwarves.filter((d) => !d.dead).length;
    this.elPop.textContent = `☺${alive}  ⚒${Math.floor(g.computeWealth())}`;
    this.renderToasts();
    if (this.sheetVisible()) this.renderSheet();
    if (g.chronicleReady && this.elChronicle.classList.contains('hidden')) this.showChronicle();
  }

  private renderToasts(): void {
    const g = this.game;
    // rebuild toast list from active toasts
    this.elToasts.innerHTML = '';
    const active = g.toasts.slice(-4);
    for (const t of active) {
      const el = document.createElement('div');
      el.className = 'toast' + (t.alert ? ' alert' : '');
      el.style.color = `var(--c${t.color})`;
      el.textContent = t.text;
      el.addEventListener('click', () => {
        if (t.jump) { this.cam.cx = t.jump.x; this.cam.cy = t.jump.y; this.cam.setZ(t.jump.z); this.cam.clamp(); this.refreshZrail(); }
        if (t.alert) { g.paused = false; this.syncSpeedButtons(); }
        const i = g.toasts.indexOf(t); if (i >= 0) g.toasts.splice(i, 1);
      });
      this.elToasts.appendChild(el);
    }
  }
  syncSpeedButtons(): void {
    for (const o of Array.from(document.querySelectorAll('[data-speed]'))) {
      const s = Number((o as HTMLElement).dataset.speed);
      const on = this.game.paused ? s === 0 : s === this.game.speed;
      o.classList.toggle('on', on);
    }
  }

  // ---- preview rect ----
  showPreview(x0: number, y0: number, x1: number, y1: number): void {
    const cam = this.cam;
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    const ya = Math.min(y0, y1), yb = Math.max(y0, y1);
    const px = (xa - cam.originX()) * cam.cell;
    const py = (ya - cam.originY()) * cam.cell;
    this.elPreview.style.left = px + 'px';
    this.elPreview.style.top = py + 'px';
    this.elPreview.style.width = (xb - xa + 1) * cam.cell + 'px';
    this.elPreview.style.height = (yb - ya + 1) * cam.cell + 'px';
    this.elPrevCount.textContent = `${xb - xa + 1} × ${yb - ya + 1}`;
    this.elPreview.classList.remove('hidden');
  }
  hidePreview(): void { this.elPreview.classList.add('hidden'); }

  // ---- inspect ----
  inspectTile(x: number, y: number): void {
    const g = this.game, z = this.cam.z;
    if (!g.world.inBounds(x, y, z)) return;
    const i = idx(x, y, z);
    const w = g.world;
    let html = `<span class="close">✕</span><h4>${x},${y} · z${z}</h4>`;
    // dwarf?
    const d = g.dwarves.find((dd) => !dd.dead && dd.x === x && dd.y === y && dd.z === z);
    if (d) {
      html += this.dwarfInspectHtml(d);
    } else {
      const inv = g.invaders.find((v) => v.x === x && v.y === y && v.z === z);
      const a = g.animals.find((an) => an.x === x && an.y === y && an.z === z);
      const it = g.items.find((ii) => ii.carriedBy < 0 && ii.x === x && ii.y === y && ii.z === z);
      if (inv) html += `<b style="color:var(--c12)">${inv.name}</b><br/>a ${inv.kind}, hp ${inv.hp}/${inv.maxHp}`;
      else if (a) html += `<b>${a.name}</b> the ${a.kind}${a.adopts >= 0 ? ', adopted a dwarf' : ''}`;
      else if (it) html += this.itemInspect(it);
      else {
        if (w.flags[i] & FL.HIDDEN) html += 'Unrevealed rock.';
        else {
          const t = w.terrain[i];
          const mat = MATERIALS[w.material[i]]?.name ?? 'stone';
          const tn = ['open air', `${mat} wall`, `${mat} floor`, 'ramp', 'up stair', 'down stair', 'stairway'][t] ?? 'tile';
          html += `${tn}.`;
          if (t === Terr.WALL && (w.flags[i] & FL.DIG)) html += '<br/><i>designated to dig</i>';
          if (w.flags[i] & FL.STOCKPILE) html += '<br/>stockpile';
          if (w.flags[i] & FL.FARM) html += '<br/>farm plot';
        }
      }
    }
    this.elInspect.innerHTML = html;
    this.elInspect.classList.remove('hidden');
    this.elInspect.querySelector('.close')!.addEventListener('click', () => this.hideInspect());
  }
  private itemInspect(it: IKindItem): string {
    const g = this.game;
    let s = `<b style="color:var(--c14)">${g.itemLabel(it)}</b>`;
    if (it.desc) s += `<br/>${it.desc}`;
    return s;
  }
  private dwarfInspectHtml(d: Game['dwarves'][number]): string {
    let s = `<b style="color:var(--c15)">${d.name}</b>`;
    s += `<br/><span style="color:var(--c11)">${d.profession}</span> · ${d.traits.join(', ')}`;
    s += `<br/>Mood: ${this.happyWord(d.happiness)} (${Math.round(d.happiness)})`;
    if (d.mood) s += `<br/><span style="color:var(--c13)">taken by a fey mood</span>`;
    if (d.tantrum > 0) s += `<br/><span style="color:var(--c12)">throwing a tantrum</span>`;
    s += `<br/>` + NEED_NAMES.map((n, i) => `${n} ${bar(d.needs[i])}`).join('  ');
    if (d.job) s += `<br/><span style="color:var(--c8)">doing: ${jobWord(d.job.kind)}</span>`;
    const top = topSkills(d);
    if (top) s += `<br/>${top}`;
    if (d.wounds.length) s += `<br/><span style="color:var(--c12)">wounds: ${d.wounds.map((w) => w.part).join(', ')}</span>`;
    return s;
  }
  private happyWord(h: number): string {
    if (h > 80) return 'ecstatic'; if (h > 65) return 'happy'; if (h > 45) return 'content';
    if (h > 30) return 'unhappy'; if (h > 18) return 'miserable'; return 'on the edge';
  }
  hideInspect(): void { this.elInspect.classList.add('hidden'); }

  // ---- fortress sheet ----
  private buildSheetTabs(): void {
    const tabs = ['Dwarves', 'Stocks', 'Jobs', 'Log'];
    this.elSheetTabs.innerHTML = '';
    tabs.forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'stab' + (i === 0 ? ' on' : '');
      b.textContent = t;
      b.addEventListener('click', () => { this.sheetTab = i; for (const e of Array.from(this.elSheetTabs.children)) e.classList.toggle('on', e === b); this.renderSheet(); });
      this.elSheetTabs.appendChild(b);
    });
  }
  private sheetVisible(): boolean { return !this.elSheet.classList.contains('hidden'); }
  toggleSheet(): void { if (this.sheetVisible()) this.hideSheet(); else this.showSheet(); }
  showSheet(): void { this.elSheet.classList.remove('hidden'); this.renderSheet(); }
  hideSheet(): void { this.elSheet.classList.add('hidden'); }

  private renderSheet(): void {
    switch (this.sheetTab) {
      case 0: this.renderDwarves(); break;
      case 1: this.renderStocks(); break;
      case 2: this.renderJobs(); break;
      case 3: this.renderLog(); break;
    }
  }

  private renderDwarves(): void {
    const g = this.game;
    const alive = g.dwarves.filter((d) => !d.dead);
    let h = '<table class="grid"><tr><th>Dwarf</th><th>Mood</th>';
    for (const l of LABOR_NAMES) h += `<th>${l.slice(0, 4)}</th>`;
    h += '<th>Mil</th></tr>';
    for (const d of alive) {
      h += `<tr><td class="name" data-d="${d.id}">${d.name.split(' ')[0]}<br><small style="color:var(--c8)">${d.profession}</small></td>`;
      h += `<td style="color:${d.happiness < 30 ? 'var(--c12)' : d.happiness > 65 ? 'var(--c10)' : 'var(--c7)'}">${Math.round(d.happiness)}</td>`;
      d.labors.forEach((on, li) => {
        h += `<td class="${on ? 'cellon' : 'celloff'}" data-d="${d.id}" data-l="${li}">${on ? '█' : '·'}</td>`;
      });
      h += `<td class="${d.isMilitary ? 'cellon' : 'celloff'}" data-mil="${d.id}">${d.isMilitary ? '⚔' : '·'}</td>`;
      h += '</tr>';
    }
    h += '</table>';
    this.elSheetBody.innerHTML = h;
    for (const el of Array.from(this.elSheetBody.querySelectorAll('[data-l]'))) {
      el.addEventListener('click', () => {
        const id = Number((el as HTMLElement).dataset.d);
        const li = Number((el as HTMLElement).dataset.l);
        const d = g.dwarves.find((x) => x.id === id)!;
        g.setLabor(id, li, !d.labors[li]);
        this.renderDwarves();
      });
    }
    for (const el of Array.from(this.elSheetBody.querySelectorAll('[data-mil]'))) {
      el.addEventListener('click', () => { g.toggleMilitary(Number((el as HTMLElement).dataset.mil)); this.renderDwarves(); });
    }
    for (const el of Array.from(this.elSheetBody.querySelectorAll('td.name'))) {
      el.addEventListener('click', () => {
        const id = Number((el as HTMLElement).dataset.d);
        const d = g.dwarves.find((x) => x.id === id)!;
        this.cam.cx = d.x; this.cam.cy = d.y; this.cam.setZ(d.z); this.cam.clamp(); this.refreshZrail();
        this.inspectTile(d.x, d.y);
      });
    }
  }

  private renderStocks(): void {
    const g = this.game;
    const counts = new Map<string, number>();
    for (const it of g.items) {
      if (it.carriedBy >= 0) continue;
      const label = g.itemLabel(it);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const cats: [string, string[]][] = [
      ['Food & Drink', ['dwarven ale', 'fine meal', 'plump helmet', 'seeds']],
      ['Stone & Wood', ['boulder', 'log']],
      ['Goods', ['craft', 'bar', 'rough gem']],
      ['Furniture', ['bed', 'door', 'table', 'chair', 'barrel']],
      ['Notable', ['artifact', 'corpse']],
    ];
    let h = '';
    const shown = new Set<string>();
    for (const [cat, keys] of cats) {
      const rows = Array.from(counts.entries()).filter(([k]) => keys.some((key) => k.includes(key)));
      if (!rows.length) continue;
      h += `<div style="color:var(--c11);margin-top:6px">${cat}</div>`;
      for (const [k, v] of rows) { h += `<div class="stockrow"><span>${k}</span><span style="color:var(--c14)">${v}</span></div>`; shown.add(k); }
    }
    const other = Array.from(counts.entries()).filter(([k]) => !shown.has(k));
    if (other.length) { h += `<div style="color:var(--c11);margin-top:6px">Other</div>`; for (const [k, v] of other) h += `<div class="stockrow"><span>${k}</span><span style="color:var(--c14)">${v}</span></div>`; }
    if (!counts.size) h = '<i style="color:var(--c8)">No goods yet. Dig, chop, and haul.</i>';
    this.elSheetBody.innerHTML = h;
  }

  private renderJobs(): void {
    const g = this.game;
    let h = '';
    const busy = g.dwarves.filter((d) => !d.dead && d.job);
    h += `<div style="color:var(--c11)">Working now (${busy.length})</div>`;
    for (const d of busy) h += `<div class="stockrow"><span>${d.name.split(' ')[0]}</span><span style="color:var(--c11)">${jobWord(d.job!.kind)}</span></div>`;
    const idle = g.dwarves.filter((d) => !d.dead && !d.job && d.restingUntil <= g.tick && d.tantrum === 0);
    if (idle.length) { h += `<div style="color:var(--c8);margin-top:6px">Idle (${idle.length})</div>`; for (const d of idle) h += `<div class="stockrow"><span>${d.name.split(' ')[0]}</span><span style="color:var(--c8)">idle</span></div>`; }
    const sleeping = g.dwarves.filter((d) => !d.dead && d.restingUntil > g.tick);
    if (sleeping.length) { h += `<div style="color:var(--c9);margin-top:6px">Resting (${sleeping.length})</div>`; for (const d of sleeping) h += `<div class="stockrow"><span>${d.name.split(' ')[0]}</span><span style="color:var(--c9)">asleep</span></div>`; }
    this.elSheetBody.innerHTML = h;
  }

  private renderLog(): void {
    const g = this.game;
    const entries = g.log.slice().reverse().slice(0, 120);
    let h = '';
    for (const e of entries) {
      h += `<div class="logline"><span class="logdate">Y${e.year} ${SEASONS[e.season].slice(0, 3)} ${e.day}:</span> <span style="color:var(--c${e.color})">${e.text}</span></div>`;
    }
    this.elSheetBody.innerHTML = h || '<i style="color:var(--c8)">Nothing has happened yet.</i>';
  }

  // ---- chronicle ----
  showChronicle(): void {
    const lines = this.game.buildChronicle();
    this.elChronicleText.textContent = lines.join('\n');
    this.elChronicle.classList.remove('hidden');
  }
}

type IKindItem = Game['items'][number];

function bar(v: number): string {
  const n = Math.round(v * 5);
  const full = '█'.repeat(n);
  const empty = '░'.repeat(5 - n);
  const col = v < 0.25 ? 12 : v < 0.5 ? 14 : 10;
  return `<span style="color:var(--c${col})">${full}${empty}</span>`;
}
function topSkills(d: Game['dwarves'][number]): string {
  const arr: string[] = [];
  d.skills.forEach((lvl, i) => { if (lvl >= 1) arr.push(`${SKILL_NAMES[i]} ${lvl}`); });
  arr.sort();
  return arr.length ? `<span style="color:var(--c11)">${arr.slice(0, 4).join(', ')}</span>` : '';
}
function jobWord(k: number): string {
  return ['digging', 'chopping', 'channeling', 'carving stairs', 'hauling', 'building', 'building', 'working', 'planting', 'harvesting', 'eating', 'drinking', 'sleeping', 'fighting', 'healing', 'gathering'][k] ?? 'working';
}

export { GROUPS };
