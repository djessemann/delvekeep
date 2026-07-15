import { Camera } from '../render/camera';
import { Controls } from './controls';
import { Game } from '../sim/game';

interface P { x: number; y: number; sx: number; sy: number; moved: boolean; }

// One-finger drag = designate (when a tool is active) or pan (when inspecting).
// Two-finger drag = pan. Pinch = zoom. Long-press = inspect.
export class Gestures {
  private pointers = new Map<number, P>();
  private mode: 'none' | 'designate' | 'pan' | 'idlepan' = 'none';
  private startTile = { x: 0, y: 0 };
  private curTile = { x: 0, y: 0 };
  private pinchDist = 0;
  private longPressTimer = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private cam: Camera,
    private controls: Controls,
    private getGame: () => Game,
    private onZoom: () => void,
  ) {
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private local(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown = (e: PointerEvent): void => {
    this.canvas.setPointerCapture(e.pointerId);
    const l = this.local(e);
    this.pointers.set(e.pointerId, { x: l.x, y: l.y, sx: l.x, sy: l.y, moved: false });

    if (this.pointers.size === 2) {
      this.mode = 'pan';
      this.pinchDist = this.dist();
      this.controls.hidePreview();
      clearTimeout(this.longPressTimer);
      return;
    }
    if (this.pointers.size === 1) {
      const t = this.cam.tileAt(l.x, l.y);
      this.startTile = t; this.curTile = t;
      const tool = this.controls.activeTool;
      if (tool && tool !== 'inspect') {
        this.mode = 'designate';
        if (!this.controls.activeSingle) this.controls.showPreview(t.x, t.y, t.x, t.y);
      } else {
        this.mode = 'idlepan';
        // long-press to inspect
        clearTimeout(this.longPressTimer);
        this.longPressTimer = window.setTimeout(() => {
          const p = this.pointers.get(e.pointerId);
          if (p && !p.moved) { this.controls.inspectTile(t.x, t.y); this.mode = 'none'; }
        }, 400);
      }
    }
  };

  private onMove = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const l = this.local(e);
    const dx = l.x - p.x, dy = l.y - p.y;
    p.x = l.x; p.y = l.y;
    if (Math.abs(l.x - p.sx) > 8 || Math.abs(l.y - p.sy) > 8) p.moved = true;

    if (this.mode === 'pan' && this.pointers.size >= 2) {
      // average movement of the two pointers -> pan
      const pts = Array.from(this.pointers.values());
      // use this pointer's delta as pan contribution (halved since 2 fingers move)
      this.cam.panByPixels(dx / 2, dy / 2);
      // pinch zoom
      const nd = this.dist();
      if (this.pinchDist > 0) {
        const ratio = nd / this.pinchDist;
        if (ratio > 1.28) { if (this.cam.zoomIn()) this.onZoom(); this.pinchDist = nd; }
        else if (ratio < 0.78) { if (this.cam.zoomOut()) this.onZoom(); this.pinchDist = nd; }
      }
      void pts;
      return;
    }
    if (this.mode === 'designate') {
      const t = this.cam.tileAt(l.x, l.y);
      this.curTile = t;
      if (!this.controls.activeSingle) this.controls.showPreview(this.startTile.x, this.startTile.y, t.x, t.y);
      return;
    }
    if (this.mode === 'idlepan') {
      if (p.moved) { clearTimeout(this.longPressTimer); this.cam.panByPixels(dx, dy); }
      return;
    }
  };

  private onUp = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    clearTimeout(this.longPressTimer);
    const wasMode = this.mode;
    const moved = p?.moved ?? false;
    this.pointers.delete(e.pointerId);

    if (wasMode === 'designate' && this.pointers.size === 0) {
      const g = this.getGame();
      const tool = this.controls.activeTool!;
      if (this.controls.activeSingle) {
        const t = this.cam.tileAt(p ? p.x : 0, p ? p.y : 0);
        g.designate(tool, t.x, t.y, t.x, t.y, this.cam.z);
      } else {
        g.designate(tool, this.startTile.x, this.startTile.y, this.curTile.x, this.curTile.y, this.cam.z);
      }
      this.controls.hidePreview();
    } else if (wasMode === 'idlepan' && !moved && this.pointers.size === 0) {
      // a tap: inspect if inspect tool, else dismiss overlays
      const t = this.cam.tileAt(p ? p.x : 0, p ? p.y : 0);
      if (this.controls.activeTool === 'inspect') this.controls.inspectTile(t.x, t.y);
      else { this.controls.hideInspect(); }
    }

    if (this.pointers.size === 0) this.mode = 'none';
    else if (this.pointers.size === 1) { this.mode = 'idlepan'; this.pinchDist = 0; }
  };

  private dist(): number {
    const pts = Array.from(this.pointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
}
