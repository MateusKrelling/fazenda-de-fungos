import { MUSHROOMS } from './data.js';
import { getPlotProgress, isPlotReady, getActiveBuffMultipliers } from './state.js';

export const STATIONS = {
  home: { x: 140, y: 240 },
  alchemy: { x: 165, y: 365 },
  market: { x: 805, y: 215 },
  well: { x: 810, y: 360 }
};

export function getPlotRects() {
  const rects = [];
  const startX = 315;
  const startY = 195;
  const w = 96;
  const h = 64;
  const gapX = 18;
  const gapY = 16;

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

    this.width = 960;
    this.height = 460;
    this.plotRects = getPlotRects();
    this.hoveredPlot = -1;

    // Gnomo autônomo
    this.gnome = {
      x: 220,
      y: 280,
      targetX: 220,
      targetY: 280,
      facing: 1,
      walkPhase: 0,
      state: 'idle', // 'idle' | 'moving' | 'working' | 'dungeon'
      actionLabel: 'Passeando',
      workTimer: 0,
      idleTimer: 1.5,
      inWell: false
    };

    this.taskQueue = [];
    this.currentTask = null;
    this.floatingTexts = [];
    this.particles = [];

    // Vaga-lumes / esporos da floresta
    this.fireflies = Array.from({ length: 26 }, () => ({
      x: Math.random() * this.width,
      y: 40 + Math.random() * (this.height - 80),
      r: 1.3 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 10,
      phase: Math.random() * Math.PI * 2,
      hue: Math.random() > 0.4 ? '145, 235, 165' : '240, 206, 115'
    }));

    this._bindEvents();
  }

  _bindEvents() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.width / rect.width;
      const scaleY = this.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    };

    this.canvas.addEventListener('mousemove', (e) => {
      const pos = getPos(e);
      let found = -1;
      for (const r of this.plotRects) {
        if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
          found = r.index;
          break;
        }
      }
      this.hoveredPlot = found;
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoveredPlot = -1;
    });

    this.canvas.addEventListener('click', (e) => {
      const pos = getPos(e);
      for (const r of this.plotRects) {
        if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
          this.callbacks.onPlotClick(r.index);
          return;
        }
      }
      // Clique no poço abre aba do poço
      if (Math.hypot(pos.x - STATIONS.well.x, pos.y - STATIONS.well.y) < 55) {
        this.callbacks.onSwitchTab('dungeon');
        return;
      }
      // Clique na bancada de alquimia abre aba de alquimia
      if (Math.hypot(pos.x - STATIONS.alchemy.x, pos.y - STATIONS.alchemy.y) < 55) {
        this.callbacks.onSwitchTab('craft');
        return;
      }
      // Clique na barraca do mercado abre pedidos
      if (Math.hypot(pos.x - STATIONS.market.x, pos.y - STATIONS.market.y) < 55) {
        this.callbacks.onSwitchTab('orders');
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
        r: 2 + Math.random() * 2.5,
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
      if (f.x < 10) f.x = this.width - 10;
      if (f.x > this.width - 10) f.x = 10;
      if (f.y < 30) f.y = this.height - 40;
      if (f.y > this.height - 30) f.y = 40;
    }

    // Atualiza textos flutuantes e partículas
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

    // Se a masmorra está ativa, o gnomo fica no poço
    if (this.state.dungeon.active) {
      const well = STATIONS.well;
      const dist = Math.hypot(well.x - this.gnome.x, well.y - this.gnome.y);
      if (dist > 8) {
        this._moveGnomeToward(well.x, well.y, dt, 125 * speedMult);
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

    // Processa tarefa atual ou pega próxima da fila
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
          125 * speedMult
        );
        if (arrived) {
          this.gnome.state = 'working';
          this.gnome.workTimer = (this.currentTask.duration || 0.9) / speedMult;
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

    // Comportamento ocioso: passeia pela clareira
    this.gnome.idleTimer -= dt;
    const distIdle = Math.hypot(this.gnome.targetX - this.gnome.x, this.gnome.targetY - this.gnome.y);
    if (distIdle > 6) {
      this._moveGnomeToward(this.gnome.targetX, this.gnome.targetY, dt, 58 * speedMult);
      this.gnome.actionLabel = 'Passeando';
    } else {
      this.gnome.actionLabel = 'Cachimbo & Pausa';
      if (this.gnome.idleTimer <= 0) {
        this.gnome.idleTimer = 2.5 + Math.random() * 3.5;
        const spots = [
          { x: 220, y: 260 },
          { x: 255, y: 345 },
          { x: 675, y: 290 },
          { x: 465, y: 165 },
          { x: 485, y: 420 }
        ];
        const pick = spots[Math.floor(Math.random() * spots.length)];
        this.gnome.targetX = pick.x + (Math.random() - 0.5) * 30;
        this.gnome.targetY = pick.y + (Math.random() - 0.5) * 20;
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
    ctx.clearRect(0, 0, this.width, this.height);

    this._drawForestBackground(ctx, now);
    this._drawVillageHouse(ctx, now);
    this._drawAlchemyBench(ctx, now);
    this._drawMarketStall(ctx);
    this._drawDungeonWell(ctx, now);
    this._drawPlots(ctx, now);

    if (!this.gnome.inWell) {
      this._drawGnome(ctx, now);
    }

    this._drawParticlesAndTexts(ctx);
    this._drawFireflies(ctx);
  }

  _drawForestBackground(ctx, now) {
    // Céu / copa profunda da floresta secreta
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, '#0e1f17');
    bgGrad.addColorStop(0.32, '#162b1f');
    bgGrad.addColorStop(0.38, '#1b3120');
    bgGrad.addColorStop(1, '#142317');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Raios suaves de luz mágica
    ctx.save();
    const rayGrad = ctx.createLinearGradient(280, 0, 560, 420);
    rayGrad.addColorStop(0, 'rgba(224, 212, 152, 0.08)');
    rayGrad.addColorStop(1, 'rgba(224, 212, 152, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(240, 0);
    ctx.lineTo(440, 0);
    ctx.lineTo(660, 460);
    ctx.lineTo(380, 460);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Silhuetas de árvores ao fundo
    const trees = [40, 120, 230, 340, 470, 590, 710, 840, 920];
    for (let i = 0; i < trees.length; i++) {
      const tx = trees[i];
      const h = 115 + (i % 3) * 24;
      ctx.fillStyle = '#0f1c14';
      ctx.fillRect(tx - 10, 65, 20, 105);
      ctx.beginPath();
      ctx.arc(tx, 65, 42 + (i % 2) * 10, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#14281b' : '#183021';
      ctx.fill();
    }

    // Clareira central de grama/musgo
    ctx.beginPath();
    ctx.ellipse(480, 315, 435, 145, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#203824';
    ctx.fill();
    ctx.strokeStyle = 'rgba(134, 189, 138, 0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Caminhos de terra ligando as estações
    ctx.strokeStyle = 'rgba(92, 74, 52, 0.45)';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(STATIONS.home.x, STATIONS.home.y);
    ctx.lineTo(310, 290);
    ctx.moveTo(STATIONS.alchemy.x, STATIONS.alchemy.y);
    ctx.lineTo(320, 330);
    ctx.moveTo(645, 285);
    ctx.lineTo(STATIONS.market.x, STATIONS.market.y);
    ctx.moveTo(645, 320);
    ctx.lineTo(STATIONS.well.x, STATIONS.well.y);
    ctx.stroke();
  }

  _drawVillageHouse(ctx, now) {
    const x = STATIONS.home.x;
    const y = STATIONS.home.y - 36;

    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 36, 48, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base da casinha de cogumelo
    ctx.fillStyle = '#d9ccb2';
    ctx.beginPath();
    ctx.roundRect(x - 28, y - 4, 56, 40, 10);
    ctx.fill();

    // Porta de madeira
    ctx.fillStyle = '#6c482c';
    ctx.beginPath();
    ctx.roundRect(x - 10, y + 10, 20, 26, [10, 10, 2, 2]);
    ctx.fill();

    // Janelinha brilhando
    ctx.fillStyle = '#f2c86b';
    ctx.beginPath();
    ctx.arc(x + 17, y + 14, 5, 0, Math.PI * 2);
    ctx.fill();

    // Chaminé + fumacinha
    ctx.fillStyle = '#5e5045';
    ctx.fillRect(x + 20, y - 38, 10, 20);
    const puffY = ((now / 35) % 28);
    ctx.fillStyle = `rgba(220, 232, 224, ${0.38 - puffY / 80})`;
    ctx.beginPath();
    ctx.arc(x + 25 + Math.sin(now / 400) * 4, y - 44 - puffY, 5 + puffY * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Telhado de chapéu de cogumelo
    ctx.fillStyle = '#b9443a';
    ctx.beginPath();
    ctx.ellipse(x, y - 6, 48, 28, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    // Bolinhas brancas do telhado
    ctx.fillStyle = '#f5ebd6';
    for (const [dx, dy, r] of [[-22, -16, 5], [0, -24, 6], [20, -15, 4.5], [-8, -12, 3.5]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    this._drawStationLabel(ctx, x, y + 52, 'Aldeia dos Gnomos');
  }

  _drawAlchemyBench(ctx, now) {
    const { x, y } = STATIONS.alchemy;
    const isWorkingHere = this.currentTask?.type === 'craft' && this.gnome.state === 'working';

    // Mesa de madeira
    ctx.fillStyle = '#5c3f28';
    ctx.beginPath();
    ctx.roundRect(x - 42, y - 8, 84, 24, 6);
    ctx.fill();

    // Caldeirão
    ctx.fillStyle = '#252b2a';
    ctx.beginPath();
    ctx.arc(x - 10, y - 10, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isWorkingHere ? '#66e0c2' : '#439c88';
    ctx.beginPath();
    ctx.ellipse(x - 10, y - 18, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bolhas/vapor
    if (isWorkingHere || Math.sin(now / 600) > 0) {
      const bY = ((now / 28) % 22);
      ctx.fillStyle = 'rgba(130, 240, 210, 0.55)';
      ctx.beginPath();
      ctx.arc(x - 10 + Math.sin(now / 250) * 5, y - 24 - bY, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Frascos e cachimbo na mesa
    ctx.fillStyle = '#e0b354';
    ctx.fillRect(x + 14, y - 18, 8, 12);
    ctx.fillStyle = '#d96c5b';
    ctx.fillRect(x + 25, y - 15, 7, 9);

    this._drawStationLabel(ctx, x, y + 32, 'Alquimia & Chás');
  }

  _drawMarketStall(ctx) {
    const { x, y } = STATIONS.market;

    // Postes
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(x - 36, y - 34, 6, 46);
    ctx.fillRect(x + 30, y - 34, 6, 46);

    // Balcão
    ctx.fillStyle = '#7c5636';
    ctx.beginPath();
    ctx.roundRect(x - 40, y - 4, 80, 18, 5);
    ctx.fill();

    // Toldo listrado
    ctx.fillStyle = '#c98e3a';
    ctx.beginPath();
    ctx.roundRect(x - 44, y - 42, 88, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#f2e4c4';
    for (let i = -32; i <= 28; i += 20) {
      ctx.fillRect(x + i, y - 42, 10, 16);
    }

    this._drawStationLabel(ctx, x, y + 30, 'Mercado & Pedidos');
  }

  _drawDungeonWell(ctx, now) {
    const { x, y } = STATIONS.well;
    const active = this.state.dungeon.active;

    // Aura sombria quando em expedição
    if (active) {
      const pulse = 0.25 + Math.sin(now / 260) * 0.1;
      ctx.fillStyle = `rgba(92, 170, 185, ${pulse})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 52, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Base de pedra do poço
    ctx.fillStyle = '#535e5c';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 34, y - 14, 68, 22);

    // Abertura escura do poço
    ctx.fillStyle = '#0c1214';
    ctx.beginPath();
    ctx.ellipse(x, y - 14, 28, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7b8a87';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Estrutura de madeira + corda
    ctx.fillStyle = '#5a3d28';
    ctx.fillRect(x - 28, y - 50, 5, 36);
    ctx.fillRect(x + 23, y - 50, 5, 36);
    ctx.fillStyle = '#473020';
    ctx.beginPath();
    ctx.moveTo(x - 38, y - 46);
    ctx.lineTo(x, y - 64);
    ctx.lineTo(x + 38, y - 46);
    ctx.closePath();
    ctx.fill();

    // Corda descendo
    ctx.strokeStyle = '#c8b082';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 48);
    ctx.lineTo(x, y - 10);
    ctx.stroke();

    this._drawStationLabel(ctx, x, y + 36, active ? 'Poço (Em combate!)' : 'Poço da Masmorra');
  }

  _drawPlots(ctx, now) {
    for (const rect of this.plotRects) {
      const plot = this.state.plots[rect.index];
      const isHover = this.hoveredPlot === rect.index;
      const ready = isPlotReady(plot, now);
      const progress = getPlotProgress(plot, now);

      // Base do canteiro
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 11);

      if (!plot.unlocked) {
        ctx.fillStyle = 'rgba(20, 30, 22, 0.55)';
        ctx.fill();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = isHover ? '#e0b354' : 'rgba(173, 206, 175, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#a6b7a8';
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔒 Bloqueado', rect.cx, rect.cy + 4);
        ctx.restore();
        continue;
      }

      // Terra fofa
      ctx.fillStyle = isHover ? '#3b2c1e' : '#312418';
      ctx.fill();
      ctx.strokeStyle = ready
        ? '#7be097'
        : isHover
          ? '#e0b354'
          : 'rgba(166, 145, 110, 0.32)';
      ctx.lineWidth = ready || isHover ? 2.2 : 1.2;
      ctx.stroke();

      // Desenha cogumelo se plantado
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

          const scale = 0.35 + progress * 0.65;
          this._drawMushroomSprite(ctx, rect.cx, rect.cy + 10, scale, m);

          // Barra de progresso se ainda crescendo
          if (!ready) {
            const barW = rect.w - 20;
            const barX = rect.x + 10;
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
        ctx.fillStyle = 'rgba(205, 190, 162, 0.45)';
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

    // Caule
    ctx.fillStyle = '#efe6d2';
    ctx.beginPath();
    ctx.roundRect(-6, -18, 12, 20, 4);
    ctx.fill();

    // Chapéu
    ctx.fillStyle = m.capColor;
    ctx.beginPath();
    ctx.ellipse(0, -18, 18, 12, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    // Pintinhas
    ctx.fillStyle = m.spotColor;
    ctx.beginPath();
    ctx.arc(-6, -23, 2.3, 0, Math.PI * 2);
    ctx.arc(5, -24, 2.6, 0, Math.PI * 2);
    ctx.arc(0, -19, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawGnome(ctx, now) {
    const g = this.gnome;
    const bob = Math.abs(Math.sin(g.walkPhase)) * 3.5;

    ctx.save();
    ctx.translate(g.x, g.y - bob);

    // Sombra no chão
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 16 + bob, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Botinhas
    ctx.fillStyle = '#472f1d';
    ctx.beginPath();
    ctx.arc(-5, 13, 4, 0, Math.PI * 2);
    ctx.arc(5, 13, 4, 0, Math.PI * 2);
    ctx.fill();

    // Túnica verde-musgo
    ctx.fillStyle = '#3c7a4d';
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 16, 6);
    ctx.fill();

    // Cabeça
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(0, -10, 8, 0, Math.PI * 2);
    ctx.fill();

    // Barba branca
    ctx.fillStyle = '#f5f5f0';
    ctx.beginPath();
    ctx.moveTo(-7, -7);
    ctx.lineTo(7, -7);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();

    // Chapéu pontudo
    ctx.fillStyle = '#c84b3e';
    ctx.beginPath();
    ctx.moveTo(-11, -14);
    ctx.lineTo(11, -14);
    ctx.lineTo(g.facing * 2, -33);
    ctx.closePath();
    ctx.fill();

    // Fumacinha do cachimbo quando ocioso
    if (g.state === 'idle' && g.actionLabel === 'Cachimbo & Pausa') {
      const smokeY = (now / 40) % 16;
      ctx.fillStyle = `rgba(220, 235, 225, ${0.5 - smokeY / 35})`;
      ctx.beginPath();
      ctx.arc(g.facing * 11, -9 - smokeY, 2.5 + smokeY * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Etiqueta de ação acima do gnomo
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(g.actionLabel).width + 14;
    ctx.fillStyle = 'rgba(13, 21, 16, 0.84)';
    ctx.beginPath();
    ctx.roundRect(-textW / 2, -55, textW, 18, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 179, 84, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f6f2e6';
    ctx.textAlign = 'center';
    ctx.fillText(g.actionLabel, 0, -42);

    ctx.restore();
  }

  _drawStationLabel(ctx, x, y, text) {
    ctx.save();
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(12, 19, 14, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 10, w, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#dbe5dc';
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
      const alpha = 0.25 + (Math.sin(f.phase) + 1) * 0.28;
      ctx.fillStyle = `rgba(${f.hue}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
