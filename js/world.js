import { getActiveBuffMultipliers } from './state.js';
import { drawSprite, PET_SPRITES, CREATURE_SPRITES } from './assets.js';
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
  drawSingleTree,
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

const PET_WALK_BOUNDS = { minX: 300, maxX: 940, minY: 560, maxY: 1080 };

const MARKET_WAIT_SPOTS = [
  { x: STATIONS.market.x - 95, y: STATIONS.market.y + 55 },
  { x: STATIONS.market.x + 10, y: STATIONS.market.y + 72 },
  { x: STATIONS.market.x + 95, y: STATIONS.market.y + 52 },
  { x: STATIONS.market.x - 45, y: STATIONS.market.y - 68 }
];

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
    this.manualMode = false;
    this.keys = new Set();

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

    this.farmPets = [];
    this.orderVisitors = [];
    this.leavingVisitors = [];
    this._syncFarmPets();
    this._syncOrderVisitors();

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

  setManualMode(enabled) {
    this.manualMode = Boolean(enabled);
    if (!this.manualMode) {
      this.keys.clear();
    }
    this.callbacks?.onControlModeChange?.(this.manualMode);
  }

  _interactNearest() {
    if (this.gnome.inWell) return;

    let nearestPlot = null;
    let nearestDist = 78;
    for (const r of this.plotRects) {
      const d = Math.hypot(this.gnome.x - r.cx, this.gnome.y - r.cy);
      if (d < nearestDist) {
        nearestDist = d;
        nearestPlot = r;
      }
    }
    if (nearestPlot) {
      this.callbacks.onPlotClick(nearestPlot.index);
      return;
    }

    if (Math.hypot(this.gnome.x - STATIONS.well.x, this.gnome.y - STATIONS.well.y) < 95) {
      this.callbacks.onOpenMenu('dungeon');
      return;
    }
    if (Math.hypot(this.gnome.x - STATIONS.alchemy.x, this.gnome.y - STATIONS.alchemy.y) < 95) {
      this.callbacks.onOpenMenu('craft');
      return;
    }
    if (Math.hypot(this.gnome.x - STATIONS.market.x, this.gnome.y - STATIONS.market.y) < 95) {
      this.callbacks.onOpenMenu('orders');
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());

    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        this.keys.add(e.code);
        if (!this.manualMode) {
          this.setManualMode(true);
        }
        e.preventDefault();
        return;
      }

      if ((e.code === 'KeyE' || e.code === 'Space') && this.manualMode) {
        e.preventDefault();
        this._interactNearest();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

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
    this._updateFarmPets(dt);
    this._updateOrderVisitors(dt, now);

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

    if (this.manualMode) {
      let vx = 0;
      let vy = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) vx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) vx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) vy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) vy += 1;

      if ((vx !== 0 || vy !== 0) && !this.gnome.inWell) {
        const len = Math.hypot(vx, vy);
        const speed = 150 * speedMult;
        this.gnome.x = Math.max(40, Math.min(WORLD_W - 40, this.gnome.x + (vx / len) * speed * dt));
        this.gnome.y = Math.max(40, Math.min(WORLD_H - 40, this.gnome.y + (vy / len) * speed * dt));
        if (vx !== 0) this.gnome.facing = vx > 0 ? 1 : -1;
        this.gnome.walkPhase += dt * 9;
        this.gnome.state = 'walking';
        this.gnome.actionLabel = 'Explorando';
      } else {
        this.gnome.state = 'idle';
        this.gnome.actionLabel = 'Manual (WASD)';
      }

      const lerp = 1 - Math.exp(-7 * dt);
      this.cam.x += (this.gnome.x - this.cam.x) * lerp;
      this.cam.y += (this.gnome.y - this.cam.y) * lerp;
      this.cam.clamp();
    } else {
      updateGnomeTasks(this, dt, speedMult, STATIONS);
    }
  }

  _randomPetPoint() {
    const { minX, maxX, minY, maxY } = PET_WALK_BOUNDS;
    return {
      x: minX + Math.random() * (maxX - minX),
      y: minY + Math.random() * (maxY - minY)
    };
  }

  _syncFarmPets() {
    const pets = Array.isArray(this.state?.pets) ? this.state.pets : [];
    const existingById = new Map(this.farmPets.map((p) => [p.id, p]));
    const next = [];

    for (const pet of pets) {
      if (!pet || !pet.id) continue;
      const species = pet.speciesName || pet.species || 'Pet';
      const equipped = this.state.equippedPetId === pet.id;
      const existing = existingById.get(pet.id);
      if (existing) {
        existing.species = species;
        existing.emoji = pet.emoji || '🐾';
        existing.equipped = equipped;
        next.push(existing);
      } else {
        const start = this._randomPetPoint();
        next.push({
          id: pet.id,
          species,
          emoji: pet.emoji || '🐾',
          equipped,
          x: start.x,
          y: start.y,
          targetX: start.x,
          targetY: start.y,
          facing: Math.random() > 0.5 ? 1 : -1,
          walkPhase: Math.random() * Math.PI * 2,
          pauseTimer: 1 + Math.random() * 2.5,
          speed: 34 + Math.random() * 14,
          walking: false
        });
      }
    }

    this.farmPets = next;
  }

  _updateFarmPets(dt) {
    this._syncFarmPets();
    for (const pet of this.farmPets) {
      if (pet.pauseTimer > 0) {
        pet.pauseTimer -= dt;
        pet.walking = false;
        if (pet.pauseTimer <= 0) {
          const dest = this._randomPetPoint();
          pet.targetX = dest.x;
          pet.targetY = dest.y;
          pet.walking = true;
        }
        continue;
      }

      const dx = pet.targetX - pet.x;
      const dy = pet.targetY - pet.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        pet.x = pet.targetX;
        pet.y = pet.targetY;
        pet.walking = false;
        pet.pauseTimer = 2 + Math.random() * 3;
      } else {
        const step = Math.min(dist, pet.speed * dt);
        pet.x += (dx / dist) * step;
        pet.y += (dy / dist) * step;
        if (Math.abs(dx) > 0.5) pet.facing = dx >= 0 ? 1 : -1;
        pet.walkPhase += dt * 7;
        pet.walking = true;
      }
    }
  }

  _getOrderCreatureInfo(order) {
    const creature = order?.creature;
    if (typeof creature === 'string') {
      return { name: creature, emoji: '🛍️' };
    }
    return {
      name: creature?.name || 'Visitante',
      emoji: creature?.emoji || '🛍️'
    };
  }

  _getWaitSpot(slotIndex) {
    const idx = ((slotIndex % MARKET_WAIT_SPOTS.length) + MARKET_WAIT_SPOTS.length) % MARKET_WAIT_SPOTS.length;
    return MARKET_WAIT_SPOTS[idx];
  }

  _syncOrderVisitors(now = Date.now()) {
    const orders = Array.isArray(this.state?.orders) ? this.state.orders : [];
    const existingBySlot = new Map(this.orderVisitors.map((v) => [v.slotIndex, v]));
    const next = [];

    for (let slotIndex = 0; slotIndex < orders.length; slotIndex++) {
      const order = orders[slotIndex];
      if (!order || (order.waitingUntil && order.waitingUntil > now)) continue;

      const existing = existingBySlot.get(slotIndex);
      if (existing && existing.orderId === order.id) {
        next.push(existing);
      } else {
        const spot = this._getWaitSpot(slotIndex);
        const info = this._getOrderCreatureInfo(order);
        next.push({
          slotIndex,
          orderId: order.id || `slot_${slotIndex}`,
          creatureName: info.name,
          emoji: info.emoji,
          x: spot.x,
          y: spot.y,
          targetX: spot.x,
          targetY: spot.y,
          facing: spot.x < STATIONS.market.x ? 1 : -1,
          phase: Math.random() * Math.PI * 2,
          speed: 68,
          state: 'waiting'
        });
      }
    }

    this.orderVisitors = next;
  }

  onOrderDelivered(slotIndex, order) {
    const idx = this.orderVisitors.findIndex((v) => v.slotIndex === slotIndex);
    let visitor = null;
    if (idx !== -1) {
      [visitor] = this.orderVisitors.splice(idx, 1);
    } else if (order) {
      const spot = this._getWaitSpot(slotIndex);
      const info = this._getOrderCreatureInfo(order);
      visitor = {
        slotIndex,
        orderId: order.id || `slot_${slotIndex}`,
        creatureName: info.name,
        emoji: info.emoji,
        x: spot.x,
        y: spot.y,
        facing: 1,
        phase: Math.random() * Math.PI * 2
      };
    }

    if (!visitor) return;
    visitor.state = 'leaving';
    visitor.targetX = WORLD_W + 40;
    visitor.targetY = STATIONS.market.y;
    visitor.speed = 74;
    this.leavingVisitors.push(visitor);
  }

  onOrderArrived(slotIndex, order) {
    if (!order) return;
    this.orderVisitors = this.orderVisitors.filter((v) => v.slotIndex !== slotIndex);
    const spot = this._getWaitSpot(slotIndex);
    const info = this._getOrderCreatureInfo(order);
    this.orderVisitors.push({
      slotIndex,
      orderId: order.id || `slot_${slotIndex}`,
      creatureName: info.name,
      emoji: info.emoji,
      x: WORLD_W + 25,
      y: STATIONS.market.y,
      targetX: spot.x,
      targetY: spot.y,
      facing: -1,
      phase: Math.random() * Math.PI * 2,
      speed: 68,
      state: 'arriving'
    });
  }

  _updateOrderVisitors(dt, now) {
    this._syncOrderVisitors(now);

    for (const v of this.orderVisitors) {
      if (v.state === 'arriving') {
        const dx = v.targetX - v.x;
        const dy = v.targetY - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 5) {
          v.x = v.targetX;
          v.y = v.targetY;
          v.state = 'waiting';
          v.facing = v.x < STATIONS.market.x ? 1 : -1;
        } else {
          const step = Math.min(dist, v.speed * dt);
          v.x += (dx / dist) * step;
          v.y += (dy / dist) * step;
          if (Math.abs(dx) > 0.5) v.facing = dx >= 0 ? 1 : -1;
          v.phase += dt * 7;
        }
      } else {
        v.phase += dt * 2.4;
      }
    }

    this.leavingVisitors = this.leavingVisitors.filter((v) => {
      const dx = v.targetX - v.x;
      const dy = v.targetY - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1) {
        const step = Math.min(dist, v.speed * dt);
        v.x += (dx / dist) * step;
        v.y += (dy / dist) * step;
        if (Math.abs(dx) > 0.5) v.facing = dx >= 0 ? 1 : -1;
        v.phase += dt * 7.5;
      }
      return v.x < WORLD_W + 30;
    });
  }

  _drawSingleFarmPet(ctx, pet, now) {
    const bob = pet.walking
      ? Math.abs(Math.sin(pet.walkPhase)) * 3.5
      : Math.sin(now / 420 + pet.walkPhase) * 1.2;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(pet.x, pet.y + 3, 15, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const spriteId = PET_SPRITES[pet.species];
    const drawn = spriteId
      ? drawSprite(ctx, spriteId, pet.x, pet.y - 16 - bob, 42, 42, now, { flipX: pet.facing < 0 })
      : false;

    if (!drawn) {
      ctx.fillStyle = '#3b5d44';
      ctx.beginPath();
      ctx.arc(pet.x, pet.y - 16 - bob, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pet.emoji || '🐾', pet.x, pet.y - 16 - bob);
    }

    if (pet.equipped) {
      const label = `★ ${pet.species}`;
      ctx.font = '600 10px system-ui, sans-serif';
      const tw = ctx.measureText(label).width;
      const bx = pet.x - tw / 2 - 5;
      const by = pet.y - 48 - bob;
      ctx.fillStyle = 'rgba(14, 24, 18, 0.78)';
      ctx.fillRect(bx, by, tw + 10, 14);
      ctx.fillStyle = '#f5d76e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pet.x, by + 7.5);
    }

    ctx.restore();
  }

  _drawFarmPets(ctx, now) {
    for (const pet of this.farmPets) {
      this._drawSingleFarmPet(ctx, pet, now);
    }
  }

  _drawSingleOrderVisitor(ctx, v, now) {
    const moving = v.state === 'arriving' || v.state === 'leaving';
    const bob = moving ? Math.abs(Math.sin(v.phase)) * 3.5 : Math.sin(v.phase) * 1.4;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(v.x, v.y + 4, 18, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const spriteId = CREATURE_SPRITES[v.creatureName];
    const drawn = spriteId
      ? drawSprite(ctx, spriteId, v.x, v.y - 20 - bob, 56, 56, now, { flipX: v.facing < 0 })
      : false;

    if (!drawn) {
      ctx.fillStyle = '#4e3e63';
      ctx.beginPath();
      ctx.arc(v.x, v.y - 20 - bob, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(v.emoji || '🛍️', v.x, v.y - 20 - bob);
    }

    ctx.font = '600 10px system-ui, sans-serif';
    const tw = ctx.measureText(v.creatureName).width;
    const bw = tw + 12;
    const bh = 16;
    const bx = v.x - bw / 2;
    const by = v.y - 56 - bob;
    ctx.fillStyle = 'rgba(20, 28, 22, 0.82)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(245, 215, 110, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#f5e6b3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(v.creatureName, v.x, by + bh / 2 + 0.5);

    ctx.restore();
  }

  _drawOrderVisitors(ctx, now) {
    const all = [...this.orderVisitors, ...this.leavingVisitors].sort((a, b) => a.y - b.y);
    for (const v of all) {
      this._drawSingleOrderVisitor(ctx, v, now);
    }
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
    drawPlayerPlots(ctx, this.plotRects, this.state.plots, this.hoveredPlot, now);

    const halfW = this.viewW / (2 * this.cam.zoom);
    const halfH = this.viewH / (2 * this.cam.zoom);
    const margin = 140;
    const viewBounds = {
      minX: this.cam.x - halfW - margin,
      maxX: this.cam.x + halfW + margin,
      minY: this.cam.y - halfH - margin,
      maxY: this.cam.y + halfH + margin
    };

    const yItems = [];

    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      if (
        t.x < viewBounds.minX ||
        t.x > viewBounds.maxX ||
        t.y < viewBounds.minY ||
        t.y > viewBounds.maxY
      ) {
        continue;
      }
      yItems.push({ y: t.y, draw: () => drawSingleTree(ctx, t, i, now) });
    }

    for (const h of NPC_HOUSES) {
      yItems.push({ y: h.y, draw: () => drawMushroomHouse(ctx, h.x, h.y, h.cap, h.name, now) });
    }

    yItems.push({
      y: STATIONS.home.y,
      draw: () => drawMushroomHouse(ctx, STATIONS.home.x, STATIONS.home.y, '#c4453a', 'Sua Casa', now)
    });

    const isWorkingAlchemy = this.currentTask?.type === 'craft' && this.gnome.state === 'working';
    yItems.push({
      y: STATIONS.alchemy.y,
      draw: () => drawAlchemyBench(ctx, STATIONS.alchemy, isWorkingAlchemy, now)
    });

    yItems.push({
      y: STATIONS.market.y,
      draw: () => drawMarketStall(ctx, STATIONS.market, now)
    });

    yItems.push({
      y: STATIONS.well.y,
      draw: () => drawDungeonWell(ctx, STATIONS.well, this.state.dungeon.active, now)
    });

    for (const npc of this.npcs) {
      yItems.push({
        y: npc.y,
        draw: () =>
          drawGnomeCharacter(ctx, npc.x, npc.y, npc.facing, npc.phase, npc.hat, npc.tunic, npc.name, false, now)
      });
    }

    for (const pet of this.farmPets) {
      yItems.push({ y: pet.y, draw: () => this._drawSingleFarmPet(ctx, pet, now) });
    }

    for (const v of this.orderVisitors) {
      yItems.push({ y: v.y, draw: () => this._drawSingleOrderVisitor(ctx, v, now) });
    }
    for (const v of this.leavingVisitors) {
      yItems.push({ y: v.y, draw: () => this._drawSingleOrderVisitor(ctx, v, now) });
    }

    if (!this.gnome.inWell) {
      yItems.push({
        y: this.gnome.y,
        draw: () =>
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
          )
      });
    }

    yItems.sort((a, b) => a.y - b.y);
    for (const item of yItems) {
      item.draw();
    }

    drawParticlesAndTexts(ctx, this.particles, this.floatingTexts);
    drawFireflies(ctx, this.fireflies);

    ctx.restore();

    // Vinheta atmosférica estilo Don't Starve
    const cx = this.viewW / 2;
    const cy = this.viewH / 2;
    const innerR = Math.min(this.viewW, this.viewH) * 0.36;
    const outerR = Math.hypot(this.viewW, this.viewH) * 0.56;
    const vignette = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    vignette.addColorStop(0, 'rgba(12, 8, 4, 0)');
    vignette.addColorStop(0.65, 'rgba(18, 12, 6, 0.14)');
    vignette.addColorStop(1, 'rgba(10, 7, 4, 0.44)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }
}
