import { DUNGEON_ENEMIES, MUSHROOMS, RECIPES, getItemMeta, rollPetEgg } from './data.js';
import { getGnomeDerivedStats, grantGnomeXp, settleExpedition, saveState } from './state.js';
import { drawSprite, ENEMY_SPRITES, ITEM_SPRITES, MUSHROOM_SPRITES, uiSpriteImg } from './assets.js';
import { html, raw } from './utils/html.js';
import {
  DEATH_LOOT_KEEP_RATIO,
  RESCUE_LOOT_KEEP_RATIO,
  DEATH_HP_RECOVERY_RATIO,
  AUTO_POTION_HP_THRESHOLD,
  SMALL_POTION_HEAL_RATIO,
  CHEST_EVERY_N_FLOORS,
  BOSS_EVERY_N_FLOORS,
  CHEST_LEGENDARY_RECIPE_CHANCE,
  CHEST_GOLD_MIN,
  CHEST_GOLD_MAX,
  CHEST_SEED_MIN,
  CHEST_SEED_MAX,
  PET_EGG_MIN_FLOOR,
  PET_EGG_FIRST_CHANCE,
  PET_EGG_REPEAT_CHANCE
} from './config.js';

const BOSS_NAMES = [
  { name: 'Senhor dos Esporos Sombrios', emoji: '👑' },
  { name: 'Aranha Ancestral do Poço', emoji: '🕷️' },
  { name: 'Espectro das Raízes Profundas', emoji: '👻' },
  { name: 'Golem de Pedra e Musgo', emoji: '🗿' }
];

const HEAL_POTIONS = [
  { id: 'pocao_brilho', healRatio: SMALL_POTION_HEAL_RATIO, name: 'Poção de Cura Pequena', emoji: '🧪' },
  { id: 'pocao_cura_media', healRatio: 0.55, name: 'Poção de Cura Média', emoji: '❤️‍🩹' }
];

export class DungeonController {
  constructor(state, callbacks, rng = Math.random) {
    this.state = state;
    this.callbacks = callbacks;
    this.rng = rng;
    this.canvas = document.getElementById('dungeon-canvas');
    this.ctx = this.canvas?.getContext('2d');
    this.viewer = document.getElementById('dungeon-viewer');

    this.gnome = { x: 65, y: 120, facing: 1, walkPhase: 0, hitFlash: 0 };
    this.exitPos = { x: 625, y: 120 };
    this.chest = null; // { x, y, opened } a cada CHEST_EVERY_N_FLOORS andares
    this.enemies = [];
    this.targetEnemy = null;
    this.totalEnemiesInFloor = 0;

    this.projectiles = [];
    this.floats = [];
    this.turnTimer = 0;
    this.descentAnim = 0;
    this.rescueAnim = 0;

    this.chestPopup = document.getElementById('dv-chest-popup');
    this.chestPopupTimer = null;
    if (this.chestPopup) {
      this.chestPopup.addEventListener('click', () => this._hideChestPopup());
    }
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
    d.monstersKilled = 0;
    d.bossesDefeated = 0;
    d.chestsOpened = 0;
    d.eggsFound = [];
    d.recipesFound = [];
    d.log = ['Você desceu ao Andar 1 do Poço! Explorando a câmara com seu cachimbo...'];

    this.projectiles = [];
    this.floats = [];
    this.turnTimer = 0.4;
    this.rescueAnim = 0;
    this._hideChestPopup();

    this._setupFloor(1);
    this.viewer.classList.remove('hidden');
    this.syncViewerDom();
    saveState(this.state);
  }

  _setupFloor(floor) {
    this.gnome.x = 62;
    this.gnome.y = 122;
    this.gnome.facing = 1;
    this.descentAnim = 0.9;
    this.enemies = [];
    this.targetEnemy = null;
    this.chest = floor % CHEST_EVERY_N_FLOORS === 0 ? { x: 555, y: 122, opened: false } : null;

    const isBossFloor = floor % BOSS_EVERY_N_FLOORS === 0;
    const minionCount = isBossFloor ? 6 : 9 + Math.floor(this.rng() * 4);
    const candidates = DUNGEON_ENEMIES.filter((e) => e.minFloor <= floor);
    const scale = 1 + (floor - 1) * 0.22;

    for (let i = 0; i < minionCount; i++) {
      const tpl = candidates[Math.floor(this.rng() * candidates.length)] || DUNGEON_ENEMIES[0];
      const col = i % 4;
      const row = Math.floor(i / 4);
      const ex = 165 + col * 100 + (this.rng() - 0.5) * 30;
      const ey = 62 + row * 56 + (this.rng() - 0.5) * 18;
      this.enemies.push({
        id: `en_${floor}_${i}`,
        name: tpl.name,
        emoji: tpl.emoji,
        isBoss: false,
        x: Math.min(515, Math.max(145, ex)),
        y: Math.min(192, Math.max(52, ey)),
        hp: Math.round(tpl.baseHp * scale * 1.44),
        hpMax: Math.round(tpl.baseHp * scale * 1.44),
        atk: Math.round(tpl.baseAtk * (1 + (floor - 1) * 0.16) * 1.32),
        xp: Math.max(1, Math.round(tpl.xp * (1 + (floor - 1) * 0.2) * 0.75)),
        hitFlash: 0
      });
    }

    if (isBossFloor) {
      const bossTpl = BOSS_NAMES[Math.floor((floor / BOSS_EVERY_N_FLOORS - 1) % BOSS_NAMES.length)];
      this.enemies.push({
        id: `boss_${floor}`,
        name: bossTpl.name,
        emoji: bossTpl.emoji,
        isBoss: true,
        x: 525,
        y: 122,
        hp: Math.round(115 * scale * 1.32),
        hpMax: Math.round(115 * scale * 1.32),
        atk: Math.round(14 * (1 + (floor - 1) * 0.17) * 1.26),
        xp: Math.max(1, Math.round(85 * (1 + (floor - 1) * 0.22) * 0.75)),
        hitFlash: 0
      });
      this.state.dungeon.log.push(`👑 Andar ${floor} (Chefe): 6 criaturas e ${bossTpl.name} aguardam!`);
    } else {
      this.state.dungeon.log.push(
        `🕳️ Andar ${floor}: ${minionCount} criaturas das sombras${this.chest ? ' e um 🧰 Baú do Tesouro!' : '.'}`
      );
    }

    this.totalEnemiesInFloor = this.enemies.length;
    this.state.dungeon.enemy = this.enemies[0] || null;
  }

  _pickNearestEnemy() {
    const minions = this.enemies.filter((e) => !e.isBoss);
    const pool = minions.length > 0 ? minions : this.enemies;
    if (pool.length === 0) return null;

    let best = pool[0];
    let bestDist = Math.hypot(best.x - this.gnome.x, best.y - this.gnome.y);
    for (const e of pool) {
      const dist = Math.hypot(e.x - this.gnome.x, e.y - this.gnome.y);
      if (dist < bestDist) {
        best = e;
        bestDist = dist;
      }
    }
    return best;
  }

  rescueWithBucket() {
    if (!this.state.dungeon.active || this.rescueAnim > 0) return;
    this.rescueAnim = 1.05;
    this.state.dungeon.log.push('🪣 Um gnomo da aldeia baixou o balde e está te puxando com segurança!');
    this.syncViewerDom();
  }

  _finishExpedition(died) {
    this._hideChestPopup();
    const keepRatio = died ? DEATH_LOOT_KEEP_RATIO : RESCUE_LOOT_KEEP_RATIO;
    const settled = settleExpedition(this.state, keepRatio);

    if (died) {
      const { hpMax } = getGnomeDerivedStats(this.state);
      this.state.gnomeHp = Math.max(1, Math.round(hpMax * DEATH_HP_RECOVERY_RATIO));
    }

    this.enemies = [];
    this.targetEnemy = null;
    this.rescueAnim = 0;
    this.viewer.classList.add('hidden');
    saveState(this.state);
    this.callbacks.onRefresh();

    if (typeof this.callbacks.onSummary === 'function') {
      this.callbacks.onSummary({ ...settled, died });
    } else if (died) {
      this.callbacks.onNotify(
        `💀 Você caiu no Andar ${settled.floor}! Voltou perdendo 20% do loot (+${settled.finalGold} 🪙). Fume seu cachimbo para recuperar vida!`
      );
    } else {
      this.callbacks.onNotify(
        `🪣 Resgatado no balde no Andar ${settled.floor}! Manteve 100% do loot (+${settled.finalGold} 🪙 e ${settled.lootXp} XP)!`
      );
    }
  }

  catchUpOffline(elapsedSec, now = Date.now()) {
    if (!this.state.dungeon.active || elapsedSec <= 0.1) return;
    const capped = Math.min(elapsedSec, 3600);
    const step = 0.25;
    let remaining = capped;
    while (remaining > 0 && this.state.dungeon.active) {
      const dt = Math.min(step, remaining);
      this.update(dt, now);
      remaining -= dt;
    }
    if (this.state.dungeon.active) {
      this.syncViewerDom();
    }
  }

  update(dt, now) {
    if (!this.state.dungeon.active) return;

    this.gnome.hitFlash = Math.max(0, (this.gnome.hitFlash || 0) - dt);
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    }

    this.projectiles = this.projectiles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        if (p.onImpact) p.onImpact();
        return false;
      }
      return true;
    });
    this.floats = this.floats.filter((f) => {
      f.y -= 26 * dt;
      f.life -= dt;
      return f.life > 0;
    });

    if (this.rescueAnim > 0) {
      this.rescueAnim -= dt;
      if (this.rescueAnim <= 0) this._finishExpedition(false);
      return;
    }

    if (this.descentAnim > 0) {
      this.descentAnim = Math.max(0, this.descentAnim - dt * 1.4);
      return;
    }

    const stats = getGnomeDerivedStats(this.state, now);

    // Se ainda há inimigos no andar, caminha até o mais próximo e luta
    if (this.enemies.length > 0) {
      if (!this.targetEnemy || this.targetEnemy.hp <= 0) {
        this.targetEnemy = this._pickNearestEnemy();
        this.state.dungeon.enemy = this.targetEnemy;
        this.syncViewerDom();
      }

      const target = this.targetEnemy;
      const dx = target.x - this.gnome.x;
      const dy = target.y - this.gnome.y;
      const dist = Math.hypot(dx, dy);
      const attackRange = target.isBoss ? 86 : 70;

      if (dist > attackRange) {
        const moveSpeed = 125 * stats.spd;
        this.gnome.x += (dx / dist) * moveSpeed * dt;
        this.gnome.y += (dy / dist) * moveSpeed * dt;
        this.gnome.facing = dx >= 0 ? 1 : -1;
        this.gnome.walkPhase += dt * 12;
      } else {
        this.gnome.facing = dx >= 0 ? 1 : -1;
        this.turnTimer -= dt * stats.spd;
        if (this.turnTimer <= 0) {
          this.turnTimer = 0.85;
          this._combatTurn(stats, target);
          this.syncViewerDom();
        }
      }
      return;
    }

    // Se o andar tem baú ainda fechado, caminha até o baú para abrir!
    if (this.chest && !this.chest.opened) {
      const cdx = this.chest.x - this.gnome.x;
      const cdy = this.chest.y - this.gnome.y;
      const cdist = Math.hypot(cdx, cdy);
      if (cdist > 16) {
        const moveSpeed = 145 * stats.spd;
        this.gnome.x += (cdx / cdist) * moveSpeed * dt;
        this.gnome.y += (cdy / cdist) * moveSpeed * dt;
        this.gnome.facing = cdx >= 0 ? 1 : -1;
        this.gnome.walkPhase += dt * 12;
      } else {
        this._openFloorChest();
        this.syncViewerDom();
      }
      return;
    }

    // Andar limpo -> caminha até a passagem/escada da direita para descer!
    const dx = this.exitPos.x - this.gnome.x;
    const dy = this.exitPos.y - this.gnome.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const moveSpeed = 145 * stats.spd;
      this.gnome.x += (dx / dist) * moveSpeed * dt;
      this.gnome.y += (dy / dist) * moveSpeed * dt;
      this.gnome.facing = dx >= 0 ? 1 : -1;
      this.gnome.walkPhase += dt * 12;
    } else {
      const d = this.state.dungeon;
      if (d.floor > (d.maxFloorReached || 0)) d.maxFloorReached = d.floor;
      d.floor += 1;
      this._setupFloor(d.floor);
      saveState(this.state);
      this.syncViewerDom();
    }
  }

  _hideChestPopup() {
    if (this.chestPopupTimer) {
      window.clearTimeout(this.chestPopupTimer);
      this.chestPopupTimer = null;
    }
    if (this.chestPopup) {
      this.chestPopup.classList.add('hidden');
    }
  }

  _showChestPopup({ floor, goldWon, seedId, seedQty, itemId, recipe }) {
    if (!this.chestPopup) return;
    if (this.chestPopupTimer) {
      window.clearTimeout(this.chestPopupTimer);
      this.chestPopupTimer = null;
    }

    const titleEl = document.getElementById('dv-chest-popup-title');
    const itemsEl = document.getElementById('dv-chest-popup-items');
    const barEl = document.getElementById('dv-chest-popup-timer-bar');

    if (titleEl) {
      titleEl.innerHTML = html`${raw(uiSpriteImg('fazenda-bau-tesouro', 20))} Baú do Andar ${floor}!`;
    }

    if (itemsEl) {
      const seedMeta = MUSHROOMS[seedId];
      const itemMeta = getItemMeta(itemId);
      const seedSprite = MUSHROOM_SPRITES[seedId] || 'ui-icone-canteiros';
      const itemSprite = ITEM_SPRITES[itemId] || 'fazenda-bau-tesouro';

      const chips = [
        html`<span class="chest-chip chest-chip-gold">${raw(uiSpriteImg('fazenda-ui-moeda-ouro', 16))} +${goldWon} Ouro</span>`,
        html`<span class="chest-chip">${raw(uiSpriteImg(seedSprite, 16))} +${seedQty} ${seedMeta.name}</span>`,
        html`<span class="chest-chip">${raw(uiSpriteImg(itemSprite, 16))} +1 ${itemMeta.name}</span>`
      ];

      if (recipe) {
        chips.push(
          html`<span class="chest-chip chest-chip-legendary">${raw(uiSpriteImg('pergaminho-receita', 16))} Receita: ${recipe.name}</span>`
        );
      }

      itemsEl.innerHTML = chips.join('');
    }

    if (barEl) {
      barEl.style.animation = 'none';
      void barEl.offsetWidth;
      barEl.style.animation = 'chestPopupCountdown 5s linear forwards';
    }

    this.chestPopup.classList.remove('hidden');
    this.chestPopupTimer = setTimeout(() => {
      this._hideChestPopup();
    }, 5000);
  }

  _openFloorChest() {
    if (!this.chest || this.chest.opened) return;
    this.chest.opened = true;
    const d = this.state.dungeon;
    d.chestsOpened = (d.chestsOpened || 0) + 1;

    const baseGold = CHEST_GOLD_MIN + Math.floor(this.rng() * (CHEST_GOLD_MAX - CHEST_GOLD_MIN + 1));
    const goldWon = Math.round(baseGold * (1 + (d.floor - 1) * 0.15));
    const seedQty = CHEST_SEED_MIN + Math.floor(this.rng() * (CHEST_SEED_MAX - CHEST_SEED_MIN + 1));
    const seedId = d.floor >= 9 ? 'sombra' : d.floor >= 6 ? 'dourado' : 'lunar';
    const itemId = d.floor >= 9 ? 'po_espectro' : d.floor >= 6 ? 'cristal_raiz' : 'orvalho_sombrio';

    d.lootGold += goldWon;
    d.lootSeeds[seedId] = (d.lootSeeds[seedId] || 0) + seedQty;
    d.lootItems[itemId] = (d.lootItems[itemId] || 0) + 1;

    this.floats.push({ x: this.chest.x, y: this.chest.y - 24, text: `+${goldWon} 🪙`, color: '#ffe58f', life: 1.2 });
    this.floats.push({ x: this.chest.x, y: this.chest.y - 42, text: `+${seedQty} 🌱`, color: '#7be097', life: 1.2 });

    let recipeMsg = '';
    let foundRecipe = null;
    const lockedLegendaries = Object.values(RECIPES).filter(
      (r) => r.unlockType === 'chest' && !(this.state.unlockedRecipes || []).includes(r.id)
    );
    if (lockedLegendaries.length > 0 && this.rng() < CHEST_LEGENDARY_RECIPE_CHANCE) {
      foundRecipe = lockedLegendaries[Math.floor(this.rng() * lockedLegendaries.length)];
      this.state.unlockedRecipes.push(foundRecipe.id);
      d.recipesFound = Array.isArray(d.recipesFound) ? d.recipesFound : [];
      d.recipesFound.push(foundRecipe.id);
      recipeMsg = ` • 📜 Receita Lendária: ${foundRecipe.name}!`;
      this.floats.push({ x: this.chest.x, y: this.chest.y - 60, text: `📜 ${foundRecipe.name}!`, color: '#f5d76e', life: 1.5 });
    }

    this._showChestPopup({
      floor: d.floor,
      goldWon,
      seedId,
      seedQty,
      itemId,
      recipe: foundRecipe
    });

    d.log.push(
      `🧰 Baú do Andar ${d.floor}: +${goldWon} 🪙, +${seedQty} 🌱 ${MUSHROOMS[seedId].name} e +1 ${getItemMeta(itemId).emoji}${recipeMsg}`
    );
  }

  _combatTurn(stats, enemy) {
    const d = this.state.dungeon;
    const skills = this.state.gnomeSkills || {};
    d.attackCount += 1;

    let dmg = stats.atk;
    let isRing = false;
    if ((skills.anel_fumaca || 0) > 0 && d.attackCount % 3 === 0) {
      isRing = true;
      dmg = Math.round(dmg * (1 + skills.anel_fumaca * 0.35));
    }

    const dx = enemy.x - this.gnome.x;
    const dy = enemy.y - this.gnome.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const projSpeed = 640;
    const flightTime = Math.min(0.14, dist / projSpeed);

    enemy.hp = Math.max(0, enemy.hp - dmg);
    let burn = 0;
    if ((skills.brasa || 0) > 0 && enemy.hp > 0) {
      burn = skills.brasa * 3;
      enemy.hp = Math.max(0, enemy.hp - burn);
    }

    this.projectiles.push({
      x: this.gnome.x + this.gnome.facing * 14,
      y: this.gnome.y - 10,
      vx: (dx / dist) * projSpeed,
      vy: (dy / dist) * projSpeed,
      color: isRing ? '#7ef5dc' : '#dcebe3',
      radius: isRing ? 10 : 5,
      ring: isRing,
      life: flightTime,
      onImpact: () => {
        enemy.hitFlash = 0.12;
        this.floats.push({
          x: enemy.x,
          y: enemy.y - 24,
          text: isRing ? `💨 -${dmg}!` : `-${dmg}`,
          color: isRing ? '#8bfce3' : '#fff0c2',
          life: 0.85
        });
        if (burn > 0) {
          this.floats.push({ x: enemy.x + 16, y: enemy.y - 12, text: `🔥 -${burn}`, color: '#ff9c6e', life: 0.8 });
        }
      }
    });

    if ((skills.sopro_esporos || 0) > 0) {
      const heal = Math.max(1, Math.round(dmg * skills.sopro_esporos * 0.036));
      this.state.gnomeHp = Math.min(stats.hpMax, this.state.gnomeHp + heal);
      this.floats.push({ x: this.gnome.x, y: this.gnome.y - 28, text: `+${heal} HP`, color: '#7be097', life: 0.75 });
    }

    if (enemy.hp <= 0) {
      this._onEnemyDefeated(enemy);
      return;
    }

    const dodgeChance = (skills.nevoa || 0) * 0.06;
    if (this.rng() < dodgeChance) {
      this.floats.push({ x: this.gnome.x, y: this.gnome.y - 24, text: '🌫️ Esquivou!', color: '#b7f5ec', life: 0.85 });
    } else {
      const taken = Math.max(1, enemy.atk - stats.def);
      this.state.gnomeHp = Math.max(0, this.state.gnomeHp - taken);
      this.gnome.hitFlash = 0.12;
      this.floats.push({ x: this.gnome.x, y: this.gnome.y - 24, text: `-${taken}`, color: '#ff8a8a', life: 0.85 });
    }

    if (this.state.gnomeHp > 0 && this.state.gnomeHp <= stats.hpMax * AUTO_POTION_HP_THRESHOLD) {
      const potion = HEAL_POTIONS.find((p) => (this.state.inventory[p.id] || 0) > 0);
      if (potion) {
        this.state.inventory[potion.id] -= 1;
        const healAmt = Math.round(stats.hpMax * potion.healRatio);
        this.state.gnomeHp = Math.min(stats.hpMax, this.state.gnomeHp + healAmt);
        d.potionsUsed += 1;
        d.log.push(`${potion.emoji} HP ≤30%! Usou ${potion.name} (+${healAmt} HP).`);
        this.floats.push({ x: this.gnome.x, y: this.gnome.y - 38, text: `${potion.emoji} +${healAmt} HP`, color: '#7be097', life: 1.0 });
      }
    }

    if (this.state.gnomeHp <= 0) {
      this._finishExpedition(true);
    }
  }

  _onEnemyDefeated(enemy) {
    const d = this.state.dungeon;
    this.enemies = this.enemies.filter((e) => e.id !== enemy.id);
    this.targetEnemy = null;
    this.state.stats.dungeonWins += 1;
    if (enemy.isBoss) {
      d.bossesDefeated = (d.bossesDefeated || 0) + 1;
    } else {
      d.monstersKilled = (d.monstersKilled || 0) + 1;
    }

    d.lootXp += enemy.xp;
    const leveled = grantGnomeXp(this.state, enemy.xp);
    let extra = '';

    if (enemy.isBoss && d.floor >= PET_EGG_MIN_FLOOR) {
      const eggChance = !this.state.firstPetEggDropped ? PET_EGG_FIRST_CHANCE : PET_EGG_REPEAT_CHANCE;
      if (this.rng() <= eggChance) {
        this.state.firstPetEggDropped = true;
        const egg = rollPetEgg(this.rng);
        this.state.petEggs.push(egg);
        d.eggsFound = Array.isArray(d.eggsFound) ? d.eggsFound : [];
        d.eggsFound.push({ rank: egg.rank, speciesName: egg.speciesName, emoji: egg.emoji });
        extra += ` +1 🥚 Ovo Rank ${egg.rank}!`;
        d.log.push(`🥚 O Chefe do Andar ${d.floor} dropou um Ovo de Pet Rank ${egg.rank}!`);
      }
    }

    if (enemy.isBoss) {
      d.log.push(`👑 Chefe derrotado: ${enemy.name}! (+${enemy.xp} XP${extra})`);
    }
    if (leveled > 0) {
      d.log.push(`⭐ Subiu para o Nível ${this.state.gnomeLevel}! (+${leveled} Ponto de Habilidade)`);
    }

    if (this.enemies.length === 0) {
      d.log.push(
        this.chest
          ? `✅ Andar ${d.floor} limpo! Indo abrir o 🧰 Baú do Tesouro...`
          : `✅ Andar ${d.floor} limpo! Avançando para o Andar ${d.floor + 1}...`
      );
    }
  }

  syncViewerDom() {
    const d = this.state.dungeon;
    const stats = getGnomeDerivedStats(this.state);
    document.getElementById('dv-floor').textContent = d.floor;
    document.getElementById('dv-subtitle').textContent =
      this.enemies.length > 0
        ? `Explorando câmara • Inimigos restantes: ${this.enemies.length}/${this.totalEnemiesInFloor}`
        : `Andar limpo! Indo para o Andar ${d.floor + 1}...`;

    document.getElementById('dv-level').textContent = this.state.gnomeLevel;
    document.getElementById('dv-gnome-hp-text').textContent = `${Math.ceil(this.state.gnomeHp)}/${stats.hpMax} HP`;
    document.getElementById('dv-gnome-hp-bar').style.width = `${Math.max(0, Math.min(100, (this.state.gnomeHp / stats.hpMax) * 100))}%`;
    document.getElementById('dv-potions').textContent = HEAL_POTIONS.reduce(
      (sum, p) => sum + (this.state.inventory[p.id] || 0),
      0
    );

    const activeEnemy = this.targetEnemy || this.enemies[0];
    if (activeEnemy) {
      const enemySprite = ENEMY_SPRITES[activeEnemy.name];
      const enemyIcon = enemySprite ? raw(uiSpriteImg(enemySprite, 18)) : activeEnemy.emoji;
      document.getElementById('dv-enemy-name').innerHTML = html`${enemyIcon} ${activeEnemy.name}`;
      document.getElementById('dv-enemy-hp-text').textContent = `${Math.ceil(activeEnemy.hp)}/${activeEnemy.hpMax} HP`;
      document.getElementById('dv-enemy-hp-bar').style.width = `${Math.max(0, Math.min(100, (activeEnemy.hp / activeEnemy.hpMax) * 100))}%`;
    } else {
      document.getElementById('dv-enemy-name').innerHTML = html`${raw(uiSpriteImg('escada-masmorra', 18))} Caminho livre`;
      document.getElementById('dv-enemy-hp-text').textContent = '—';
      document.getElementById('dv-enemy-hp-bar').style.width = '0%';
    }

    const seedCount = Object.values(d.lootSeeds).reduce((a, b) => a + b, 0);
    const itemCount = Object.values(d.lootItems).reduce((a, b) => a + b, 0);
    document.getElementById('dv-loot-summary').innerHTML = html`Loot: ${d.lootGold} ${raw(uiSpriteImg('fazenda-ui-moeda-ouro', 14))} • ${d.lootXp} ${raw(uiSpriteImg('ui-icone-estrela-xp', 14))} XP • ${seedCount} ${raw(uiSpriteImg('ui-icone-canteiros', 14))} • ${itemCount} ${raw(uiSpriteImg('fazenda-bau-tesouro', 14))}`;

    const logEl = document.getElementById('dv-log');
    if (logEl) {
      logEl.replaceChildren();
      for (const line of d.log.slice(-5).reverse()) {
        const div = document.createElement('div');
        div.textContent = `• ${line}`;
        logEl.appendChild(div);
      }
    }
  }

  render(now) {
    if (!this.state.dungeon.active || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const d = this.state.dungeon;

    // Piso da câmara subterrânea do poço (grid 32x32 com fallback cinza escuro)
    ctx.fillStyle = '#121c1f';
    ctx.fillRect(0, 0, w, h);
    for (let ty = 0; ty < h; ty += 32) {
      for (let tx = 0; tx < w; tx += 32) {
        drawSprite(ctx, 'tile-piso-poco', tx + 16, ty + 16, 32, 32, now);
      }
    }

    // Paredes de pedra em volta
    ctx.strokeStyle = '#2c3d42';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);

    // Pedrinhas / trilha central
    ctx.fillStyle = 'rgba(72, 92, 96, 0.22)';
    ctx.beginPath();
    ctx.roundRect(45, 42, w - 90, h - 84, 18);
    ctx.fill();

    // Baú do tesouro a cada 3 andares
    if (this.chest) {
      const chestId = this.chest.opened ? 'bau-tesouro-aberto' : 'fazenda-bau-tesouro';
      if (!drawSprite(ctx, chestId, this.chest.x, this.chest.y, 44, 44, now)) {
        ctx.save();
        ctx.globalAlpha = this.chest.opened ? 0.45 : 1;
        ctx.font = '24px serif';
        ctx.textAlign = 'center';
        ctx.fillText('🧰', this.chest.x, this.chest.y + 8);
        ctx.restore();
      }
    }

    // Passagem / escada para o próximo andar à direita
    if (!drawSprite(ctx, 'escada-masmorra', this.exitPos.x, this.exitPos.y, 44, 44, now)) {
      ctx.save();
      ctx.font = '22px serif';
      ctx.textAlign = 'center';
      ctx.fillText('🪜', this.exitPos.x, this.exitPos.y + 8);
      ctx.restore();
    }

    // Inimigos e Chefes espalhados pelo andar
    for (const e of this.enemies) {
      const spriteId = ENEMY_SPRITES[e.name];
      const size = e.isBoss ? 68 : 44;
      ctx.save();
      if (e.hitFlash > 0) {
        ctx.filter = 'brightness(2.4)';
      }
      const drew = spriteId && drawSprite(ctx, spriteId, e.x, e.y, size, size, now);

      if (!drew) {
        ctx.font = e.isBoss ? '34px serif' : '22px serif';
        ctx.textAlign = 'center';
        ctx.fillText(e.emoji, e.x, e.y + 8);
      }
      ctx.restore();

      const bw = e.isBoss ? 48 : 30;
      const by = e.y - (e.isBoss ? 38 : 24);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(e.x - bw / 2, by, bw, 4);
      ctx.fillStyle = e.isBoss ? '#e0b354' : '#e36a6a';
      ctx.fillRect(e.x - bw / 2, by, bw * Math.max(0, e.hp / e.hpMax), 4);
    }

    // Gnomo andando pelo andar com o cachimbo
    const gx = this.gnome.x;
    const gy = this.rescueAnim > 0 ? this.gnome.y * this.rescueAnim : this.gnome.y;

    if (this.rescueAnim > 0) {
      ctx.strokeStyle = '#bfa678';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      drawSprite(ctx, 'balde-resgate-poco', gx, gy + 6, 48, 48, now);
    }

    ctx.save();
    if (this.gnome.hitFlash > 0) {
      ctx.filter = 'brightness(2.4)';
    }
    if (!drawSprite(ctx, 'fazenda-gnomo-heroi', gx, gy - 4, 52, 52, now, { flipX: this.gnome.facing < 0 })) {
      ctx.fillStyle = '#c84b3e';
      ctx.beginPath();
      ctx.arc(gx, gy - 10, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Projéteis de fumaça/anéis
    for (const p of this.projectiles) {
      const pSize = p.ring ? 28 : 18;
      if (!drawSprite(ctx, p.ring ? 'skill-anel-fumaca' : 'projetil-fumaca', p.x, p.y, pSize, pSize, now)) {
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Textos flutuantes
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    if (this.descentAnim > 0) {
      ctx.fillStyle = 'rgba(10, 16, 18, 0.72)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f6e7c1';
      ctx.font = '700 18px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        d.floor % 5 === 0 ? `👑 Descendo ao Andar ${d.floor} (Chefe!)` : `Descendo ao Andar ${d.floor}...`,
        w / 2,
        h / 2
      );
    }
  }
}
