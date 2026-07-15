import { CP437, PALETTE } from '../shared/constants';

// A CP437 glyph atlas rendered from a monospace font, then tinted into one
// canvas per palette colour. Rebuilt whenever cell size or DPR changes. All
// draws are drawImage blits with smoothing OFF — crisp, terminal-authentic.
export class Atlas {
  cell = 16;
  dpr = 1;
  px = 16; // device pixels per cell
  tinted: HTMLCanvasElement[] = [];
  private font = "'DejaVu Sans Mono','Menlo','Consolas','Courier New',monospace";

  build(cell: number, dpr: number): void {
    this.cell = cell;
    this.dpr = dpr;
    this.px = Math.round(cell * dpr);
    const size = this.px;
    // white base atlas: 16x16 grid
    const w = document.createElement('canvas');
    w.width = size * 16;
    w.height = size * 16;
    const g = w.getContext('2d')!;
    g.clearRect(0, 0, w.width, w.height);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // slightly bold + font size a touch under the cell for clean spacing
    g.font = `${Math.floor(size * 0.98)}px ${this.font}`;
    for (let i = 0; i < 256; i++) {
      const gx = (i % 16) * size;
      const gy = Math.floor(i / 16) * size;
      const ch = CP437[i];
      if (!ch || ch === ' ') continue;
      g.fillText(ch, gx + size / 2, gy + size / 2 + size * 0.04);
    }
    // tint one canvas per palette entry
    this.tinted = PALETTE.map((hex) => {
      const c = document.createElement('canvas');
      c.width = w.width;
      c.height = w.height;
      const cg = c.getContext('2d')!;
      cg.imageSmoothingEnabled = false;
      cg.drawImage(w, 0, 0);
      cg.globalCompositeOperation = 'source-in';
      cg.fillStyle = hex;
      cg.fillRect(0, 0, c.width, c.height);
      cg.globalCompositeOperation = 'source-over';
      return c;
    });
  }
}
