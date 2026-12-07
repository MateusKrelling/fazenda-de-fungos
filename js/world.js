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
    const trees = [];
    for (let x = 80; x < WORLD_W; x += 120) {
      trees.push({ x: x + (x % 3) * 14, y: 95 + (x % 2) * 35, r: 52 + (x % 3) * 10 });
      trees.push({ x: x + 30, y: WORLD_H - 95 - (x % 2) * 30, r: 54 + (x % 2) * 12 });
    }
    for (let y = 200; y < WORLD_H - 180; y += 130) {
      trees.push({ x: 110 + (y % 2) * 40, y, r: 55 });
      trees.push({ x: WORLD_W - 110 - (y % 2) * 40, y, r: 55 });
    }
    const extras = [
      [280, 420, 48], [260, 880, 50], [600, 380, 44], [1160, 390, 46],
      [1920, 480, 52], [1900, 920, 50], [820, 1080, 48], [1690, 1080, 46]
    ];
    for (const [x, y, r] of extras) trees.push({ x, y, r });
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

    this.canvas.addEventListener('click', (e) => {
      if (this.drag.moved) return;
      const pos = this.screenToWorld(e.clientX, e.clientY);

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
    });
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

    drawTerrainAndPaths(ctx, WORLD_W, WORLD_H, STATIONS);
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

    drawTrees(ctx, this.trees, now);
    drawParticlesAndTexts(ctx, this.particles, this.floatingTexts);
    drawFireflies(ctx, this.fireflies);

    ctx.restore();
  }
}
