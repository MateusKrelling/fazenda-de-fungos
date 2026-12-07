import { RECIPES, MUSHROOMS } from './data.js';
import { SPRITE_META, getLoadedImage, drawSprite } from './assets.js';

const SPRITE_BENCH = 'macerar-bancada-madeira';
const SPRITE_BOWL = 'macerar-tigela-pilao';
const SPRITE_PESTLE = 'macerar-mao-pilao';
const SPRITE_FLASK = 'macerar-frasco-vidro';

const AMBIENT_SPORES = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 29 + 17) % 390,
  y: (i * 23 + 11) % 135,
  size: i % 3 === 0 ? 3 : 2,
  speed: 6 + (i % 5) * 2.5,
  phase: i * 0.9
}));

function getRecipeColors(recipeId) {
  const rec = RECIPES[recipeId];
  if (!rec || !rec.ingredients) {
    return { primary: '#6bbf8e', accent: '#a8e6cf', glow: 'rgba(123, 224, 151, 0.45)' };
  }
  const keys = Object.keys(rec.ingredients);
  const mushColors = keys
    .map((k) => MUSHROOMS[k])
    .filter(Boolean);

  if (mushColors.length > 0) {
    const first = mushColors[0];
    const second = mushColors[1] || first;
    return {
      primary: first.capColor,
      accent: second.spotColor || first.spotColor,
      glow: first.glowColor || 'rgba(123, 224, 151, 0.45)'
    };
  }
  return { primary: '#6bbf8e', accent: '#e0b354', glow: 'rgba(224, 179, 84, 0.45)' };
}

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
    this.elapsed = 0;

    this._bindEvents();
  }

  _bindEvents() {
    const startHold = () => {
      if (!this.active) return;
      this.holding = true;
      this._nudge(5);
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
    this.elapsed = 0;

    // Pré-carrega os sprites pixel art do minigame
    getLoadedImage(SPRITE_BENCH);
    getLoadedImage(SPRITE_BOWL);
    getLoadedImage(SPRITE_PESTLE);
    getLoadedImage(SPRITE_FLASK);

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
    this._spawnDust(6);
    this._syncDom();

    if (this.progress >= 100) {
      const doneId = this.recipeId;
      this.close();
      if (this.onComplete) this.onComplete(doneId);
    }
  }

  _spawnDust(count) {
    const palette = getRecipeColors(this.recipeId);
    const colors = [palette.primary, palette.accent, '#e0b354', '#fff5dc'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: 185 + (Math.random() - 0.5) * 52,
        y: 108 + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 78,
        vy: -38 - Math.random() * 52,
        size: Math.random() < 0.45 ? 4 : 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.55 + Math.random() * 0.4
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
    this.elapsed += dt;

    if (this.holding) {
      this.pestlePhase += dt * 8.5;
      this.progress = Math.min(100, this.progress + dt * 12.5);
      if (Math.random() < 0.35) this._spawnDust(2);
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
      p.vy += 110 * dt;
      p.life -= dt;
      return p.life > 0;
    });
  }

  _drawBackground(ctx, w, h, now, palette) {
    // Parede quente de oficina de alquimia
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0, '#1b1412');
    wallGrad.addColorStop(0.65, '#2a1d17');
    wallGrad.addColorStop(1, '#1e1510');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Luz ambiente quente (lamparina / brilho da bancada)
    const glow = ctx.createRadialGradient(190, 96, 12, 190, 96, 175);
    glow.addColorStop(0, 'rgba(245, 196, 108, 0.22)');
    glow.addColorStop(0.55, 'rgba(196, 128, 62, 0.08)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Brilho sutil da cor da receita conforme progresso aumenta
    if (this.progress > 5) {
      const mixGlow = ctx.createRadialGradient(185, 112, 8, 185, 112, 95);
      mixGlow.addColorStop(0, palette.glow);
      mixGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.globalAlpha = 0.25 + (this.progress / 100) * 0.45;
      ctx.fillStyle = mixGlow;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Partículas sutis de esporos flutuando ao fundo
    const t = now / 1000;
    for (const s of AMBIENT_SPORES) {
      const sy = ((s.y - t * s.speed) % 135 + 135) % 135;
      const sx = s.x + Math.sin(t * 1.1 + s.phase) * 5;
      const alpha = 0.16 + 0.14 * Math.sin(t * 1.8 + s.phase);
      ctx.fillStyle = `rgba(245, 224, 158, ${alpha.toFixed(2)})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
    }
  }

  _drawBench(ctx, w, h) {
    const benchImg = getLoadedImage(SPRITE_BENCH);
    const benchY = 136;
    const benchH = h - benchY; // 64px

    if (benchImg) {
      ctx.drawImage(benchImg, 0, 0, 96, 32, 0, benchY, w, benchH);
    } else {
      // Fallback elegante de madeira
      ctx.fillStyle = '#4a3121';
      ctx.fillRect(0, benchY, w, benchH);
      ctx.fillStyle = '#5e3f2b';
      ctx.fillRect(0, benchY, w, 6);
      ctx.fillStyle = '#332015';
      ctx.fillRect(0, benchY + 6, w, 3);
    }
  }

  _drawFlask(ctx, now) {
    const flaskX = 316;
    const flaskY = 128;

    // Sombra suave na madeira
    ctx.fillStyle = 'rgba(12, 8, 5, 0.42)';
    ctx.beginPath();
    ctx.ellipse(flaskX, flaskY + 26, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawn = drawSprite(ctx, SPRITE_FLASK, flaskX, flaskY, 64, 64, now);
    if (!drawn) {
      // Fallback elegante do frasco
      ctx.fillStyle = 'rgba(130, 210, 195, 0.55)';
      ctx.fillRect(flaskX - 10, flaskY - 4, 20, 26);
      ctx.fillStyle = '#c9a06b';
      ctx.fillRect(flaskX - 5, flaskY - 12, 10, 8);
    }
  }

  _drawPaste(ctx, cx, cy, palette, now) {
    const mixRatio = this.progress / 100;

    // Base da pasta dentro da boca da tigela
    ctx.save();
    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Camada mais homogênea e luminosa conforme o progresso (0% -> 100%)
    ctx.globalAlpha = 0.25 + mixRatio * 0.65;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 1, 34 * (0.65 + mixRatio * 0.35), 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pedaços rústicos de cogumelo que diminuem conforme macera
    if (mixRatio < 0.85) {
      ctx.globalAlpha = 1 - mixRatio * 0.9;
      ctx.fillStyle = '#fff5dc';
      const chunks = [
        [-22, -2, 6, 4],
        [-8, 3, 5, 3],
        [10, -3, 6, 4],
        [20, 2, 5, 3],
        [0, -1, 4, 4]
      ];
      for (const [dx, dy, cw, ch] of chunks) {
        ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), cw, ch);
      }
    }

    // Brilho cintilante quando a pasta está bem macerada
    if (mixRatio > 0.35) {
      const pulse = 0.45 + 0.35 * Math.sin(now / 180);
      ctx.globalAlpha = (mixRatio - 0.35) * pulse;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(cx - 18), Math.round(cy - 3), 8, 2);
      ctx.fillRect(Math.round(cx + 8), Math.round(cy + 1), 6, 2);
    }
    ctx.restore();
  }

  _drawPestle(ctx, cx, cy) {
    const pestleImg = getLoadedImage(SPRITE_PESTLE);
    const swingX = Math.sin(this.pestlePhase) * 18;
    const poundY = Math.abs(Math.cos(this.pestlePhase)) * 18;
    const angle = swingX * 0.014 + 0.16;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(cx + swingX), Math.round(cy - poundY));
    ctx.rotate(angle);

    if (pestleImg) {
      // Escala 2x (32x48 -> 64x96), ancorado perto da ponta inferior do pilão
      ctx.drawImage(pestleImg, 0, 0, 32, 48, -32, -84, 64, 96);
    } else {
      // Fallback elegante
      ctx.fillStyle = '#8b6a48';
      ctx.beginPath();
      ctx.roundRect(-10, -76, 20, 84, 10);
      ctx.fill();
      ctx.fillStyle = '#a6825c';
      ctx.beginPath();
      ctx.arc(0, -74, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  render() {
    if (!this.active || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const now = typeof performance !== 'undefined' ? performance.now() : this.elapsed * 1000;
    const palette = getRecipeColors(this.recipeId);

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    // 1. Fundo aconchegante da oficina + esporos sutis
    this._drawBackground(ctx, w, h, now, palette);

    // 2. Bancada de madeira pixel art
    this._drawBench(ctx, w, h);

    // 3. Frasco de vidro animado apoiado na bancada
    this._drawFlask(ctx, now);

    // 4. Tigela + Pasta + Pilão em camadas realistas
    const bowlCx = 185;
    const bowlCy = 128;
    const bowlScale = 2;
    const bowlMeta = SPRITE_META[SPRITE_BOWL] || { w: 64, h: 48 };
    const bowlW = bowlMeta.w * bowlScale; // 128
    const bowlH = bowlMeta.h * bowlScale; // 96
    const bowlX = Math.round(bowlCx - bowlW / 2);
    const bowlY = Math.round(bowlCy - bowlH / 2);

    // 4a. Sombra de contato da tigela na bancada
    ctx.fillStyle = 'rgba(10, 6, 4, 0.5)';
    ctx.beginPath();
    ctx.ellipse(bowlCx, bowlY + bowlH - 6, 56, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const bowlImg = getLoadedImage(SPRITE_BOWL);

    if (bowlImg) {
      // 4b. Tigela completa (fundo + boca)
      ctx.drawImage(bowlImg, 0, 0, bowlMeta.w, bowlMeta.h, bowlX, bowlY, bowlW, bowlH);

      // 4c. Pasta de cogumelos dentro da boca da tigela
      this._drawPaste(ctx, bowlCx, bowlY + 34, palette, now);

      // 4d. Mão de pilão animada entrando na tigela
      this._drawPestle(ctx, bowlCx, bowlY + 38);

      // 4e. Recorte da parte inferior/frontal da tigela por cima da ponta do pilão
      const splitSy = 20;
      const frontSh = bowlMeta.h - splitSy;
      ctx.drawImage(
        bowlImg,
        0,
        splitSy,
        bowlMeta.w,
        frontSh,
        bowlX,
        bowlY + splitSy * bowlScale,
        bowlW,
        frontSh * bowlScale
      );
    } else {
      // Fallback elegante da tigela se o sprite ainda estiver carregando
      ctx.fillStyle = '#4f5a57';
      ctx.beginPath();
      ctx.ellipse(bowlCx, 118, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      this._drawPaste(ctx, bowlCx, 120, palette, now);
      this._drawPestle(ctx, bowlCx, 116);

      ctx.fillStyle = '#62706c';
      ctx.beginPath();
      ctx.moveTo(bowlCx - 62, 118);
      ctx.quadraticCurveTo(bowlCx - 52, 166, bowlCx, 166);
      ctx.quadraticCurveTo(bowlCx + 52, 166, bowlCx + 62, 118);
      ctx.quadraticCurveTo(bowlCx, 134, bowlCx - 62, 118);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Partículas pixel art de esporos/brilho saltando da tigela
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}
