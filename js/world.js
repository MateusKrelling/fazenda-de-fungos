import { MUSHROOMS } from './data.js';
import { getPlotProgress, isPlotReady, getActiveBuffMultipliers } from './state.js';

export const WORLD_W = 2600;
export const WORLD_H = 1650;

export const STATIONS = {
  home: { x: 340, y: 690 },
  alchemy: { x: 390, y: 1030 },
  well: { x: 1320, y: 820 }, // Poço no centro da vila!
  market: { x: 2240, y: 820 } // Mercado na fronteira da aldeia!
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

const NPC_HOUSES = [
  { x: 1120, y: 310, cap: '#c98e3a', name: 'Casa do Vovô Bramble' },
  { x: 1820, y: 370, cap: '#4f9c8c', name: 'Cabana da Tia Lumi' },
  { x: 1780, y: 1270, cap: '#689954', name: 'Toca do Mestre Pipoca' },
  { x: 650, y: 290, cap: '#b86843', name: 'Estufa dos Anciões' },
  { x: 960, y: 1320, cap: '#5a7896', name: 'Abrigo do Orvalho' }
];

const NPC_FARMS = [
  {
    name: 'Horta do Vovô Bramble',
    x: 1260,
    y: 350,
    cols: 3,
    rows: 2,
    species: ['musgo', 'brilho', 'rubro']
  },
  {
    name: 'Jardim Lunar da Tia Lumi',
    x: 1860,
    y: 490,
    cols: 3,
    rows: 2,
    species: ['lunar', 'musgo', 'dourado']
  },
  {
    name: 'Canteiro do Mestre Pipoca',
    x: 1420,
    y: 1220,
    cols: 4,
    rows: 2,
    species: ['dourado', 'rubro', 'brilho']
  },
  {
    name: 'Plantação dos Anciões',
    x: 780,
    y: 260,
    cols: 3,
    rows: 2,
    species: ['sombra', 'lunar', 'musgo']
  }
];

export class ForestWorld {
  constructor(canvas, state, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = state;
    this.callbacks = callbacks;

    this.plotRects = getPlotRects();
    this.hoveredPlot = -1;

    // Câmera panorâmica
    this.cam = {
      x: 840,
      y: 820,
      zoom: 0.92,
      minZoom: 0.5,
      maxZoom: 1.45
    };
    this.drag = { active: false, moved: false, startX: 0, startY: 0, camStartX: 0, camStartY: 0 };

    // Gnomo do jogador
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

    // NPCs autônomos da aldeia
    this.npcs = [
      { name: 'Vovô Bramble', hat: '#c98e3a', tunic: '#4d6b3c', x: 1320, y: 420, tx: 1360, ty: 440, facing: 1, phase: 0, wait: 1.2, zone: { x: 1320, y: 420, r: 160 } },
      { name: 'Tia Lumi', hat: '#4f9c8c', tunic: '#3b666b', x: 1920, y: 540, tx: 1900, ty: 580, facing: -1, phase: 1, wait: 2.0, zone: { x: 1920, y: 540, r: 150 } },
      { name: 'Mestre Pipoca', hat: '#689954', tunic: '#6b5336', x: 1520, y: 1260, tx: 1480, ty: 1280, facing: 1, phase: 2, wait: 1.5, zone: { x: 1520, y: 1260, r: 170 } },
      { name: 'Guardião da Praça', hat: '#5a7896', tunic: '#3d5442', x: 1240, y: 860, tx: 1390, ty: 790, facing: 1, phase: 0.5, wait: 2.2, zone: { x: 1320, y: 820, r: 150 } }
    ];

    // Decoração fixa da floresta (árvores ao redor da clareira)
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
    // Borda superior e inferior
    for (let x = 80; x < WORLD_W; x += 120) {
      trees.push({ x: x + (x % 3) * 14, y: 95 + (x % 2) * 35, r: 52 + (x % 3) * 10 });
      trees.push({ x: x + 30, y: WORLD_H - 95 - (x % 2) * 30, r: 54 + (x % 2) * 12 });
    }
    // Borda esquerda e direita
    for (let y = 200; y < WORLD_H - 180; y += 130) {
      trees.push({ x: 110 + (y % 2) * 40, y, r: 55 });
      trees.push({ x: WORLD_W - 110 - (y % 2) * 40, y, r: 55 });
    }
    // Algumas árvores internas decorativas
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
    return {
      x: (sx - this.viewW / 2) / this.cam.zoom + this.cam.x,
      y: (sy - this.viewH / 2) / this.cam.zoom + this.cam.y
    };
  }

  focusOnGnome() {
    this.cam.x = this.gnome.x;
    this.cam.y = this.gnome.y;
    this._clampCamera();
  }

  adjustZoom(delta) {
    this.cam.zoom = Math.min(this.cam.maxZoom, Math.max(this.cam.minZoom, this.cam.zoom + delta));
    this._clampCamera();
  }

  _clampCamera() {
    const padX = 220;
    const padY = 180;
    this.cam.x = Math.min(WORLD_W - padX, Math.max(padX, this.cam.x));
    this.cam.y = Math.min(WORLD_H - padY, Math.max(padY, this.cam.y));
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
        this._clampCamera();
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

    // Atualiza vaga-lumes
    for (const f of this.fireflies) {
      f.phase += dt * 2.1;
      f.x += f.vx * dt;
      f.y += f.vy * dt + Math.sin(f.phase) * 5 * dt;
      if (f.x < 80) f.x = WORLD_W - 80;
      if (f.x > WORLD_W - 80) f.x = 80;
      if (f.y < 80) f.y = WORLD_H - 80;
      if (f.y > WORLD_H - 80) f.y = 80;
    }

    // Atualiza NPCs da aldeia
    for (const npc of this.npcs) {
      const dx = npc.tx - npc.x;
      const dy = npc.ty - npc.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const spd = 48;
        npc.x += (dx / dist) * spd * dt;
        npc.y += (dy / dist) * spd * dt;
        npc.facing = dx >= 0 ? 1 : -1;
        npc.phase += dt * 8;
      } else {
        npc.wait -= dt;
        if (npc.wait <= 0) {
          npc.wait = 1.8 + Math.random() * 3.2;
          const ang = Math.random() * Math.PI * 2;
          const rad = 30 + Math.random() * npc.zone.r;
          npc.tx = npc.zone.x + Math.cos(ang) * rad;
          npc.ty = npc.zone.y + Math.sin(ang) * rad;
        }
      }
    }

    // Textos e partículas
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

    // Gnomo do jogador na masmorra
    if (this.state.dungeon.active) {
      const well = STATIONS.well;
      const dist = Math.hypot(well.x - this.gnome.x, well.y - this.gnome.y);
      if (dist > 8) {
        this._moveGnomeToward(well.x, well.y, dt, 145 * speedMult);
        this.gnome.actionLabel = 'Indo ao Poço';
        this.gnome.inWell = false;
      } else {
        this.gnome.inWell = true;
        this.gnome.actionLabel = 'Explorando Poço';
      }
      return;
    } else {
      this.gnome.inWell = false;
    }

    // Fila de tarefas do jogador
    if (!this.currentTask && this.taskQueue.length > 0) {
      this.currentTask = this.taskQueue.shift();
      this.gnome.state = 'moving';
      this.gnome.targetX = this.currentTask.x;
      this.gnome.targetY = this.currentTask.y;
      this.gnome.actionLabel = this.currentTask.movingLabel || 'A caminho';
    }

    if (this.currentTask) {
      if (this.gnome.state === 'moving') {
        const arrived = this._moveGnomeToward(
          this.currentTask.x,
          this.currentTask.y,
          dt,
          145 * speedMult
        );
        if (arrived) {
          this.gnome.state = 'working';
          this.gnome.workTimer = (this.currentTask.duration || 0.85) / speedMult;
          this.gnome.actionLabel = this.currentTask.workingLabel || 'Trabalhando';
        }
      } else if (this.gnome.state === 'working') {
        this.gnome.workTimer -= dt;
        this.gnome.walkPhase += dt * 9;
        if (this.gnome.workTimer <= 0) {
          const doneTask = this.currentTask;
          this.currentTask = null;
          this.gnome.state = 'idle';
          this.gnome.actionLabel = 'Passeando';
          if (doneTask.onComplete) doneTask.onComplete();
        }
      }
      return;
    }

    // Ocioso: passeia pela sua fazenda
    this.gnome.idleTimer -= dt;
    const distIdle = Math.hypot(this.gnome.targetX - this.gnome.x, this.gnome.targetY - this.gnome.y);
    if (distIdle > 6) {
      this._moveGnomeToward(this.gnome.targetX, this.gnome.targetY, dt, 62 * speedMult);
      this.gnome.actionLabel = 'Passeando';
    } else {
      this.gnome.actionLabel = 'Cachimbo & Pausa';
      if (this.gnome.idleTimer <= 0) {
        this.gnome.idleTimer = 2.5 + Math.random() * 3.5;
        const spots = [
          { x: 510, y: 650 },
          { x: 530, y: 760 },
          { x: 960, y: 680 },
          { x: 740, y: 520 },
          { x: 750, y: 860 }
        ];
        const pick = spots[Math.floor(Math.random() * spots.length)];
        this.gnome.targetX = pick.x + (Math.random() - 0.5) * 35;
        this.gnome.targetY = pick.y + (Math.random() - 0.5) * 25;
      }
    }
  }

  _moveGnomeToward(tx, ty, dt, speed) {
    const dx = tx - this.gnome.x;
    const dy = ty - this.gnome.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= speed * dt + 2) {
      this.gnome.x = tx;
      this.gnome.y = ty;
      return true;
    }
    this.gnome.x += (dx / dist) * speed * dt;
    this.gnome.y += (dy / dist) * speed * dt;
    if (Math.abs(dx) > 1) this.gnome.facing = dx >= 0 ? 1 : -1;
    this.gnome.walkPhase += dt * 11;
    return false;
  }

  render(now) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    // Fundo florestal externo
    ctx.fillStyle = '#0d1911';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    this._drawTerrainAndPaths(ctx, now);
    this._drawRiverAndBridges(ctx, now);
    this._drawVillagePlaza(ctx, now);
    this._drawNpcFarms(ctx, now);

    // Casinhas de NPCs
    for (const h of NPC_HOUSES) {
      this._drawMushroomHouse(ctx, h.x, h.y, h.cap, h.name, now);
    }

    // Estações do jogador
    this._drawMushroomHouse(ctx, STATIONS.home.x, STATIONS.home.y, '#c4453a', 'Sua Casa', now);
    this._drawAlchemyBench(ctx, now);
    this._drawMarketStall(ctx);
    this._drawDungeonWell(ctx, now);
    this._drawPlayerPlots(ctx, now);

    // NPCs da aldeia
    for (const npc of this.npcs) {
      this._drawGnomeCharacter(ctx, npc.x, npc.y, npc.facing, npc.phase, npc.hat, npc.tunic, npc.name, false, now);
    }

    // Gnomo do jogador
    if (!this.gnome.inWell) {
      this._drawGnomeCharacter(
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

    this._drawTrees(ctx);
    this._drawParticlesAndTexts(ctx);
    this._drawFireflies(ctx);

    ctx.restore();
  }

  _drawTerrainAndPaths(ctx, now) {
    // Grama da floresta
    ctx.fillStyle = '#15271a';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Grande clareira da Aldeia dos Gnomos
    ctx.beginPath();
    ctx.ellipse(1320, 825, 1140, 640, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1d3422';
    ctx.fill();

    // Clareira destacada da Fazenda do Jogador
    ctx.beginPath();
    ctx.ellipse(660, 825, 390, 270, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#233d28';
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 179, 84, 0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Estradas de terra conectando toda a aldeia
    ctx.strokeStyle = 'rgba(104, 82, 56, 0.5)';
    ctx.lineWidth = 32;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Da fazenda do jogador até a Praça Central (Poço) e até o Mercado na fronteira
    ctx.moveTo(STATIONS.home.x, STATIONS.home.y + 20);
    ctx.lineTo(730, 820);
    ctx.lineTo(STATIONS.well.x, STATIONS.well.y);
    ctx.lineTo(STATIONS.market.x, STATIONS.market.y);
    // Para alquimia
    ctx.moveTo(STATIONS.alchemy.x, STATIONS.alchemy.y);
    ctx.lineTo(620, 880);
    // Da Praça Central para as casas e plantações dos NPCs
    ctx.moveTo(STATIONS.well.x, STATIONS.well.y);
    ctx.lineTo(1320, 440);
    ctx.moveTo(STATIONS.well.x, STATIONS.well.y);
    ctx.lineTo(1880, 560);
    ctx.moveTo(STATIONS.well.x, STATIONS.well.y);
    ctx.lineTo(1540, 1240);
    ctx.moveTo(STATIONS.well.x, STATIONS.well.y);
    ctx.lineTo(880, 360);
    ctx.moveTo(STATIONS.well.x, STATIONS.well.y);
    ctx.lineTo(990, 1280);
    ctx.stroke();

    // Arco / Portão de madeira na Fronteira da Aldeia (junto ao Mercado)
    ctx.save();
    ctx.fillStyle = '#5c3d24';
    ctx.fillRect(STATIONS.market.x + 88, STATIONS.market.y - 90, 14, 180);
    ctx.fillRect(STATIONS.market.x + 150, STATIONS.market.y - 90, 14, 180);
    ctx.fillStyle = '#754f30';
    ctx.beginPath();
    ctx.roundRect(STATIONS.market.x + 76, STATIONS.market.y - 105, 100, 22, 6);
    ctx.fill();
    this._drawStationLabel(ctx, STATIONS.market.x + 126, STATIONS.market.y - 116, 'Fronteira da Aldeia');
    ctx.restore();
  }

  _drawRiverAndBridges(ctx, now) {
    // Riacho mágico atravessando o leste da aldeia (entre a Praça e o Mercado)
    ctx.save();
    ctx.strokeStyle = '#265c66';
    ctx.lineWidth = 46;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(1700, 0);
    ctx.bezierCurveTo(1640, 420, 1740, 680, 1690, 940);
    ctx.bezierCurveTo(1650, 1220, 1760, 1440, 1700, WORLD_H);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 226, 232, 0.28)';
    ctx.lineWidth = 10;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = -(now / 35);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2 Pontes de madeira sobre o riacho
    for (const by of [820, 520]) {
      ctx.fillStyle = '#6e4c2e';
      ctx.beginPath();
      ctx.roundRect(1658, by - 26, 76, 52, 6);
      ctx.fill();
      ctx.strokeStyle = '#47301c';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawVillagePlaza(ctx, now) {
    const px = STATIONS.well.x;
    const py = STATIONS.well.y;

    // Piso circular ornamentado da Praça Central (dois anéis de pedra)
    ctx.fillStyle = 'rgba(116, 114, 102, 0.34)';
    ctx.beginPath();
    ctx.arc(px, py, 148, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 179, 84, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = 'rgba(146, 140, 122, 0.28)';
    ctx.beginPath();
    ctx.arc(px, py, 94, 0, Math.PI * 2);
    ctx.fill();

    // 4 Bancos de tronco ao redor da praça
    ctx.fillStyle = '#6c492c';
    ctx.beginPath();
    ctx.roundRect(px - 28, py - 122, 56, 12, 4);
    ctx.roundRect(px - 28, py + 110, 56, 12, 4);
    ctx.roundRect(px - 126, py - 26, 12, 52, 4);
    ctx.roundRect(px + 114, py - 26, 12, 52, 4);
    ctx.fill();

    // 4 Lanternas mágicas brilhando nos cantos da praça + flores
    const corners = [
      [-92, -92],
      [92, -92],
      [-92, 92],
      [92, 92]
    ];
    for (const [dx, dy] of corners) {
      const lx = px + dx;
      const ly = py + dy;
      const pulse = 0.24 + Math.sin(now / 320 + dx) * 0.08;
      ctx.fillStyle = `rgba(245, 200, 105, ${pulse})`;
      ctx.beginPath();
      ctx.arc(lx, ly, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4f3722';
      ctx.fillRect(lx - 3, ly - 10, 6, 18);
      ctx.fillStyle = '#ffe082';
      ctx.beginPath();
      ctx.arc(lx, ly - 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    this._drawStationLabel(ctx, px, py + 162, 'Praça Central da Aldeia');
  }

  _drawNpcFarms(ctx, now) {
    for (const farm of NPC_FARMS) {
      const w = 68;
      const h = 48;
      const gap = 10;

      for (let r = 0; r < farm.rows; r++) {
        for (let c = 0; c < farm.cols; c++) {
          const x = farm.x + c * (w + gap);
          const y = farm.y + r * (h + gap);
          ctx.fillStyle = '#2d2217';
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(155, 145, 115, 0.28)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          const spId = farm.species[(r * farm.cols + c) % farm.species.length];
          const m = MUSHROOMS[spId];
          if (m) {
            const sway = 0.72 + Math.sin(now / 900 + c + r) * 0.08;
            this._drawMushroomSprite(ctx, x + w / 2, y + h / 2 + 8, sway, m);
          }
        }
      }

      const labelX = farm.x + (farm.cols * (w + gap)) / 2 - 5;
      this._drawStationLabel(ctx, labelX, farm.y - 14, farm.name);
    }
  }

  _drawMushroomHouse(ctx, x, y, capColor, label, now) {
    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 34, 52, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base
    ctx.fillStyle = '#dcd0b6';
    ctx.beginPath();
    ctx.roundRect(x - 30, y - 6, 60, 42, 10);
    ctx.fill();

    // Porta
    ctx.fillStyle = '#6c482c';
    ctx.beginPath();
    ctx.roundRect(x - 10, y + 10, 20, 26, [10, 10, 2, 2]);
    ctx.fill();

    // Janela iluminada
    ctx.fillStyle = '#f5cc6c';
    ctx.beginPath();
    ctx.arc(x + 18, y + 14, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Chaminé + fumacinha
    ctx.fillStyle = '#5e5045';
    ctx.fillRect(x + 20, y - 40, 10, 20);
    const puffY = (now / 35 + x) % 28;
    ctx.fillStyle = `rgba(220, 232, 224, ${0.38 - puffY / 80})`;
    ctx.beginPath();
    ctx.arc(x + 25 + Math.sin(now / 400 + x) * 4, y - 46 - puffY, 5 + puffY * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Chapéu
    ctx.fillStyle = capColor;
    ctx.beginPath();
    ctx.ellipse(x, y - 8, 52, 30, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    // Bolinhas
    ctx.fillStyle = '#f5ebd6';
    for (const [dx, dy, r] of [[-24, -18, 5], [0, -26, 6], [22, -16, 4.5], [-8, -13, 3.5]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    this._drawStationLabel(ctx, x, y + 54, label);
  }

  _drawAlchemyBench(ctx, now) {
    const { x, y } = STATIONS.alchemy;
    const isWorkingHere = this.currentTask?.type === 'craft' && this.gnome.state === 'working';

    ctx.fillStyle = '#5c3f28';
    ctx.beginPath();
    ctx.roundRect(x - 44, y - 8, 88, 24, 6);
    ctx.fill();

    ctx.fillStyle = '#252b2a';
    ctx.beginPath();
    ctx.arc(x - 10, y - 10, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isWorkingHere ? '#66e0c2' : '#439c88';
    ctx.beginPath();
    ctx.ellipse(x - 10, y - 19, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isWorkingHere || Math.sin(now / 600) > 0) {
      const bY = (now / 28) % 24;
      ctx.fillStyle = 'rgba(130, 240, 210, 0.55)';
      ctx.beginPath();
      ctx.arc(x - 10 + Math.sin(now / 250) * 5, y - 25 - bY, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#e0b354';
    ctx.fillRect(x + 15, y - 18, 8, 12);
    ctx.fillStyle = '#d96c5b';
    ctx.fillRect(x + 26, y - 15, 7, 9);

    this._drawStationLabel(ctx, x, y + 34, 'Alquimia & Chás');
  }

  _drawMarketStall(ctx) {
    const { x, y } = STATIONS.market;
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(x - 38, y - 34, 6, 46);
    ctx.fillRect(x + 32, y - 34, 6, 46);

    ctx.fillStyle = '#7c5636';
    ctx.beginPath();
    ctx.roundRect(x - 42, y - 4, 84, 18, 5);
    ctx.fill();

    ctx.fillStyle = '#c98e3a';
    ctx.beginPath();
    ctx.roundRect(x - 46, y - 44, 92, 17, 6);
    ctx.fill();
    ctx.fillStyle = '#f2e4c4';
    for (let i = -34; i <= 28; i += 20) {
      ctx.fillRect(x + i, y - 44, 10, 17);
    }

    this._drawStationLabel(ctx, x, y + 32, 'Mercado & Pedidos');
  }

  _drawDungeonWell(ctx, now) {
    const { x, y } = STATIONS.well;
    const active = this.state.dungeon.active;

    if (active) {
      const pulse = 0.25 + Math.sin(now / 260) * 0.1;
      ctx.fillStyle = `rgba(92, 170, 185, ${pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 56, 28, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#535e5c';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 36, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 36, y - 14, 72, 22);

    ctx.fillStyle = '#0c1214';
    ctx.beginPath();
    ctx.ellipse(x, y - 14, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7b8a87';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#5a3d28';
    ctx.fillRect(x - 30, y - 52, 5, 38);
    ctx.fillRect(x + 25, y - 52, 5, 38);
    ctx.fillStyle = '#473020';
    ctx.beginPath();
    ctx.moveTo(x - 40, y - 48);
    ctx.lineTo(x, y - 66);
    ctx.lineTo(x + 40, y - 48);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#c8b082';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 50);
    ctx.lineTo(x, y - 10);
    ctx.stroke();

    this._drawStationLabel(ctx, x, y + 38, active ? 'Poço (Em combate!)' : 'Poço da Masmorra');
  }

  _drawPlayerPlots(ctx, now) {
    this._drawStationLabel(ctx, 735, 678, 'Sua Fazenda de Fungos');

    for (const rect of this.plotRects) {
      const plot = this.state.plots[rect.index];
      const isHover = this.hoveredPlot === rect.index;
      const ready = isPlotReady(plot, now);
      const progress = getPlotProgress(plot, now);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 11);

      if (!plot.unlocked) {
        ctx.fillStyle = 'rgba(20, 30, 22, 0.58)';
        ctx.fill();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = isHover ? '#e0b354' : 'rgba(173, 206, 175, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#a6b7a8';
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔒 Bloqueado', rect.cx, rect.cy + 4);
        ctx.restore();
        continue;
      }

      ctx.fillStyle = isHover ? '#3f2e1f' : '#332519';
      ctx.fill();
      ctx.strokeStyle = ready
        ? '#7be097'
        : isHover
          ? '#e0b354'
          : 'rgba(178, 155, 115, 0.38)';
      ctx.lineWidth = ready || isHover ? 2.4 : 1.3;
      ctx.stroke();

      if (plot.mushroomId) {
        const m = MUSHROOMS[plot.mushroomId];
        if (m) {
          if (ready) {
            const pulse = 0.22 + Math.sin(now / 280 + rect.index) * 0.1;
            ctx.fillStyle = m.glowColor;
            ctx.globalAlpha = 0.8 + pulse;
            ctx.beginPath();
            ctx.arc(rect.cx, rect.cy - 4, 24, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          const scale = 0.38 + progress * 0.65;
          this._drawMushroomSprite(ctx, rect.cx, rect.cy + 10, scale, m);

          if (!ready) {
            const barW = rect.w - 22;
            const barX = rect.x + 11;
            const barY = rect.y + rect.h - 11;
            ctx.fillStyle = 'rgba(10, 16, 12, 0.8)';
            ctx.beginPath();
            ctx.roundRect(barX, barY, barW, 5, 3);
            ctx.fill();
            ctx.fillStyle = '#6ec486';
            ctx.beginPath();
            ctx.roundRect(barX, barY, barW * progress, 5, 3);
            ctx.fill();
          } else {
            ctx.fillStyle = '#dfffe7';
            ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('✨ Pronto!', rect.cx, rect.y + 13);
          }
        }
      } else {
        ctx.fillStyle = 'rgba(215, 200, 172, 0.55)';
        ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(plot.pendingAction === 'plant' ? '⏳ Indo plantar' : '+ Plantar', rect.cx, rect.cy + 4);
      }
      ctx.restore();
    }
  }

  _drawMushroomSprite(ctx, x, y, scale, m) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#efe6d2';
    ctx.beginPath();
    ctx.roundRect(-6, -18, 12, 20, 4);
    ctx.fill();

    ctx.fillStyle = m.capColor;
    ctx.beginPath();
    ctx.ellipse(0, -18, 18, 12, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = m.spotColor;
    ctx.beginPath();
    ctx.arc(-6, -23, 2.3, 0, Math.PI * 2);
    ctx.arc(5, -24, 2.6, 0, Math.PI * 2);
    ctx.arc(0, -19, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawGnomeCharacter(ctx, x, y, facing, walkPhase, hatColor, tunicColor, label, smoking, now, isPlayer = false) {
    const bob = Math.abs(Math.sin(walkPhase)) * 3.2;

    ctx.save();
    ctx.translate(x, y - bob);

    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 16 + bob, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#472f1d';
    ctx.beginPath();
    ctx.arc(-5, 13, 4, 0, Math.PI * 2);
    ctx.arc(5, 13, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tunicColor;
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 16, 6);
    ctx.fill();

    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(0, -10, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5f5f0';
    ctx.beginPath();
    ctx.moveTo(-7, -7);
    ctx.lineTo(7, -7);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hatColor;
    ctx.beginPath();
    ctx.moveTo(-11, -14);
    ctx.lineTo(11, -14);
    ctx.lineTo(facing * 2, -33);
    ctx.closePath();
    ctx.fill();

    if (smoking) {
      const smokeY = (now / 40) % 16;
      ctx.fillStyle = `rgba(220, 235, 225, ${0.5 - smokeY / 35})`;
      ctx.beginPath();
      ctx.arc(facing * 11, -9 - smokeY, 2.5 + smokeY * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(label).width + 14;
    ctx.fillStyle = isPlayer ? 'rgba(13, 21, 16, 0.88)' : 'rgba(13, 21, 16, 0.68)';
    ctx.beginPath();
    ctx.roundRect(-textW / 2, -55, textW, 18, 9);
    ctx.fill();
    ctx.strokeStyle = isPlayer ? 'rgba(224, 179, 84, 0.55)' : 'rgba(173, 206, 175, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = isPlayer ? '#fff4d6' : '#d6e3d8';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, -42);

    ctx.restore();
  }

  _drawTrees(ctx) {
    for (const t of this.trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 34, t.r * 0.75, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3b291b';
      ctx.fillRect(t.x - 10, t.y - 6, 20, 42);

      ctx.fillStyle = '#14291b';
      ctx.beginPath();
      ctx.arc(t.x, t.y - 16, t.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b3824';
      ctx.beginPath();
      ctx.arc(t.x - 10, t.y - 24, t.r * 0.68, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawStationLabel(ctx, x, y, text) {
    ctx.save();
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(12, 19, 14, 0.8)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 10, w, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#e2ece3';
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 3);
    ctx.restore();
  }

  _drawParticlesAndTexts(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const t of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.fillStyle = '#0c130e';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  _drawFireflies(ctx) {
    for (const f of this.fireflies) {
      const alpha = 0.22 + (Math.sin(f.phase) + 1) * 0.28;
      ctx.fillStyle = `rgba(${f.hue}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
