import { W, H, D } from '../shared/constants';

export const ZOOM_STEPS = [8, 12, 16, 24, 32];

export class Camera {
  cx = W / 2; // center tile x (float)
  cy = H / 2;
  z = 4;
  zoomIdx = 2; // -> 16px
  get cell(): number {
    return ZOOM_STEPS[this.zoomIdx];
  }
  viewW = 800;
  viewH = 600;

  setViewport(w: number, h: number): void {
    this.viewW = w;
    this.viewH = h;
    this.clamp();
  }
  cols(): number {
    return Math.ceil(this.viewW / this.cell) + 2;
  }
  rows(): number {
    return Math.ceil(this.viewH / this.cell) + 2;
  }
  panByPixels(dx: number, dy: number): void {
    this.cx -= dx / this.cell;
    this.cy -= dy / this.cell;
    this.clamp();
  }
  zoomTo(idx: number): boolean {
    idx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, idx));
    if (idx === this.zoomIdx) return false;
    this.zoomIdx = idx;
    this.clamp();
    return true;
  }
  zoomIn(): boolean {
    return this.zoomTo(this.zoomIdx + 1);
  }
  zoomOut(): boolean {
    return this.zoomTo(this.zoomIdx - 1);
  }
  setZ(z: number): void {
    this.z = Math.max(0, Math.min(D - 1, z));
  }
  clamp(): void {
    const halfC = this.viewW / this.cell / 2;
    const halfR = this.viewH / this.cell / 2;
    this.cx = Math.max(halfC, Math.min(W - halfC, this.cx));
    this.cy = Math.max(halfR, Math.min(H - halfR, this.cy));
    if (this.viewW / this.cell > W) this.cx = W / 2;
    if (this.viewH / this.cell > H) this.cy = H / 2;
  }
  // top-left tile (float) of the viewport in tile coords
  originX(): number {
    return this.cx - this.viewW / this.cell / 2;
  }
  originY(): number {
    return this.cy - this.viewH / this.cell / 2;
  }
  // screen px -> tile
  tileAt(px: number, py: number): { x: number; y: number } {
    return {
      x: Math.floor(this.originX() + px / this.cell),
      y: Math.floor(this.originY() + py / this.cell),
    };
  }
}
