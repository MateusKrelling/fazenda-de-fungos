import { DUNGEON_ENEMIES, MUSHROOMS, getItemMeta } from './data.js';
import { getGnomeDerivedStats, grantGnomeXp, addItem, addSeed, saveState } from './state.js';

export class DungeonController {
  constructor(state, callbacks) {
    this.state = state;
    this.callbacks = callbacks;
    this.canvas = document.getElementById('dungeon-canvas');
    this.ctx = this.canvas?.getContext('2d');
    this.viewer = document.getElementById('dungeon-viewer');

    this.projectiles = [];
    this.floats = [];
    this.turnTimer = 0;
    this.descentAnim = 0;
    this.rescueAnim = 0;
  }

  enter() {
    if (this.state.dungeon.active) return;
    const { hpMax } = getGnomeDerivedStats(this.state);
    this.state.gnomeHpMax = hpMax;
    if (this.state.gnomeHp <= 0) this.state.gnomeHp = Math.max(10, Math.round(hpMax * 0.25));

    const d = this.state.dungeon;
    d.active = true;
    d.floor = 1;
    d.attackCount = 0;
    d.potionsUsed = 0;
    d.lootGold = 0;
    d.lootXp = 0;
    d.lootItems = {};
    d.lootSeeds = {};
    d.log = ['Você desceu pela corda até o Andar 1 do Poço com seu cachimbo em mãos!'];

    this.projectiles = [];
    this.floats = [];
    this.turnTimer = 0.6;
    this.descentAnim = 1.0;
    this.rescueAnim = 0;

    this._spawnEnemyForFloor(1);
    this.viewer.classList.remove('hidden');
    this.syncViewerDom();
    saveState(this.state);
  }

  _spawnEnemyForFloor(floor) {
    const candidates = DUNGEON_ENEMIES.filter((e) => e.minFloor <= floor);
    const tpl = candidates[Math.floor(Math.random() * candidates.length)] || DUNGEON_ENEMIES[0];
    const scale = 1 + (floor - 1) * 0.24;
    this.state.dungeon.enemy = {
      name: tpl.name,
      emoji: tpl.emoji,
      hp: Math.round(tpl.baseHp * scale),
      hpMax: Math.round(tpl.baseHp * scale),
      atk: Math.round(tpl.baseAtk * (1 + (floor - 1) * 0.18)),
      xp: Math.round(tpl.xp * (1 + (floor - 1) * 0.22))
    };
  }

  rescueWithBucket() {
    if (!this.state.dungeon.active || this.rescueAnim > 0) return;
    this.rescueAnim = 1.1;
    this.state.dungeon.log.push('🪣 Um gnomo da aldeia baixou o balde e está te puxando com segurança!');
    this.syncViewerDom();
  }

  _finishExpedition(died) {
    const d = this.state.dungeon;
    const keepRatio = died ? 0.8 : 1.0;

    const finalGold = Math.floor(d.lootGold * keepRatio);
    this.state.gold += finalGold;

    for (const [id, qty] of Object.entries(d.lootItems)) {
      const kept = died ? Math.floor(qty * keepRatio) : qty;
      if (kept > 0) addItem(this.state, id, kept);
    }
    for (const [id, qty] of Object.entries(d.lootSeeds)) {
      const kept = died ? Math.floor(qty * keepRatio) : qty;
      if (kept > 0) addSeed(this.state, id, kept);
    }

    if (died) {
      const { hpMax } = getGnomeDerivedStats(this.state);
      this.state.gnomeHp = Math.max(1, Math.round(hpMax * 0.2));
      this.callbacks.onNotify(
        `💀 Você caiu no Andar ${d.floor}! Voltou à superfície perdendo 20% do loot (+${finalGold} 🪙). Fume seu cachimbo para recuperar vida!`
      );
    } else {
      this.callbacks.onNotify(
        `🪣 Resgatado no balde no Andar ${d.floor}! Manteve 100% do loot (+${finalGold} 🪙 e ${d.lootXp} XP)!`
      );
    }

    d.active = false;
    d.enemy = null;
    this.rescueAnim = 0;
    this.viewer.classList.add('hidden');
    saveState(this.state);
    this.callbacks.onRefresh();
  }

  update(dt, now) {
    if (!this.state.dungeon.active) return;

    // Atualiza projéteis e textos flutuantes
    this.projectiles = this.projectiles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });
    this.floats = this.floats.filter((f) => {
      f.y -= 28 * dt;
      f.life -= dt;
      return f.life > 0;
    });

    if (this.rescueAnim > 0) {
      this.rescueAnim -= dt;
      if (this.rescueAnim <= 0) {
        this._finishExpedition(false);
      }
      return;
    }

    if (this.descentAnim > 0) {
      this.descentAnim = Math.max(0, this.descentAnim - dt * 1.4);
      return;
    }

    const stats = getGnomeDerivedStats(this.state, now);
    this.turnTimer -= dt * stats.spd;
    if (this.turnTimer <= 0) {
      this.turnTimer = 1.05;
      this._combatTurn(stats);
      this.syncViewerDom();
    }
  }

  _combatTurn(stats) {
    const d = this.state.dungeon;
    const enemy = d.enemy;
    if (!enemy) return;

    const skills = this.state.gnomeSkills || {};
    d.attackCount += 1;

    // 1. Ataque do gnomo com o cachimbo
    let dmg = stats.atk;
    let isRing = false;
    if ((skills.anel_fumaca || 0) > 0 && d.attackCount % 3 === 0) {
      isRing = true;
      dmg = Math.round(dmg * (1 + skills.anel_fumaca * 0.35));
    }

    // Projétil saindo do cachimbo
    this.projectiles.push({
      x: 205,
      y: 145,
      vx: 310,
      vy: -8,
      color: isRing ? '#7ef5dc' : '#d7e6de',
      radius: isRing ? 12 : 6,
      ring: isRing,
      life: 0.72
    });

    enemy.hp = Math.max(0, enemy.hp - dmg);
    this.floats.push({ x: 485, y: 115, text: isRing ? `💨 -${dmg}!` : `-${dmg}`, color: isRing ? '#8bfce3' : '#fff0c2', life: 0.9 });

    // Brasa do Cachimbo (queimadura extra)
    if ((skills.brasa || 0) > 0 && enemy.hp > 0) {
      const burn = skills.brasa * 3;
      enemy.hp = Math.max(0, enemy.hp - burn);
      this.floats.push({ x: 515, y: 135, text: `🔥 -${burn}`, color: '#ff9c6e', life: 0.85 });
    }

    // Sopro de Esporos (roubo de vida)
    if ((skills.sopro_esporos || 0) > 0) {
      const heal = Math.max(1, Math.round(dmg * skills.sopro_esporos * 0.04));
      this.state.gnomeHp = Math.min(stats.hpMax, this.state.gnomeHp + heal);
      this.floats.push({ x: 175, y: 112, text: `+${heal} HP`, color: '#7be097', life: 0.8 });
    }

    // Inimigo derrotado -> ganha XP, moedas modestas e chance de semente rara
    if (enemy.hp <= 0) {
      this._onEnemyDefeated(enemy);
      return;
    }

    // 2. Contra-ataque da criatura das sombras
    const dodgeChance = (skills.nevoa || 0) * 0.06;
    if (Math.random() < dodgeChance) {
      this.floats.push({ x: 175, y: 120, text: '🌫️ Esquivou!', color: '#b7f5ec', life: 0.9 });
    } else {
      const taken = Math.max(1, enemy.atk - stats.def);
      this.state.gnomeHp = Math.max(0, this.state.gnomeHp - taken);
      this.floats.push({ x: 175, y: 120, text: `-${taken}`, color: '#ff8a8a', life: 0.9 });
    }

    // 3. Poção de cura automática quando HP <= 30%
    if (this.state.gnomeHp > 0 && this.state.gnomeHp <= stats.hpMax * 0.3) {
      if ((this.state.inventory.pocao_brilho || 0) > 0) {
        this.state.inventory.pocao_brilho -= 1;
        const healAmt = Math.round(stats.hpMax * 0.55);
        this.state.gnomeHp = Math.min(stats.hpMax, this.state.gnomeHp + healAmt);
        d.potionsUsed += 1;
        d.log.push(`🧪 HP baixo! Usou Poção de Brilho Vital (+${healAmt} HP).`);
        this.floats.push({ x: 175, y: 95, text: `🧪 +${healAmt} HP`, color: '#7be097', life: 1.1 });
      }
    }

    // 4. Morte -> volta à superfície perdendo 20% do loot
    if (this.state.gnomeHp <= 0) {
      this._finishExpedition(true);
    }
  }

  _onEnemyDefeated(enemy) {
    const d = this.state.dungeon;
    this.state.stats.dungeonWins += 1;
    if (d.floor > (d.maxFloorReached || 0)) d.maxFloorReached = d.floor;

    // Moedas modestas (foco em XP e sementes raras)
    const goldDrop = 4 + Math.floor(d.floor * 1.8) + Math.floor(Math.random() * 4);
    d.lootGold += goldDrop;
    d.lootXp += enemy.xp;

    const leveled = grantGnomeXp(this.state, enemy.xp);
    let extra = '';

    // Chance de item das sombras
    if (Math.random() < 0.48) {
      const itemId = d.floor >= 7 ? 'po_espectro' : d.floor >= 4 ? 'cristal_raiz' : 'orvalho_sombrio';
      d.lootItems[itemId] = (d.lootItems[itemId] || 0) + 1;
      extra += ` • +1 ${getItemMeta(itemId).emoji}`;
    }

    // Chance de semente rara
    if (Math.random() < 0.38) {
      const seedId = d.floor >= 7 ? 'sombra' : d.floor >= 4 ? 'dourado' : 'lunar';
      d.lootSeeds[seedId] = (d.lootSeeds[seedId] || 0) + 1;
      extra += ` • +1 🌱 ${MUSHROOMS[seedId].name}`;
    }

    d.log.push(`Andar ${d.floor}: derrotou ${enemy.name} (+${enemy.xp} XP, +${goldDrop} 🪙${extra}).`);
    if (leveled > 0) {
      d.log.push(`⭐ Subiu para o Nível ${this.state.gnomeLevel}! (+${leveled} Ponto de Habilidade)`);
    }

    // Desce para o próximo andar
    d.floor += 1;
    this.descentAnim = 0.85;
    this._spawnEnemyForFloor(d.floor);
    saveState(this.state);
  }

  syncViewerDom() {
    const d = this.state.dungeon;
    const stats = getGnomeDerivedStats(this.state);
    document.getElementById('dv-floor').textContent = d.floor;
    document.getElementById('dv-level').textContent = this.state.gnomeLevel;
    document.getElementById('dv-gnome-hp-text').textContent = `${Math.ceil(this.state.gnomeHp)}/${stats.hpMax} HP`;
    document.getElementById('dv-gnome-hp-bar').style.width = `${Math.max(0, Math.min(100, (this.state.gnomeHp / stats.hpMax) * 100))}%`;
    document.getElementById('dv-potions').textContent = this.state.inventory.pocao_brilho || 0;

    if (d.enemy) {
      document.getElementById('dv-enemy-name').textContent = `${d.enemy.emoji} ${d.enemy.name}`;
      document.getElementById('dv-enemy-hp-text').textContent = `${Math.ceil(d.enemy.hp)}/${d.enemy.hpMax} HP`;
      document.getElementById('dv-enemy-hp-bar').style.width = `${Math.max(0, Math.min(100, (d.enemy.hp / d.enemy.hpMax) * 100))}%`;
    }

    const seedCount = Object.values(d.lootSeeds).reduce((a, b) => a + b, 0);
    const itemCount = Object.values(d.lootItems).reduce((a, b) => a + b, 0);
    document.getElementById('dv-loot-summary').textContent =
      `Loot: ${d.lootGold} 🪙 • ${d.lootXp} XP • ${seedCount} 🌱 • ${itemCount} 📦`;

    document.getElementById('dv-log').innerHTML = d.log
      .slice(-5)
      .reverse()
      .map((l) => `<div>• ${l}</div>`)
      .join('');
  }

  render(now) {
    if (!this.state.dungeon.active || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const d = this.state.dungeon;

    // Fundo de pedra profunda do poço
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0c1317');
    grad.addColorStop(1, '#172226');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Tijolos de pedra do poço ao fundo
    ctx.strokeStyle = 'rgba(130, 155, 160, 0.1)';
    ctx.lineWidth = 1;
    const offsetY = this.descentAnim > 0 ? (1 - this.descentAnim) * 40 : 0;
    for (let y = (offsetY % 32) - 32; y < h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Chão de pedra do andar
    ctx.fillStyle = '#212d30';
    ctx.fillRect(0, 185, w, 45);

    // Corda do poço descendo do topo
    ctx.strokeStyle = '#bfa678';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(165, 0);
    ctx.lineTo(165, this.rescueAnim > 0 ? 130 * this.rescueAnim : 150);
    ctx.stroke();

    // Se está sendo resgatado no balde
    const gnomeY = this.rescueAnim > 0 ? 150 * this.rescueAnim : 162;

    // Gnomo com seu cachimbo-arma
    ctx.save();
    ctx.translate(165, gnomeY);
    if (this.rescueAnim > 0) {
      // Balde de madeira
      ctx.fillStyle = '#7c5533';
      ctx.beginPath();
      ctx.roundRect(-22, -4, 44, 28, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#3c7a4d';
    ctx.beginPath();
    ctx.roundRect(-12, -8, 24, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(0, -14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5f5f0';
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(8, -10);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c84b3e';
    ctx.beginPath();
    ctx.moveTo(-12, -18);
    ctx.lineTo(12, -18);
    ctx.lineTo(2, -40);
    ctx.closePath();
    ctx.fill();
    // Cachimbo-arma
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.lineTo(30, -14);
    ctx.stroke();
    ctx.fillStyle = '#eb7c36';
    ctx.beginPath();
    ctx.arc(32, -16, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Inimigo das sombras
    if (d.enemy && this.descentAnim <= 0.1) {
      const bob = Math.sin(now / 260) * 5;
      ctx.save();
      ctx.translate(495, 152 + bob);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 34 - bob, 32, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '48px serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.enemy.emoji, 0, 12);
      ctx.restore();
    }

    // Projéteis de fumaça/anéis do cachimbo
    for (const p of this.projectiles) {
      ctx.save();
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Textos flutuantes de dano/cura
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Banner de descida de andar
    if (this.descentAnim > 0) {
      ctx.fillStyle = 'rgba(10, 16, 18, 0.72)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f6e7c1';
      ctx.font = '700 22px "Fraunces", serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Descendo para o Andar ${d.floor}...`, w / 2, h / 2);
    }
  }
}
