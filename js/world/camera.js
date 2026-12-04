export class WorldCamera {
  constructor(worldW, worldH, initial = {}) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.x = initial.x ?? 840;
    this.y = initial.y ?? 820;
    this.zoom = initial.zoom ?? 0.92;
    this.minZoom = initial.minZoom ?? 0.5;
    this.maxZoom = initial.maxZoom ?? 1.45;
  }

  screenToWorld(sx, sy, viewW, viewH) {
    return {
      x: (sx - viewW / 2) / this.zoom + this.x,
      y: (sy - viewH / 2) / this.zoom + this.y
    };
  }

  focusOn(x, y) {
    this.x = x;
    this.y = y;
    this.clamp();
  }

  adjustZoom(delta) {
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom + delta));
    this.clamp();
  }

  clamp() {
    const padX = 220;
    const padY = 180;
    this.x = Math.min(this.worldW - padX, Math.max(padX, this.x));
    this.y = Math.min(this.worldH - padY, Math.max(padY, this.y));
  }
}
