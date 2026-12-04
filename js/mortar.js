import { RECIPES } from './data.js';

export class MortarController {
  constructor(onComplete) {
    this.onComplete = onComplete;
    this.modal = document.getElementById('mortar-modal');
    this.canvas = document.getElementById('mortar-canvas');
    this.ctx = this.canvas?.getContext('2d');
    this.progressBar = document.getElementById('mortar-progress-bar');
    this.pctText = document.getElementById('mortar-pct-text');
    this.recipeNameEl = document.getElementById('mortar-recipe-name');
    this.grindBtn = document.getElementById('btn-grind-mortar');

    this.active = false;
    this.recipeId = null;
    this.progress = 0; // 0..100
    this.holding = false;
    this.pestlePhase = 0;
    this.pestleImpulse = 0;
    this.particles = [];

    this._bindEvents();
  }

  _bindEvents() {
    const startHold = () => {
      if (!this.active) return;
      this.holding = true;
      this._nudge(4.5);
    };
    const stopHold = () => {
      this.holding = false;
    };

    this.grindBtn?.addEventListener('mousedown', startHold);
    this.grindBtn?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      startHold();
    });
    this.canvas?.addEventListener('mousedown', startHold);
    this.canvas?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      startHold();
    });

    window.addEventListener('mouseup', stopHold);
    window.addEventListener('touchend', stopHold);

    document.getElementById('btn-close-mortar')?.addEventListener('click', () => this.close());
  }

  open(recipeId) {
    const rec = RECIPES[recipeId];
    if (!rec) return;
    this.active = true;
    this.recipeId = recipeId;
    this.progress = 0;
    this.holding = false;
    this.pestlePhase = 0;
    this.pestleImpulse = 0;
    this.particles = [];

    this.recipeNameEl.textContent = `${rec.emoji} ${rec.name} — Macerando os cogumelos`;
    this._syncDom();
    this.modal.classList.remove('hidden');
  }

  close() {
    this.active = false;
    this.holding = false;
    this.recipeId = null;
    this.modal.classList.add('hidden');
  }

  _nudge(amount) {
    if (!this.active) return;
    this.progress = Math.min(100, this.progress + amount);
    this.pestleImpulse = 1;
    this._spawnDust(5);
    this._syncDom();

    if (this.progress >= 100) {
      const doneId = this.recipeId;
      this.close();
      if (this.onComplete) this.onComplete(doneId);
    }
  }

  _spawnDust(count) {
    const colors = ['#7be097', '#e0b354', '#d97a5b', '#a8e6cf'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: 195 + (Math.random() - 0.5) * 44,
        y: 122 + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 65,
        vy: -30 - Math.random() * 45,
        r: 2 + Math.random() * 2.6,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  _syncDom() {
    const p = Math.round(this.progress);
    this.progressBar.style.width = `${p}%`;
    this.pctText.textContent = `${p}% macerado`;
  }

  update(dt) {
    if (!this.active) return;

    if (this.holding) {
      this.pestlePhase += dt * 8.5;
      this.progress = Math.min(100, this.progress + dt * 18);
      if (Math.random() < 0.3) this._spawnDust(2);
      this._syncDom();

      if (this.progress >= 100) {
        const doneId = this.recipeId;
        this.close();
        if (this.onComplete) this.onComplete(doneId);
        return;
      }
    } else if (this.pestleImpulse > 0) {
      this.pestlePhase += dt * 15;
      this.pestleImpulse = Math.max(0, this.pestleImpulse - dt * 3.5);
    }

    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      p.life -= dt;
      return p.life > 0;
    });
  }

  render() {
    if (!this.active || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Bancada de madeira
    ctx.fillStyle = '#142018';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3a281a';
    ctx.fillRect(0, 156, w, 44);

    // Tigela do Almofariz (fundo)
    ctx.fillStyle = '#4f5a57';
    ctx.beginPath();
    ctx.ellipse(195, 118, 68, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mistura de cogumelos dentro (vai ficando mais triturada com o progresso)
    const mixRatio = this.progress / 100;
    ctx.fillStyle = mixRatio > 0.6 ? '#6bbf8e' : '#a85a46';
    ctx.beginPath();
    ctx.ellipse(195, 120, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pilão (animado girando e socando)
    const swingX = Math.sin(this.pestlePhase) * 20;
    const poundY = Math.abs(Math.cos(this.pestlePhase)) * 16;
    ctx.save();
    ctx.translate(195 + swingX, 116 - poundY);
    ctx.rotate(swingX * 0.015 + 0.18);
    ctx.fillStyle = '#8b6a48';
    ctx.beginPath();
    ctx.roundRect(-10, -78, 20, 86, 10);
    ctx.fill();
    ctx.fillStyle = '#a6825c';
    ctx.beginPath();
    ctx.arc(0, -76, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Frente do Almofariz de pedra
    ctx.fillStyle = '#62706c';
    ctx.beginPath();
    ctx.moveTo(127, 118);
    ctx.quadraticCurveTo(138, 168, 195, 168);
    ctx.quadraticCurveTo(252, 168, 263, 118);
    ctx.quadraticCurveTo(195, 136, 127, 118);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 235, 228, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Partículas de pó/esporos
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
