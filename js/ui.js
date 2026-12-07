import {
  MUSHROOMS,
  RECIPES,
  GNOME_SKILLS,
  PET_RANKS,
  INCUBATOR_COST,
  INCUBATOR_SLOTS,
  BUFF_DEFS,
  getItemMeta
} from './data.js';
import {
  getPlotProgress,
  isPlotReady,
  getPlotUnlockCost,
  hasIngredients,
  getGnomeDerivedStats,
  getStatUpgradeCost,
  MAX_CRAFT_SLOTS,
  getCraftSlotCost
} from './state.js';
import { html, raw, escapeHtml } from './utils/html.js';
import {
  uiSpriteImg,
  MUSHROOM_SPRITES,
  ITEM_SPRITES,
  PET_SPRITES,
  CREATURE_SPRITES,
  SKILL_SPRITES
} from './assets.js';

function iconOrEmoji(spriteId, fallbackEmoji, size = 22) {
  const img = spriteId ? uiSpriteImg(spriteId, size) : '';
  return img ? raw(img) : fallbackEmoji;
}

export function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${rem.toString().padStart(2, '0')}s`;
  return `${rem}s`;
}

export function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3400);
}

export function closeDungeonSummaryModal() {
  const modal = document.getElementById('dungeon-summary-modal');
  if (modal) modal.classList.add('hidden');
}

export function closeWelcomeBackModal() {
  const modal = document.getElementById('welcome-back-modal');
  if (modal) modal.classList.add('hidden');
}

export function showWelcomeBackModal({ awaySeconds = 0, readyPlots = 0, craftsCompleted = 0, readyEggs = 0 }) {
  const modal = document.getElementById('welcome-back-modal');
  if (!modal) return;

  const awayEl = document.getElementById('wb-away-time');
  const statsEl = document.getElementById('wb-stats');

  if (awayEl) {
    awayEl.textContent = `Você ficou fora por ${formatTime(awaySeconds)}. Veja o que avançou na aldeia:`;
  }

  if (statsEl) {
    statsEl.innerHTML = html`
      <div class="summary-stat-box">
        <span class="summary-stat-label">${iconOrEmoji('ui-icone-canteiros', '🍄', 16)} Prontos para colher</span>
        <strong class="summary-stat-val">${readyPlots}</strong>
      </div>
      <div class="summary-stat-box">
        <span class="summary-stat-label">${iconOrEmoji('fazenda-pilao-alquimia', '⚗️', 16)} Alquimias concluídas</span>
        <strong class="summary-stat-val">${craftsCompleted}</strong>
      </div>
      <div class="summary-stat-box">
        <span class="summary-stat-label">${iconOrEmoji('ovo-pet-misterioso', '🥚', 16)} Ovos prontos</span>
        <strong class="summary-stat-val">${readyEggs}</strong>
      </div>
    `;
  }

  modal.classList.remove('hidden');
}

export function showDungeonSummaryModal(summary) {
  const modal = document.getElementById('dungeon-summary-modal');
  if (!modal) return;

  const titleEl = document.getElementById('dungeon-summary-title');
  const subtitleEl = document.getElementById('dungeon-summary-subtitle');
  const statsEl = document.getElementById('dungeon-summary-stats');
  const chipsEl = document.getElementById('dungeon-summary-chips');

  const isRescue = !summary.died;
  const headerSprite = isRescue ? 'balde-resgate-poco' : 'ui-icone-poco';

  if (titleEl) {
    titleEl.innerHTML = html`${iconOrEmoji(headerSprite, isRescue ? '🪣' : '💀', 22)} Resumo da Expedição`;
  }

  if (subtitleEl) {
    subtitleEl.textContent = isRescue
      ? `Resgatado no Andar ${summary.floor} • Manteve 100% do saque`
      : `Derrotado no Andar ${summary.floor} • Manteve 80% do saque`;
    subtitleEl.classList.toggle('summary-subtitle-rescue', isRescue);
    subtitleEl.classList.toggle('summary-subtitle-defeat', !isRescue);
  }

  if (statsEl) {
    statsEl.innerHTML = html`
      <div class="summary-stat-box">
        <span class="summary-stat-label">${iconOrEmoji('escada-masmorra', '🪜', 16)} Andar alcançado</span>
        <strong class="summary-stat-val">Andar ${summary.floor}</strong>
      </div>
      <div class="summary-stat-box">
        <span class="summary-stat-label">${iconOrEmoji('fazenda-inimigo-aranha', '🕷️', 16)} Monstros derrotados</span>
        <strong class="summary-stat-val">${summary.monstersKilled || 0}</strong>
      </div>
      <div class="summary-stat-box">
        <span class="summary-stat-label">${iconOrEmoji('fazenda-chefe-esporo-corrompido', '👑', 16)} Chefões derrotados</span>
        <strong class="summary-stat-val">${summary.bossesDefeated || 0}</strong>
      </div>
      <div class="summary-stat-box">
        <span class="summary-stat-label">${iconOrEmoji('fazenda-bau-tesouro', '🧰', 16)} Baús abertos</span>
        <strong class="summary-stat-val">${summary.chestsOpened || 0}</strong>
      </div>
    `;
  }

  if (chipsEl) {
    const chips = [
      html`<span class="summary-chip summary-chip-gold">${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 16)} +${summary.finalGold || 0} Ouro</span>`,
      html`<span class="summary-chip summary-chip-xp">${iconOrEmoji('ui-icone-estrela-xp', '⭐', 16)} +${summary.lootXp || 0} XP</span>`
    ];

    for (const [seedId, qty] of Object.entries(summary.keptSeeds || {})) {
      if (qty <= 0) continue;
      const m = MUSHROOMS[seedId];
      const sprite = MUSHROOM_SPRITES[seedId] || 'ui-icone-canteiros';
      chips.push(
        html`<span class="summary-chip">${iconOrEmoji(sprite, m?.emoji || '🌱', 16)} +${qty} ${m?.name || seedId}</span>`
      );
    }

    for (const [itemId, qty] of Object.entries(summary.keptItems || {})) {
      if (qty <= 0) continue;
      const meta = getItemMeta(itemId);
      const sprite = ITEM_SPRITES[itemId] || 'fazenda-bau-tesouro';
      chips.push(
        html`<span class="summary-chip">${iconOrEmoji(sprite, meta.emoji, 16)} +${qty} ${meta.name}</span>`
      );
    }

    for (const egg of summary.eggsFound || []) {
      chips.push(
        html`<span class="summary-chip summary-chip-legendary">${iconOrEmoji('ovo-pet-misterioso', '🥚', 16)} Ovo Rank ${egg.rank}</span>`
      );
    }

    for (const recipeId of summary.recipesFound || []) {
      const rec = RECIPES[recipeId];
      if (!rec) continue;
      chips.push(
        html`<span class="summary-chip summary-chip-legendary">${iconOrEmoji('pergaminho-receita', '📜', 16)} Receita: ${rec.name}</span>`
      );
    }

    chipsEl.innerHTML = chips.join('');
  }

  modal.classList.remove('hidden');
}

const ORDER_SKIP_COOLDOWN_MS = 30000;

export function renderHud(state, world, now) {
  document.getElementById('gold-value').textContent = state.gold;
  const lvlEl = document.getElementById('gnome-level-value');
  const hpEl = document.getElementById('gnome-hp-value');
  if (lvlEl || hpEl) {
    const stats = getGnomeDerivedStats(state);
    if (lvlEl) lvlEl.textContent = `Nv. ${state.gnomeLevel || 1}`;
    if (hpEl) hpEl.textContent = `${Math.ceil(state.gnomeHp)}/${stats.hpMax}`;
  }
  document.getElementById('gnome-action-text').textContent = world.gnome.actionLabel;
  document.getElementById('queue-count').textContent = world.getQueueLength();

  const readyPlots = state.plots.filter((p) => isPlotReady(p, now)).length;
  const farmBadge = document.getElementById('farm-badge');
  if (farmBadge) {
    farmBadge.textContent = readyPlots;
    farmBadge.classList.toggle('hidden', readyPlots === 0);
  }

  const readyEggs = (state.incubatingEggs || []).filter((e) => now >= e.endsAt).length;
  const petsBadge = document.getElementById('pets-badge');
  if (petsBadge) {
    petsBadge.textContent = readyEggs;
    petsBadge.classList.toggle('hidden', readyEggs === 0);
  }

  const dailyReady =
    state.daily?.order &&
    !state.daily.completed &&
    (state.inventory[state.daily.order.itemId] || 0) >= state.daily.order.qty
      ? 1
      : 0;
  const readyOrders = state.orders.filter((o) => o && !o.waitingUntil && (state.inventory[o.itemId] || 0) >= o.qty).length + dailyReady;
  const badge = document.getElementById('orders-badge');
  if (badge) {
    badge.textContent = readyOrders;
    badge.style.display = readyOrders > 0 ? 'inline-block' : 'none';
  }

  const skillBadge = document.getElementById('skill-badge');
  if (skillBadge) {
    const sp = state.skillPoints || 0;
    skillBadge.textContent = sp;
    skillBadge.style.display = sp > 0 ? 'inline-block' : 'none';
  }

  let nextTitle = 'Bosque dos Esporos — Fazenda de Fungos';
  if (state.dungeon?.active) {
    nextTitle = `[Poço A${state.dungeon.floor}] Bosque dos Esporos`;
  } else if (readyEggs > 0) {
    nextTitle = '[Ovo pronto!] Bosque dos Esporos';
  } else if (readyPlots > 0) {
    nextTitle = `[${readyPlots} prontos] Bosque dos Esporos`;
  } else if (readyOrders > 0) {
    nextTitle = `[${readyOrders} pedidos] Bosque dos Esporos`;
  }
  if (document.title !== nextTitle) {
    document.title = nextTitle;
  }

  const buffsBar = document.getElementById('buffs-bar');
  const activeBuffs = state.buffs.filter((b) => b.endsAt > now);
  buffsBar.innerHTML = activeBuffs
    .map((b) => {
      const def = BUFF_DEFS[b.id];
      if (!def) return '';
      const rem = (b.endsAt - now) / 1000;
      return html`<span class="buff-chip">${def.emoji} ${def.name} (${formatTime(rem)})</span>`;
    })
    .join('');
}

export function renderQuickSeeds(state, onSelectSeed, onHarvestAndReplant) {
  const container = document.getElementById('quick-seed-chips');
  if (!container) return;
  container.replaceChildren();

  const quickBtn = document.createElement('button');
  quickBtn.className = 'seed-chip seed-chip-action';
  quickBtn.dataset.action = 'harvest-and-replant';
  quickBtn.innerHTML = html`${iconOrEmoji('fazenda-cogumelo-brilho', '🍄', 16)} Colher &amp; Plantar`;
  quickBtn.title = 'Colhe todos os canteiros prontos e planta o fungo selecionado nos vazios';
  quickBtn.addEventListener('click', () => {
    if (onHarvestAndReplant) onHarvestAndReplant();
  });
  container.appendChild(quickBtn);

  Object.values(MUSHROOMS).forEach((m) => {
    const qty = state.inventory[m.id] || 0;
    const btn = document.createElement('button');
    btn.className = `seed-chip ${state.selectedSeed === m.id ? 'active' : ''} ${qty === 0 ? 'empty' : ''}`;
    btn.innerHTML = html`${iconOrEmoji(MUSHROOM_SPRITES[m.id], m.emoji, 18)} ${m.name} <strong>(${qty})</strong>`;
    btn.title = `${m.desc} • Cresce em ${formatTime(m.growSeconds)} (planta 1 → colhe 2)`;
    btn.addEventListener('click', () => onSelectSeed(m.id));
    container.appendChild(btn);
  });
}

let delegatedActions = null;

export function initPanelDelegation(actions) {
  delegatedActions = actions;
  const body = document.getElementById('panel-body');
  if (!body || body.dataset.delegated === 'true') return;
  body.dataset.delegated = 'true';

  body.addEventListener('click', (e) => {
    const target = e.target.closest('[data-action]');
    if (!target || !delegatedActions) return;
    const action = target.dataset.action;
    const arg = target.dataset.arg;

    switch (action) {
      case 'toggle-auto': delegatedActions.toggleAutoHarvest(); break;
      case 'plant-all': delegatedActions.plantAllEmpty(); break;
      case 'harvest-all': delegatedActions.harvestAllReady(); break;
      case 'plot-click': delegatedActions.onPlotClick(Number(arg)); break;
      case 'expand-craft-slot': delegatedActions.upgradeCraftSlot(); break;
      case 'craft-filter': delegatedActions.setCraftFilter(arg); break;
      case 'craft': delegatedActions.queueCraft(arg); break;
      case 'use-buff': delegatedActions.useCraftedBuff(arg); break;
      case 'smoke-heal': delegatedActions.smokePipeHeal(); break;
      case 'upgrade-stat': delegatedActions.upgradeGnomeStat(arg); break;
      case 'upgrade-skill': delegatedActions.upgradeGnomeSkill(arg); break;
      case 'buy-incubator': delegatedActions.buyIncubator(); break;
      case 'incubate-egg': delegatedActions.incubateEgg(arg); break;
      case 'hatch-egg': delegatedActions.hatchEgg(arg); break;
      case 'equip-pet': delegatedActions.equipPet(arg); break;
      case 'enter-well': delegatedActions.enterWellDungeon(); break;
      case 'order-deliver': delegatedActions.deliverOrder(arg); break;
      case 'deliver-daily-order': delegatedActions.deliverDailyOrder(); break;
      case 'order-skip': delegatedActions.skipOrder(arg); break;
      case 'buy-seed': delegatedActions.buySeed(arg, Number(target.dataset.qty) || 1); break;
      case 'buy-recipe': delegatedActions.buyRecipe(arg); break;
      case 'sell-one': delegatedActions.sellItem(arg, 1); break;
      case 'sell-all': delegatedActions.sellItem(arg, 'all'); break;
      default: break;
    }
  });
}

export function renderPanel(state, actions, now) {
  if (actions) delegatedActions = actions;
  const body = document.getElementById('panel-body');
  if (!body) return;

  if (state.activeTab === 'farm') {
    body.innerHTML = renderFarmTab(state, now);
  } else if (state.activeTab === 'gnome') {
    body.innerHTML = renderGnomeTab(state, now);
  } else if (state.activeTab === 'pets') {
    body.innerHTML = renderPetsTab(state, now);
  } else if (state.activeTab === 'craft') {
    body.innerHTML = renderCraftTab(state, now);
  } else if (state.activeTab === 'dungeon') {
    body.innerHTML = renderDungeonTab(state, now);
  } else if (state.activeTab === 'orders') {
    body.innerHTML = renderOrdersTab(state, now);
  } else if (state.activeTab === 'market') {
    body.innerHTML = renderMarketTab(state);
  }
}

/**
 * Atualiza apenas barras de progresso e contagens regressivas sem recriar o DOM,
 * preservando scroll, hover e foco. Retorna true se algum timer venceu e precisa
 * de re-render estrutural completo.
 */
export function updatePanelLive(state, now) {
  const body = document.getElementById('panel-body');
  if (!body) return false;
  let needsFullRender = false;

  body.querySelectorAll('[data-live-countdown]').forEach((el) => {
    const endsAt = Number(el.dataset.liveCountdown);
    if (!Number.isFinite(endsAt)) return;
    if (now >= endsAt) {
      needsFullRender = true;
      return;
    }
    const prefix = el.dataset.livePrefix || '';
    el.textContent = `${prefix}${formatTime((endsAt - now) / 1000)}`;
  });

  body.querySelectorAll('[data-live-progress]').forEach((el) => {
    const start = Number(el.dataset.liveStart);
    const end = Number(el.dataset.liveEnd);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return;
    const total = Math.max(1000, end - start);
    const pct = Math.min(100, Math.max(0, Math.round(((now - start) / total) * 100)));
    el.style.width = `${pct}%`;
  });

  return needsFullRender;
}

function renderFarmTab(state, now) {
  const unlockedCount = state.plots.filter((p) => p.unlocked).length;
  const plotsHtml = state.plots
    .map((p) => {
      if (!p.unlocked) {
        const cost = getPlotUnlockCost(p.index);
        return html`
          <div class="plot-mini locked" data-action="plot-click" data-arg="${p.index}">
            <div class="item-name">${iconOrEmoji('ui-icone-cadeado', '🔒', 16)} Canteiro ${p.index + 1}</div>
            <div class="item-sub">Desbloquear: ${cost} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)}</div>
          </div>
        `;
      }
      if (!p.mushroomId) {
        return html`
          <div class="plot-mini" data-action="plot-click" data-arg="${p.index}">
            <div class="item-name">${iconOrEmoji('ui-icone-canteiros', '🌱', 16)} Vazio #${p.index + 1}</div>
            <div class="item-sub">${p.pendingAction === 'plant' ? 'Gnomo a caminho...' : 'Clique p/ plantar'}</div>
          </div>
        `;
      }
      const m = MUSHROOMS[p.mushroomId];
      const ready = isPlotReady(p, now);
      const prog = Math.round(getPlotProgress(p, now) * 100);
      const remSec = Math.max(0, (p.readyAt - now) / 1000);
      const subHtml = ready
        ? raw('<div class="item-sub">✨ Pronto! Clique p/ colher</div>')
        : raw(
            `<div class="item-sub" data-live-countdown="${p.readyAt}" data-live-prefix="⏳ ">⏳ ${escapeHtml(formatTime(remSec))}</div>`
          );

      return html`
        <div class="plot-mini ${ready ? 'ready' : ''}" data-action="plot-click" data-arg="${p.index}">
          <div class="item-name">${iconOrEmoji(MUSHROOM_SPRITES[p.mushroomId], m.emoji, 18)} ${m.name}</div>
          ${subHtml}
          <div class="progress-track">
            <div class="progress-fill" data-live-progress="1" data-live-start="${p.plantedAt}" data-live-end="${p.readyAt}" style="width:${prog}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  return html`
    <div class="section-header">
      <h2 class="section-title">Canteiros da Clareira (${unlockedCount}/9)</h2>
      <button class="btn btn-sm ${state.autoHarvest ? 'btn-primary' : ''}" data-action="toggle-auto">
        ${state.autoHarvest ? '✅ Auto-colheita ON' : '⚙️ Auto-colheita OFF'}
      </button>
    </div>
    <p class="muted-text">Você administra as plantações e o gnomo caminha sozinho para plantar e colher em tempo real.</p>
    <div class="card-actions">
      <button class="btn btn-primary" data-action="plant-all">${iconOrEmoji('ui-icone-canteiros', '🌱', 16)} Plantar vazios</button>
      <button class="btn btn-gold" data-action="harvest-all">${iconOrEmoji('fazenda-cogumelo-brilho', '🍄', 16)} Colher prontos</button>
    </div>
    <div class="plots-grid">${raw(plotsHtml)}</div>
  `;
}

function renderCraftTab(state, now = Date.now()) {
  const filters = [
    { id: 'all', sprite: null, emoji: '', label: 'Todos' },
    { id: 'potion', sprite: 'fazenda-ui-pocao-cura', emoji: '🧪', label: 'Poções' },
    { id: 'tea', sprite: 'fazenda-ui-cha-especial', emoji: '🍵', label: 'Chás' },
    { id: 'pipe', sprite: 'fazenda-ui-cachimbo', emoji: '💨', label: 'Erva de Cachimbo' }
  ];

  const slotCost = getCraftSlotCost(state);
  const canExpand = state.craftSlots < MAX_CRAFT_SLOTS;

  const activeSlotsHtml =
    state.activeCrafts.length === 0
      ? '<p class="muted-text">Nenhum preparo ativo no momento. Escolha uma receita abaixo.</p>'
      : state.activeCrafts
          .map((job) => {
            const rec = RECIPES[job.recipeId];
            const total = Math.max(1000, job.endsAt - job.startedAt);
            const pct = Math.min(100, Math.round(((now - job.startedAt) / total) * 100));
            const remSec = Math.max(0, (job.endsAt - now) / 1000);
            return html`
              <div class="item-card">
                <div class="item-card-top">
                  <div class="item-name">${iconOrEmoji(ITEM_SPRITES[job.recipeId], rec?.emoji || '⚗️', 18)} ${rec?.name || ''}</div>
                  <span class="tag tag-moss" data-live-countdown="${job.endsAt}">${formatTime(remSec)}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" data-live-progress="1" data-live-start="${job.startedAt}" data-live-end="${job.endsAt}" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          })
          .join('');

  const queueHtml =
    state.craftQueue.length > 0
      ? html`
        <div class="item-card">
          <div class="item-name">${iconOrEmoji('fazenda-ui-pergaminho-pedido', '📋', 16)} Fila de espera (${state.craftQueue.length})</div>
          <div class="ingredients-row">
            ${raw(
              state.craftQueue
                .map((rid, i) => {
                  const rec = RECIPES[rid];
                  return html`<span class="ing-pill">#${i + 1} ${iconOrEmoji(ITEM_SPRITES[rid], rec?.emoji || '', 14)} ${rec?.name || rid}</span>`;
                })
                .join('')
            )}
          </div>
        </div>
      `
      : '';

  const recipes = Object.values(RECIPES).filter(
    (r) => state.craftFilter === 'all' || r.category === state.craftFilter
  );

  const unlockedSet = new Set(state.unlockedRecipes || ['pocao_brilho', 'cha_musgo', 'fumo_musgo']);
  const cards = recipes
    .map((r) => {
      if (!unlockedSet.has(r.id)) {
        const lockInfoHtml =
          r.unlockType === 'shop'
            ? html`${iconOrEmoji('ui-icone-cadeado', '🔒', 14)} Compre o pergaminho no Mercado (${r.recipePrice} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)})`
            : html`${iconOrEmoji('pergaminho-receita', '📜', 14)} Receita Lendária — encontrada nos Baús do Poço (a cada 3 andares)`;
        return html`
          <div class="item-card" style="opacity:0.72;border-style:dashed;">
            <div class="item-card-top">
              <div class="item-title-row">
                <span class="item-emoji">${iconOrEmoji('ui-icone-cadeado', '🔒', 24)}</span>
                <div>
                  <div class="item-name">${r.name}</div>
                  <div class="item-sub">${raw(lockInfoHtml)}</div>
                </div>
              </div>
              <span class="tag">${r.unlockType === 'chest' ? 'Lendária' : 'Loja'}</span>
            </div>
          </div>
        `;
      }

      const canCraft = hasIngredients(state, r.ingredients);
      const owned = state.inventory[r.id] || 0;
      const ingHtml = Object.entries(r.ingredients)
        .map(([id, qty]) => {
          const meta = getItemMeta(id);
          const have = state.inventory[id] || 0;
          return html`<span class="ing-pill ${have >= qty ? 'ok' : 'missing'}">${iconOrEmoji(ITEM_SPRITES[id] || MUSHROOM_SPRITES[id], meta.emoji, 16)} ${meta.name}: ${have}/${qty}</span>`;
        })
        .join('');

      const useBtn =
        r.usableBuff && owned > 0
          ? html`<button class="btn btn-sm btn-gold" data-action="use-buff" data-arg="${r.id}">✨ Usar buff</button>`
          : '';

      return html`
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${iconOrEmoji(ITEM_SPRITES[r.id], r.emoji, 28)}</span>
              <div>
                <div class="item-name">${r.name}</div>
                <div class="item-sub">${r.desc}</div>
              </div>
            </div>
            <span class="tag tag-gold">Estoque: ${owned}</span>
          </div>
          <div class="ingredients-row">${raw(ingHtml)}</div>
          <div class="card-actions">
            <span class="muted-text">Valor base: ${r.sellPrice} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)} • ⏳ ${formatTime(r.craftSeconds)}</span>
            <div style="display:flex;gap:6px;">
              ${raw(useBtn)}
              <button class="btn btn-sm btn-primary" data-action="craft" data-arg="${r.id}" ${raw(canCraft ? '' : 'disabled')}>
                ${iconOrEmoji('fazenda-pilao-alquimia', '🥣', 16)} ${state.activeCrafts.length >= state.craftSlots ? 'Macerar (Fila)' : 'Macerar & Preparar'}
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  const expandBtn = canExpand
    ? html`<button class="btn btn-sm btn-gold" data-action="expand-craft-slot" ${raw(state.gold < slotCost ? 'disabled' : '')}>+1 Espaço (${slotCost} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)})</button>`
    : '<span class="tag tag-moss">Máximo</span>';

  return html`
    <div class="section-header">
      <h2 class="section-title">Espaços: ${state.activeCrafts.length}/${state.craftSlots} (máx. ${MAX_CRAFT_SLOTS})</h2>
      ${raw(expandBtn)}
    </div>
    <div class="card-list">${raw(activeSlotsHtml)}${raw(queueHtml)}</div>
    <div class="filter-row">
      ${raw(
        filters
          .map(
            (f) =>
              html`<button class="filter-pill ${state.craftFilter === f.id ? 'active' : ''}" data-action="craft-filter" data-arg="${f.id}">${f.sprite ? iconOrEmoji(f.sprite, f.emoji, 16) : ''} ${f.label}</button>`
          )
          .join('')
      )}
    </div>
    <div class="card-list">${raw(cards)}</div>
  `;
}

function renderGnomeTab(state, now) {
  const stats = getGnomeDerivedStats(state, now);
  const hpPct = Math.max(0, Math.min(100, Math.round((state.gnomeHp / stats.hpMax) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((state.gnomeXp / state.gnomeXpNext) * 100)));
  const canSmokeHeal = !state.dungeon.active && state.gnomeHp < stats.hpMax;

  const statList = [
    { key: 'vit', name: 'Vitalidade', sprite: 'ui-icone-coracao', emoji: '❤️', val: `${stats.hpMax} HP`, bonus: '+16 HP' },
    { key: 'atk', name: 'Potência do Cachimbo', sprite: 'fazenda-ui-cachimbo', emoji: '🚬', val: `${stats.atk} ATQ`, bonus: '+3 ATQ' },
    { key: 'def', name: 'Defesa de Musgo', sprite: 'ui-icone-escudo', emoji: '🛡️', val: `${stats.def} DEF`, bonus: '+2 DEF' },
    { key: 'spd', name: 'Fôlego', sprite: 'buff-passos-ligeiros', emoji: '💨', val: `${stats.spd.toFixed(2)}x`, bonus: '+11% Vel.' }
  ];

  const statsHtml = statList
    .map((st) => {
      const rank = state.gnomeStats?.[st.key] || 0;
      const cost = getStatUpgradeCost(rank);
      return html`
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${iconOrEmoji(st.sprite, st.emoji, 24)}</span>
              <div>
                <div class="item-name">${st.name} (Nv.${rank})</div>
                <div class="item-sub">Atual: ${st.val} • Próx.: ${st.bonus} • Custo: ${cost} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)} Ouro</div>
              </div>
            </div>
            <button class="btn btn-sm btn-gold" data-action="upgrade-stat" data-arg="${st.key}" ${raw(state.gold < cost ? 'disabled' : '')}>
              ⬆️ ${cost} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)}
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  const skillsHtml = Object.values(GNOME_SKILLS)
    .map((sk) => {
      const lvl = state.gnomeSkills?.[sk.id] || 0;
      const isMax = lvl >= sk.maxLevel;
      const canLearn = !isMax && (state.skillPoints || 0) > 0;
      return html`
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${iconOrEmoji(SKILL_SPRITES[sk.id], sk.emoji, 26)}</span>
              <div>
                <div class="item-name">${sk.name} (${lvl}/${sk.maxLevel})</div>
                <div class="item-sub">${sk.desc}</div>
              </div>
            </div>
            <button class="btn btn-sm btn-primary" data-action="upgrade-skill" data-arg="${sk.id}" ${raw(canLearn ? '' : 'disabled')}>
              ${isMax ? 'Máx.' : lvl === 0 ? 'Aprender (1 PH)' : 'Melhorar (1 PH)'}
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  return html`
    <div class="item-card">
      <div class="item-card-top">
        <div class="item-name">${iconOrEmoji('fazenda-gnomo-heroi', '🧙‍♂️', 22)} Gnomo — Nível ${state.gnomeLevel}</div>
        <span class="tag tag-gold">Pontos de Habilidade: ${state.skillPoints || 0}</span>
      </div>
      <div class="item-sub">${iconOrEmoji('ui-icone-coracao', '❤️', 16)} Vida: ${Math.ceil(state.gnomeHp)}/${stats.hpMax}</div>
      <div class="progress-track"><div class="progress-fill" style="width:${hpPct}%"></div></div>
      <div class="item-sub">${iconOrEmoji('ui-icone-estrela-xp', '⭐', 16)} XP: ${state.gnomeXp}/${state.gnomeXpNext}</div>
      <div class="progress-track"><div class="progress-fill gold" style="width:${xpPct}%"></div></div>
      <div class="card-actions" style="margin-top:4px;">
        <span class="muted-text">Arma: Cachimbo Mágico</span>
        <button class="btn btn-sm btn-primary" data-action="smoke-heal" ${raw(canSmokeHeal ? '' : 'disabled')}>
          ${iconOrEmoji('fazenda-ui-cachimbo', '🚬', 16)} Fumar Cachimbo (+Vida)
        </button>
      </div>
    </div>

    <div class="section-header"><h2 class="section-title">Aprimorar Status</h2></div>
    <p class="muted-text">Gasta apenas <strong>${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)} Ouro</strong> (não consome itens nem pontos de habilidade).</p>
    <div class="card-list">${raw(statsHtml)}</div>

    <div class="section-header"><h2 class="section-title">Habilidades do Cachimbo</h2></div>
    <p class="muted-text">Gasta <strong>${iconOrEmoji('ui-icone-estrela-xp', '⭐', 14)} Pontos de Habilidade (PH)</strong> — você ganha +1 PH a cada nível subido no Poço.</p>
    <div class="card-list">${raw(skillsHtml)}</div>
  `;
}

function renderPetsTab(state, now) {
  const unlocked = (state.dungeon.maxFloorReached || 0) >= 20 || state.firstPetEggDropped || state.pets.length > 0;

  let incubatorHtml = '';
  if (!state.incubatorOwned) {
    incubatorHtml = html`
      <div class="item-card">
        <div class="item-card-top">
          <div>
            <div class="item-name">${iconOrEmoji('fazenda-incubadora-ovos', '🥚', 20)} Incubadora de Ovos</div>
            <div class="item-sub">Choca até ${INCUBATOR_SLOTS} ovos por vez em tempo real (não pode ser melhorada).</div>
          </div>
          <button class="btn btn-sm btn-gold" data-action="buy-incubator" ${raw(state.gold < INCUBATOR_COST ? 'disabled' : '')}>
            Comprar (${INCUBATOR_COST} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)})
          </button>
        </div>
      </div>
    `;
  } else {
    const slotsCards =
      state.incubatingEggs.length === 0
        ? '<p class="muted-text">Incubadora vazia (0/2 espaços ocupados).</p>'
        : state.incubatingEggs
            .map((egg) => {
              const total = Math.max(1000, egg.endsAt - egg.startedAt);
              const pct = Math.min(100, Math.round(((now - egg.startedAt) / total) * 100));
              const ready = now >= egg.endsAt;
              const remSec = Math.max(0, (egg.endsAt - now) / 1000);
              const rightPart = ready
                ? html`<button class="btn btn-sm btn-primary" data-action="hatch-egg" data-arg="${egg.id}">${iconOrEmoji('ui-icone-pets', '🐣', 16)} Chocar!</button>`
                : `<span class="tag tag-moss" data-live-countdown="${egg.endsAt}" data-live-prefix="⏳ ">⏳ ${escapeHtml(formatTime(remSec))}</span>`;
              return html`
                <div class="item-card">
                  <div class="item-card-top">
                    <div class="item-name">${iconOrEmoji('ovo-pet-misterioso', '🥚', 18)} Ovo Rank ${egg.rank}</div>
                    ${raw(rightPart)}
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill gold" data-live-progress="1" data-live-start="${egg.startedAt}" data-live-end="${egg.endsAt}" style="width:${pct}%"></div>
                  </div>
                </div>
              `;
            })
            .join('');

    incubatorHtml = html`
      <div class="section-header">
        <h2 class="section-title">Incubadora (${state.incubatingEggs.length}/${INCUBATOR_SLOTS} — Fixo)</h2>
      </div>
      <div class="card-list">${raw(slotsCards)}</div>
    `;
  }

  const eggsHtml =
    state.petEggs.length === 0
      ? '<p class="muted-text">Nenhum ovo guardado. Derrote chefes a partir do <strong>Andar 20</strong> do Poço (100% na 1ª vez, 5% depois).</p>'
      : state.petEggs
          .map((egg) => {
            const canIncubate = state.incubatorOwned && state.incubatingEggs.length < INCUBATOR_SLOTS;
            return html`
              <div class="item-card">
                <div class="item-card-top">
                  <div>
                    <div class="item-name">${iconOrEmoji('ovo-pet-misterioso', '🥚', 18)} Ovo Misterioso — Rank ${egg.rank}</div>
                    <div class="item-sub">Tempo de incubação: ${formatTime(egg.hatchSeconds)}</div>
                  </div>
                  <button class="btn btn-sm btn-primary" data-action="incubate-egg" data-arg="${egg.id}" ${raw(canIncubate ? '' : 'disabled')}>
                    Incubar
                  </button>
                </div>
              </div>
            `;
          })
          .join('');

  const petsHtml =
    state.pets.length === 0
      ? '<p class="muted-text">Você ainda não chocou nenhum companheiro animal.</p>'
      : state.pets
          .map((pet) => {
            const r = PET_RANKS[pet.rank] || PET_RANKS.D;
            const isEquipped = state.equippedPetId === pet.id;
            return html`
              <div class="item-card">
                <div class="item-card-top">
                  <div class="item-title-row">
                    <span class="item-emoji">${iconOrEmoji(PET_SPRITES[pet.speciesName], pet.emoji, 28)}</span>
                    <div>
                      <div class="item-name">${pet.speciesName} <span class="tag tag-gold">Rank ${pet.rank}</span></div>
                      <div class="item-sub">Bônus: +${r.atkBonus} ATQ • +${r.hpBonus} HP</div>
                    </div>
                  </div>
                  <button class="btn btn-sm ${isEquipped ? 'btn-gold' : 'btn-primary'}" data-action="equip-pet" data-arg="${pet.id}">
                    ${isEquipped ? '✅ Equipado' : 'Equipar'}
                  </button>
                </div>
              </div>
            `;
          })
          .join('');

  const lockBanner = !unlocked
    ? html`<div class="item-card"><p class="muted-text">${iconOrEmoji('ui-icone-cadeado', '🔒', 16)} Chegue ao <strong>Andar 20</strong> do Poço e derrote o chefão para desbloquear seu primeiro Ovo de Pet (100% garantido na 1ª vez)!</p></div>`
    : '';

  return html`
    ${raw(lockBanner)}
    ${raw(incubatorHtml)}
    <div class="section-header"><h2 class="section-title">Ovos de Pet (${state.petEggs.length})</h2></div>
    <div class="card-list">${raw(eggsHtml)}</div>
    <div class="section-header"><h2 class="section-title">Companheiros Animais (${state.pets.length})</h2></div>
    <div class="card-list">${raw(petsHtml)}</div>
  `;
}

function renderDungeonTab(state, now) {
  const stats = getGnomeDerivedStats(state, now);
  const potions = state.inventory.pocao_brilho || 0;
  const logsHtml = (state.dungeon.log || [])
    .slice(-6)
    .reverse()
    .map((line) => html`<div>• ${line}</div>`)
    .join('');

  return html`
    <div class="item-card">
      <div class="item-card-top">
        <div class="item-name">${iconOrEmoji('ui-icone-poco', '🕳️', 20)} Poço das Sombras</div>
        <span class="tag tag-gold">Recorde: Andar ${state.dungeon.maxFloorReached || 0}</span>
      </div>
      <p class="muted-text">
        Desça andar por andar derrotando sombras com seu cachimbo para ganhar <strong>XP</strong> e abrir <strong>baús</strong> a cada 3 andares.
      </p>
      <div class="ingredients-row">
        <span class="ing-pill ok">${iconOrEmoji('ui-icone-coracao', '❤️', 16)} HP: ${Math.ceil(state.gnomeHp)}/${stats.hpMax}</span>
        <span class="ing-pill ok">${iconOrEmoji('fazenda-ui-cachimbo', '🚬', 16)} ATQ: ${stats.atk}</span>
        <span class="ing-pill ${potions > 0 ? 'ok' : 'missing'}">${iconOrEmoji('pocao-cura-pequena', '🧪', 16)} Poções (auto ≤30%): ${potions}</span>
      </div>
      <p class="muted-text">
        • Ao morrer: volta perdendo <strong>20% do loot</strong>.<br/>
        • Pedir socorro: outro gnomo te puxa no <strong>balde</strong> sem perder loot!
      </p>
      <button class="btn btn-primary" data-action="enter-well" ${raw(state.dungeon.active ? 'disabled' : '')}>
        ${iconOrEmoji('ui-icone-poco', '🕳️', 18)} Entrar no Poço (Acompanhar Descida)
      </button>
    </div>

    <div class="section-header"><h2 class="section-title">Diário do Poço</h2></div>
    <div class="dungeon-log">${raw(logsHtml)}</div>
  `;
}

function renderOrdersTab(state, now = Date.now()) {
  const skipReadyAt = (state.lastOrderSkipAt || 0) + ORDER_SKIP_COOLDOWN_MS;
  const skipRemSec = Math.max(0, (skipReadyAt - now) / 1000);
  const skipOnCooldown = skipRemSec > 0;

  const cards = state.orders
    .map((ord) => {
      if (ord.waitingUntil) {
        const remSec = Math.max(0, (ord.waitingUntil - now) / 1000);
        return html`
          <div class="item-card">
            <div class="item-card-top">
              <div class="item-title-row">
                <span class="item-emoji">${iconOrEmoji('fazenda-ui-pergaminho-pedido', '🧭', 26)}</span>
                <div>
                  <div class="item-name">Viajante a caminho pela Fronteira...</div>
                  <div class="item-sub">Novo pedido chegando em breve</div>
                </div>
              </div>
              <span class="tag" data-live-countdown="${ord.waitingUntil}" data-live-prefix="⏳ ">⏳ ${formatTime(remSec)}</span>
            </div>
          </div>
        `;
      }
      const meta = getItemMeta(ord.itemId);
      const have = state.inventory[ord.itemId] || 0;
      const canDeliver = have >= ord.qty;
      let bonusHtml = '';
      if (ord.bonus?.type === 'buff') {
        const b = BUFF_DEFS[ord.bonus.id];
        bonusHtml = html`${b.emoji} Buff: ${b.name}`;
      } else if (ord.bonus?.type === 'seed') {
        const s = MUSHROOMS[ord.bonus.id];
        bonusHtml = html`${iconOrEmoji(MUSHROOM_SPRITES[ord.bonus.id] || 'ui-icone-canteiros', '🌱', 16)} +${ord.bonus.qty} ${s.name}`;
      }

      const skipBtnHtml = skipOnCooldown
        ? html`<button class="btn btn-sm" data-action="order-skip" data-arg="${ord.id}" disabled data-live-countdown="${skipReadyAt}" data-live-prefix="🔄 Aguarde ">🔄 Aguarde ${formatTime(skipRemSec)}</button>`
        : html`<button class="btn btn-sm" data-action="order-skip" data-arg="${ord.id}">🔄 Novo pedido</button>`;

      return html`
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${iconOrEmoji(CREATURE_SPRITES[ord.creature.name], ord.creature.emoji, 28)}</span>
              <div>
                <div class="item-name">${ord.creature.name}</div>
                <div class="item-sub">${ord.creature.title}</div>
              </div>
            </div>
            <span class="tag tag-gold">+${ord.goldReward} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)}</span>
          </div>
          <div class="ingredients-row">
            <span class="ing-pill ${canDeliver ? 'ok' : 'missing'}">
              Pedido: ${iconOrEmoji(ITEM_SPRITES[ord.itemId] || MUSHROOM_SPRITES[ord.itemId], meta.emoji, 16)} ${meta.name} (${have}/${ord.qty})
            </span>
            ${raw(bonusHtml ? html`<span class="ing-pill ok">${raw(bonusHtml)}</span>` : '')}
          </div>
          <div class="card-actions">
            ${raw(skipBtnHtml)}
            <button class="btn btn-sm btn-primary" data-action="order-deliver" data-arg="${ord.id}" ${raw(canDeliver ? '' : 'disabled')}>
              ${iconOrEmoji('fazenda-bau-tesouro', '📦', 16)} Entregar
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  let dailyHtml = '';
  const daily = state.daily;
  if (daily?.order) {
    const dOrd = daily.order;
    const dMeta = getItemMeta(dOrd.itemId);
    const dHave = state.inventory[dOrd.itemId] || 0;
    const dCanDeliver = !daily.completed && dHave >= dOrd.qty;
    const streak = daily.streak || 0;
    const streakLabel = `${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'}`;
    const bonusSeed = dOrd.bonus?.type === 'seed' ? MUSHROOMS[dOrd.bonus.id] : null;

    dailyHtml = html`
      <div class="item-card daily-order-card">
        <div class="item-card-top">
          <div class="item-title-row">
            <span class="item-emoji">${iconOrEmoji(CREATURE_SPRITES[dOrd.creature.name], dOrd.creature.emoji, 28)}</span>
            <div>
              <div class="item-name">
                ${iconOrEmoji('fazenda-ui-pergaminho-pedido', '📜', 16)} Correio da Manhã
              </div>
              <div class="item-sub">${dOrd.creature.name} • Pedido Especial (2× Ouro)</div>
            </div>
          </div>
          <span class="tag tag-gold">
            ${iconOrEmoji('ui-icone-estrela-xp', '⭐', 14)} ${streakLabel}
          </span>
        </div>
        <div class="ingredients-row">
          <span class="ing-pill ${dCanDeliver || daily.completed ? 'ok' : 'missing'}">
            Pedido: ${iconOrEmoji(ITEM_SPRITES[dOrd.itemId] || MUSHROOM_SPRITES[dOrd.itemId], dMeta.emoji, 16)} ${dMeta.name} (${dHave}/${dOrd.qty})
          </span>
          <span class="ing-pill ok">
            +${dOrd.goldReward} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)}
          </span>
          ${raw(
            bonusSeed
              ? html`<span class="ing-pill ok">${iconOrEmoji(MUSHROOM_SPRITES[bonusSeed.id] || 'ui-icone-canteiros', '🌱', 16)} +${dOrd.bonus.qty} ${bonusSeed.name}</span>`
              : ''
          )}
        </div>
        <div class="card-actions">
          ${raw(
            daily.completed
              ? html`<span class="daily-done-badge">✅ Concluído hoje! Volte amanhã para continuar.</span>`
              : html`<button class="btn btn-sm btn-gold" data-action="deliver-daily-order" ${raw(dCanDeliver ? '' : 'disabled')}>
                  ${iconOrEmoji('fazenda-bau-tesouro', '📦', 16)} Entregar Pedido do Dia
                </button>`
          )}
        </div>
      </div>
    `;
  }

  return html`
    ${raw(dailyHtml)}
    <div class="section-header">
      <h2 class="section-title">Pedidos das Criaturas</h2>
      <span class="tag">Concluídos: ${state.stats.ordersDone}</span>
    </div>
    <p class="muted-text">Criaturas da floresta e do mercado externo pagam mais ouro e oferecem buffs ou fungos raros.</p>
    <div class="card-list">${raw(cards)}</div>
  `;
}

function renderMarketTab(state) {
  const shopSeeds = Object.values(MUSHROOMS)
    .filter((m) => m.shopAvailable)
    .map((m) => {
      const owned = state.inventory[m.id] || 0;
      return html`
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${iconOrEmoji(MUSHROOM_SPRITES[m.id], m.emoji, 26)}</span>
              <div>
                <div class="item-name">${m.name}</div>
                <div class="item-sub">Cresce em ${formatTime(m.growSeconds)} (colhe 2) • Estoque: ${owned}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm btn-gold" data-action="buy-seed" data-arg="${m.id}" data-qty="1" ${raw(state.gold < m.seedPrice ? 'disabled' : '')}>
                Comprar (${m.seedPrice} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)})
              </button>
              <button class="btn btn-sm btn-gold" data-action="buy-seed" data-arg="${m.id}" data-qty="5" ${raw(state.gold < m.seedPrice * 5 ? 'disabled' : '')} title="Comprar 5 unidades (${m.seedPrice * 5} ouro)">
                x5 (${m.seedPrice * 5} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)})
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  const invEntries = Object.entries(state.inventory).filter(([, qty]) => qty > 0);
  const invHtml =
    invEntries.length === 0
      ? '<p class="muted-text">Seu estoque está vazio. Colha cogumelos ou prepare poções!</p>'
      : invEntries
          .map(([id, qty]) => {
            const meta = getItemMeta(id);
            return html`
              <div class="item-card">
                <div class="item-card-top">
                  <div class="item-title-row">
                    <span class="item-emoji">${iconOrEmoji(ITEM_SPRITES[id], meta.emoji, 26)}</span>
                    <div>
                      <div class="item-name">${meta.name} (x${qty})</div>
                      <div class="item-sub">Venda direta: ${meta.sellPrice} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)} cada</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button class="btn btn-sm" data-action="sell-one" data-arg="${id}">Vender 1</button>
                    <button class="btn btn-sm btn-gold" data-action="sell-all" data-arg="${id}">Tudo (${meta.sellPrice * qty} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)})</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join('');

  const shopRecipes = Object.values(RECIPES)
    .filter((r) => r.unlockType === 'shop' && !(state.unlockedRecipes || []).includes(r.id))
    .map(
      (r) => html`
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${iconOrEmoji('pergaminho-receita', '📜', 26)}</span>
              <div>
                <div class="item-name">Receita: ${iconOrEmoji(ITEM_SPRITES[r.id], r.emoji, 18)} ${r.name}</div>
                <div class="item-sub">${r.desc}</div>
              </div>
            </div>
            <button class="btn btn-sm btn-gold" data-action="buy-recipe" data-arg="${r.id}" ${raw(state.gold < r.recipePrice ? 'disabled' : '')}>
              Comprar (${r.recipePrice} ${iconOrEmoji('fazenda-ui-moeda-ouro', '🪙', 14)})
            </button>
          </div>
        </div>
      `
    )
    .join('');

  const recipesSection = shopRecipes
    ? html`<div class="section-header" style="margin-top:6px;"><h2 class="section-title">Pergaminhos de Receitas</h2></div><div class="card-list">${raw(shopRecipes)}</div>`
    : '';

  return html`
    <div class="section-header">
      <h2 class="section-title">Loja de Fungos</h2>
    </div>
    <div class="card-list">${raw(shopSeeds)}</div>
    ${raw(recipesSection)}
    <div class="section-header" style="margin-top:6px;">
      <h2 class="section-title">Vender ao Mercado Externo</h2>
    </div>
    <div class="card-list">${raw(invHtml)}</div>
  `;
}
