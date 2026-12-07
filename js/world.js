import { getActiveBuffMultipliers } from './state.js';
import { WorldCamera } from './world/camera.js';
import { NPC_HOUSES, NPC_FARMS, createInitialNpcs, updateNpcs } from './world/npcs.js';
import { updateGnomeTasks } from './world/tasks.js';
import {
  drawTerrainAndPaths,
  drawRiverAndBridges,
  drawVillagePlaza,
  drawNpcFarms,
  drawMushroomHouse,
  drawAlchemyBench,
  drawMarketStall,
  drawDungeonWell,
  drawPlayerPlots,
  drawGnomeCharacter,
  drawTrees,
  drawParticlesAndTexts,
  drawFireflies
} from './world/scenery.js';

export const WORLD_W = 2600;
export const WORLD_H = 1650;

export const STATIONS = {
  home: { x: 340, y: 690 },
  alchemy: { x: 390, y: 1030 },
  well: { x: 1320, y: 820 }, // Poço no centro da vila
  market: { x: 2240, y: 820 } // Mercado na fronteira da aldeia
};

export function getPlotRects() {
  const rects = [];
  const startX = 560;
  const startY = 700;
  const w = 104;
  const h = 68;
  const gapX = 18;
  const gapY = 18;

  for (let i = 0; i < 9; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = startX + col * (w + gapX);
    const y = startY + row * (h + gapY);
    rects.push({ index: i, x, y, w, h, cx: x + w / 2, cy: y + h / 2 });
  }
  return rects;
}

export class ForestWorld {
  constructor(canvas, state, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = state;
    this.callbacks = callbacks;

    this.plotRects = getPlotRects();
    this.hoveredPlot = -1;

    this.cam = new WorldCamera(WORLD_W, WORLD_H, { x: 840, y: 820, zoom: 0.92 });
    this.drag = { active: false, moved: false, startX: 0, startY: 0, camStartX: 0, camStartY: 0 };

    this.gnome = {
      x: 500,
      y: 820,
      targetX: 500,
      targetY: 820,
      facing: 1,
      walkPhase: 0,
      state: 'idle',
      actionLabel: 'Passeando',
      workTimer: 0,
      idleTimer: 1.5,
      inWell: false
    };

    this.npcs = createInitialNpcs();
    this.trees = this._generateTrees();
    this.fireflies = Array.from({ length: 65 }, () => ({
      x: 120 + Math.random() * (WORLD_W - 240),
      y: 120 + Math.random() * (WORLD_H - 240),
      r: 1.6 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 16,
      vy: (Math.random() - 0.5) * 12,
      phase: Math.random() * Math.PI * 2,
      hue: Math.random() > 0.4 ? '145, 235, 165' : '240, 206, 115'
    }));

    this.taskQueue = [];
    this.currentTask = null;
    this.floatingTexts = [];
    this.particles = [];

    this._resize();
    this._bindEvents();
  }

  _generateTrees() {
    let seed = 421337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const cx = 1320;
    const cy = 825;
    const trees = [];

    const isBlocked = (x, y, pad = 75) => {
      if (x < 30 || x > WORLD_W - 30 || y < 30 || y > WORLD_H - 30) return true;
      // Abertura natural no Portão da Fronteira (leste)
      if (x > 2240 && Math.abs(y - 820) < 135) return true;
      // Leito do rio
      if (Math.abs(x - 1695) < 55) return true;

      for (const st of Object.values(STATIONS)) {
        if (Math.hypot(x - st.x, y - st.y) < pad + 55) return true;
      }
      for (const h of NPC_HOUSES) {
        if (Math.hypot(x - h.x, y - h.y) < pad + 55) return true;
      }
      for (const farm of NPC_FARMS) {
        const fw = farm.cols * 78;
        const fh = farm.rows * 58;
        if (x > farm.x - pad && x < farm.x + fw + pad && y > farm.y - pad && y < farm.y + fh + pad) {
          return true;
        }
      }
      for (const r of this.plotRects) {
        if (x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) {
          return true;
        }
      }
      return false;
    };

    // 3 camadas radiais orgânicas ao redor da elipse da aldeia
    const layers = [
      { rx: 1170, ry: 670, count: 56, jitterR: 36, rMin: 46, rMax: 60 },
      { rx: 1265, ry: 745, count: 64, jitterR: 42, rMin: 50, rMax: 66 },
      { rx: 1365, ry: 825, count: 68, jitterR: 48, rMin: 52, rMax: 70 }
    ];

    for (const layer of layers) {
      const step = (Math.PI * 2) / layer.count;
      for (let i = 0; i < layer.count; i++) {
        const angle = i * step + (rand() - 0.5) * step * 0.55;
        const radialOffset = (rand() - 0.5) * 2 * layer.jitterR;
        const x = Math.round(cx + Math.cos(angle) * (layer.rx + radialOffset));
        const y = Math.round(cy + Math.sin(angle) * (layer.ry + radialOffset * 0.65));
        if (isBlocked(x, y, 72)) continue;
        const r = Math.round(layer.rMin + rand() * (layer.rMax - layer.rMin));
        trees.push({ x, y, r, kind: 'tree', variant: Math.floor(rand() * 4) });
      }
    }

    // Preenchimento denso nos 4 cantos fora da elipse
    const cornerZones = [
      [60, 420, 60, 280],
      [2180, 2540, 60, 280],
      [60, 420, 1370, 1590],
      [2180, 2540, 1370, 1590]
    ];
    for (const [xMin, xMax, yMin, yMax] of cornerZones) {
      for (let i = 0; i < 9; i++) {
        const x = Math.round(xMin + rand() * (xMax - xMin));
        const y = Math.round(yMin + rand() * (yMax - yMin));
        if (isBlocked(x, y, 65)) continue;
        const r = Math.round(50 + rand() * 18);
        trees.push({ x, y, r, kind: 'tree', variant: Math.floor(rand() * 4) });
      }
    }

    // Arbustos de esporos espalhados organicamente nas bordas da clareira
    const bushCount = 36;
    const bushStep = (Math.PI * 2) / bushCount;
    for (let i = 0; i < bushCount; i++) {
      const angle = i * bushStep + (rand() - 0.5) * bushStep * 0.7;
      const radialOffset = (rand() - 0.5) * 60;
      const x = Math.round(cx + Math.cos(angle) * (1090 + radialOffset));
      const y = Math.round(cy + Math.sin(angle) * (610 + radialOffset * 0.6));
      if (isBlocked(x, y, 52)) continue;
      const r = Math.round(22 + rand() * 8);
      trees.push({ x, y, r, kind: 'bush', variant: 0 });
    }

    // Ordenação por Y para profundidade natural
    trees.sort((a, b) => a.y - b.y);
    return trees;
  }

  _resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  screenToWorld(sx, sy) {
    return this.cam.screenToWorld(sx, sy, this.viewW, this.viewH);
  }

  focusOnGnome() {
    this.cam.focusOn(this.gnome.x, this.gnome.y);
  }

  adjustZoom(delta) {
    this.cam.adjustZoom(delta);
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());

    this.canvas.addEventListener('mousedown', (e) => {
      this.drag.active = true;
      this.drag.moved = false;
      this.drag.startX = e.clientX;
      this.drag.startY = e.clientY;
      this.drag.camStartX = this.cam.x;
      this.drag.camStartY = this.cam.y;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.drag.active) {
        const dx = e.clientX - this.drag.startX;
        const dy = e.clientY - this.drag.startY;
        if (Math.hypot(dx, dy) > 5) this.drag.moved = true;
        this.cam.x = this.drag.camStartX - dx / this.cam.zoom;
        this.cam.y = this.drag.camStartY - dy / this.cam.zoom;
        this.cam.clamp();
        return;
      }

      const pos = this.screenToWorld(e.clientX, e.clientY);
      let found = -1;
      for (const r of this.plotRects) {
        if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
          found = r.index;
          break;
        }
      }
      this.hoveredPlot = found;
    });

    window.addEventListener('mouseup', () => {
      this.drag.active = false;
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        this.adjustZoom(delta);
      },
      { passive: false }
    );

    const handlePointInteraction = (clientX, clientY) => {
      const pos = this.screenToWorld(clientX, clientY);

      for (const r of this.plotRects) {
        if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
          this.callbacks.onPlotClick(r.index);
          return;
        }
      }
      if (Math.hypot(pos.x - STATIONS.well.x, pos.y - STATIONS.well.y) < 62) {
        this.callbacks.onOpenMenu('dungeon');
        return;
      }
      if (Math.hypot(pos.x - STATIONS.alchemy.x, pos.y - STATIONS.alchemy.y) < 62) {
        this.callbacks.onOpenMenu('craft');
        return;
      }
      if (Math.hypot(pos.x - STATIONS.market.x, pos.y - STATIONS.market.y) < 62) {
        this.callbacks.onOpenMenu('orders');
      }
    };

    this.canvas.addEventListener('click', (e) => {
      if (this.drag.moved) return;
      handlePointInteraction(e.clientX, e.clientY);
    });

    const touchState = {
      mode: 'none',
      moved: false,
      startX: 0,
      startY: 0,
      camStartX: 0,
      camStartY: 0,
      pinchStartDist: 1,
      pinchStartZoom: this.cam.zoom
    };

    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        if (e.touches.length === 1) {
          const t = e.touches[0];
          touchState.mode = 'pan';
          touchState.moved = false;
          touchState.startX = t.clientX;
          touchState.startY = t.clientY;
          touchState.camStartX = this.cam.x;
          touchState.camStartY = this.cam.y;
        } else if (e.touches.length === 2) {
          const [t1, t2] = e.touches;
          touchState.mode = 'pinch';
          touchState.moved = true;
          touchState.pinchStartDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
          touchState.pinchStartZoom = this.cam.zoom;
        }
      },
      { passive: false }
    );

    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        if (touchState.mode === 'pan' && e.touches.length === 1) {
          const t = e.touches[0];
          const dx = t.clientX - touchState.startX;
          const dy = t.clientY - touchState.startY;
          if (Math.hypot(dx, dy) >= 8) touchState.moved = true;
          this.cam.x = touchState.camStartX - dx / this.cam.zoom;
          this.cam.y = touchState.camStartY - dy / this.cam.zoom;
          this.cam.clamp();
        } else if (touchState.mode === 'pinch' && e.touches.length === 2) {
          const [t1, t2] = e.touches;
          const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
          const nextZoom = touchState.pinchStartZoom * (dist / touchState.pinchStartDist);
          this.cam.zoom = Math.min(this.cam.maxZoom, Math.max(this.cam.minZoom, nextZoom));
          this.cam.clamp();
        }
      },
      { passive: false }
    );

    this.canvas.addEventListener(
      'touchend',
      (e) => {
        e.preventDefault();
        if (touchState.mode === 'pan' && !touchState.moved && e.touches.length === 0 && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          handlePointInteraction(t.clientX, t.clientY);
        }
        if (e.touches.length === 1) {
          const t = e.touches[0];
          touchState.mode = 'pan';
          touchState.moved = true;
          touchState.startX = t.clientX;
          touchState.startY = t.clientY;
          touchState.camStartX = this.cam.x;
          touchState.camStartY = this.cam.y;
        } else if (e.touches.length === 0) {
          touchState.mode = 'none';
        }
      },
      { passive: false }
    );

    this.canvas.addEventListener(
      'touchcancel',
      (e) => {
        e.preventDefault();
        touchState.mode = 'none';
        touchState.moved = false;
      },
      { passive: false }
    );
  }

  enqueueTask(task) {
    this.taskQueue.push(task);
  }

  getQueueLength() {
    return this.taskQueue.length + (this.currentTask ? 1 : 0);
  }

  flushPendingTasks() {
    const pending = [];
    if (this.currentTask) {
      pending.push(this.currentTask);
      this.currentTask = null;
    }
    while (this.taskQueue.length > 0) {
      pending.push(this.taskQueue.shift());
    }
    for (const task of pending) {
      if (typeof task.x === 'number' && typeof task.y === 'number') {
        this.gnome.x = task.x;
        this.gnome.y = task.y;
      }
      if (task.onComplete) task.onComplete();
    }
    if (pending.length > 0) {
      this.gnome.state = 'idle';
      this.gnome.actionLabel = 'Passeando';
    }
  }

  spawnFloatingText(x, y, text, color = '#f5e6b3') {
    this.floatingTexts.push({ x, y, text, color, life: 1.5, maxLife: 1.5 });
  }

  spawnBurst(x, y, color = '#7be097', count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 25 + Math.random() * 45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 15,
        r: 2.2 + Math.random() * 2.5,
        color,
        life: 0.7 + Math.random() * 0.4,
        maxLife: 1.1
      });
    }
  }

  update(dt, now) {
    const { speedMult } = getActiveBuffMultipliers(this.state, now);

    for (const f of this.fireflies) {
      f.phase += dt * 2.1;
      f.x += f.vx * dt;
      f.y += f.vy * dt + Math.sin(f.phase) * 5 * dt;
      if (f.x < 80) f.x = WORLD_W - 80;
      if (f.x > WORLD_W - 80) f.x = 80;
      if (f.y < 80) f.y = WORLD_H - 80;
      if (f.y > WORLD_H - 80) f.y = 80;
    }

    updateNpcs(this.npcs, dt);

    this.floatingTexts = this.floatingTexts.filter((t) => {
      t.y -= 26 * dt;
      t.life -= dt;
      return t.life > 0;
    });
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 65 * dt;
      p.life -= dt;
      return p.life > 0;
    });

    updateGnomeTasks(this, dt, speedMult, STATIONS);
  }

  render(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    ctx.fillStyle = '#0d1911';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    drawTerrainAndPaths(ctx, WORLD_W, WORLD_H, STATIONS, now);
    drawRiverAndBridges(ctx, WORLD_H, now);
    drawVillagePlaza(ctx, STATIONS.well, now);
    drawNpcFarms(ctx, NPC_FARMS, now);

    for (const h of NPC_HOUSES) {
      drawMushroomHouse(ctx, h.x, h.y, h.cap, h.name, now);
    }

    drawMushroomHouse(ctx, STATIONS.home.x, STATIONS.home.y, '#c4453a', 'Sua Casa', now);
    const isWorkingAlchemy = this.currentTask?.type === 'craft' && this.gnome.state === 'working';
    drawAlchemyBench(ctx, STATIONS.alchemy, isWorkingAlchemy, now);
    drawMarketStall(ctx, STATIONS.market, now);
    drawDungeonWell(ctx, STATIONS.well, this.state.dungeon.active, now);
    drawPlayerPlots(ctx, this.plotRects, this.state.plots, this.hoveredPlot, now);

    for (const npc of this.npcs) {
      drawGnomeCharacter(ctx, npc.x, npc.y, npc.facing, npc.phase, npc.hat, npc.tunic, npc.name, false, now);
    }

    if (!this.gnome.inWell) {
      drawGnomeCharacter(
        ctx,
        this.gnome.x,
        this.gnome.y,
        this.gnome.facing,
        this.gnome.walkPhase,
        '#c84b3e',
        '#3c7a4d',
        this.gnome.actionLabel,
        this.gnome.state === 'idle' && this.gnome.actionLabel === 'Cachimbo & Pausa',
        now,
        true
      );
    }

    const halfW = this.viewW / (2 * this.cam.zoom);
    const halfH = this.viewH / (2 * this.cam.zoom);
    const margin = 140;
    const viewBounds = {
      minX: this.cam.x - halfW - margin,
      maxX: this.cam.x + halfW + margin,
      minY: this.cam.y - halfH - margin,
      maxY: this.cam.y + halfH + margin
    };

    drawTrees(ctx, this.trees, now, viewBounds);
    drawParticlesAndTexts(ctx, this.particles, this.floatingTexts);
    drawFireflies(ctx, this.fireflies);

    ctx.restore();
  }
}
