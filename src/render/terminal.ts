import { Camera } from './camera';
import { Atlas } from './atlas';
import { Game } from '../sim/game';
import { composeSlice } from './compose';
import { PALETTE, W, H, G as GLY, C } from '../shared/constants';
import { cellGlyph, cellFg, cellBg, cellFlags } from '../shared/pack';
import { CF } from '../shared/constants';

const FULL_BLOCK = GLY.WALL; // 0xDB — draw as a solid fill for crisp walls

export class Terminal {
  canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  atlas = new Atlas();
  cam: Camera;
  dpr = 1;

  constructor(canvas: HTMLCanvasElement, cam: Camera) {
    this.canvas = canvas;
    this.cam = cam;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.ctx.imageSmoothingEnabled = false;
    this.cam.setViewport(w, h);
    this.atlas.build(this.cam.cell, this.dpr);
  }

  onZoomChanged(): void {
    this.atlas.build(this.cam.cell, this.dpr);
  }

  private blink = false;
  render(game: Game): void {
    const ctx = this.ctx;
    const cell = this.cam.cell;
    const pc = Math.round(cell * this.dpr); // device px per cell
    this.blink = (game.tick % 30) < 15 || (performance.now() % 800) < 400;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = PALETTE[C.BLACK];
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    const ox = this.cam.originX();
    const oy = this.cam.originY();
    const startX = Math.max(0, Math.floor(ox));
    const startY = Math.max(0, Math.floor(oy));
    const endX = Math.min(W - 1, Math.ceil(ox + this.cam.viewW / cell));
    const endY = Math.min(H - 1, Math.ceil(oy + this.cam.viewH / cell));

    // dim underlayer (z-1) first
    if (this.cam.z - 1 >= 0) {
      const below = composeSlice(game, this.cam.z - 1, this.blink);
      this.drawSlice(ctx, below, ox, oy, pc, startX, startY, endX, endY, true);
    }
    const slice = composeSlice(game, this.cam.z, this.blink);
    this.drawSlice(ctx, slice, ox, oy, pc, startX, startY, endX, endY, false);

    // entities on top: dwarves, animals, invaders (current z)
    this.drawEntities(game, ctx, ox, oy, pc);
  }

  private drawSlice(
    ctx: CanvasRenderingContext2D,
    slice: Uint32Array,
    ox: number,
    oy: number,
    pc: number,
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    dim: boolean,
  ): void {
    const atlasPx = this.atlas.px;
    for (let y = sy; y <= ey; y++) {
      for (let x = sx; x <= ex; x++) {
        const c = slice[y * W + x];
        const glyph = cellGlyph(c);
        let fg = cellFg(c);
        const bg = cellBg(c);
        const flags = cellFlags(c);
        const px = Math.round((x - ox) * pc);
        const py = Math.round((y - oy) * pc);
        if (dim) {
          // draw as a darker version: only glyph, no bg, dim color
          if (glyph === 0x20) continue;
          const dimColor = dimPalette(fg);
          this.drawGlyphTinted(ctx, glyph, dimColor, px, py, pc, atlasPx, true);
          continue;
        }
        // background fill
        if (bg !== 0) {
          ctx.fillStyle = PALETTE[bg];
          ctx.fillRect(px, py, pc, pc);
        }
        if (glyph === 0x20) continue;
        if (glyph === FULL_BLOCK) {
          ctx.fillStyle = PALETTE[fg];
          ctx.fillRect(px, py, pc, pc);
          continue;
        }
        if (flags & CF.BLINK) {
          // designation marker already chosen in compose; draw bright
        }
        this.drawGlyphTinted(ctx, glyph, fg, px, py, pc, atlasPx, false);
      }
    }
  }

  private drawGlyphTinted(
    ctx: CanvasRenderingContext2D,
    glyph: number,
    color: number,
    px: number,
    py: number,
    pc: number,
    atlasPx: number,
    _dim: boolean,
  ): void {
    const atl = this.atlas.tinted[color];
    if (!atl) return;
    const gx = (glyph % 16) * atlasPx;
    const gy = Math.floor(glyph / 16) * atlasPx;
    ctx.drawImage(atl, gx, gy, atlasPx, atlasPx, px, py, pc, pc);
  }

  private drawEntities(game: Game, ctx: CanvasRenderingContext2D, ox: number, oy: number, pc: number): void {
    const atlasPx = this.atlas.px;
    const z = this.cam.z;
    const drawE = (x: number, y: number, glyph: number, color: number, bg = -1) => {
      const px = Math.round((x - ox) * pc);
      const py = Math.round((y - oy) * pc);
      if (bg >= 0) { ctx.fillStyle = PALETTE[bg]; ctx.fillRect(px, py, pc, pc); }
      this.drawGlyphTinted(ctx, glyph, color, px, py, pc, atlasPx, false);
    };
    for (const a of game.animals) {
      if (a.z !== z) continue;
      drawE(a.x, a.y, a.kind === 'cat' ? GLY.CAT : GLY.DOG, C.BROWN);
    }
    for (const inv of game.invaders) {
      if (inv.z !== z) continue;
      drawE(inv.x, inv.y, inv.glyph, inv.color);
    }
    for (const d of game.dwarves) {
      if (d.dead || d.z !== z) continue;
      let color: number = C.WHITE;
      if (d.isMilitary) color = C.LRED;
      else if (d.tantrum > 0) color = C.RED;
      else if (d.happiness < 30) color = C.MAGENTA;
      else if (d.mood) color = C.LMAGENTA;
      drawE(d.x, d.y, GLY.DWARF, color);
    }
  }
}

// Dim a palette color to ~35% by mapping bright->dark equivalents.
function dimPalette(fg: number): number {
  const map: Record<number, number> = {
    15: 8, 14: 6, 12: 4, 10: 2, 11: 3, 13: 5, 9: 1, 7: 8, 8: 0, 6: 0, 3: 0, 2: 0, 1: 0, 4: 0, 5: 0,
  };
  return map[fg] ?? 8;
}
