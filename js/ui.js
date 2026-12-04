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

export function renderHud(state, world, now) {
  document.getElementById('gold-value').textContent = state.gold;
  document.getElementById('gnome-action-text').textContent = world.gnome.actionLabel;
  document.getElementById('queue-count').textContent = world.getQueueLength();

  const readyOrders = state.orders.filter((o) => (state.inventory[o.itemId] || 0) >= o.qty).length;
  const badge = document.getElementById('orders-badge');
  badge.textContent = readyOrders;
  badge.style.display = readyOrders > 0 ? 'inline-block' : 'none';

  const skillBadge = document.getElementById('skill-badge');
  if (skillBadge) {
    const sp = state.skillPoints || 0;
    skillBadge.textContent = sp;
    skillBadge.style.display = sp > 0 ? 'inline-block' : 'none';
  }

  // Buffs ativos
  const buffsBar = document.getElementById('buffs-bar');
  const activeBuffs = state.buffs.filter((b) => b.endsAt > now);
  buffsBar.innerHTML = activeBuffs
    .map((b) => {
      const def = BUFF_DEFS[b.id];
      if (!def) return '';
      const rem = (b.endsAt - now) / 1000;
      return `<span class="buff-chip">${def.emoji} ${def.name} (${formatTime(rem)})</span>`;
    })
    .join('');
}

export function renderQuickSeeds(state, onSelectSeed) {
  const container = document.getElementById('quick-seed-chips');
  if (!container) return;
  container.innerHTML = '';

  Object.values(MUSHROOMS).forEach((m) => {
    const qty = state.inventory[m.id] || 0;
    const btn = document.createElement('button');
    btn.className = `seed-chip ${state.selectedSeed === m.id ? 'active' : ''} ${qty === 0 ? 'empty' : ''}`;
    btn.innerHTML = `${m.emoji} ${m.name} <strong>(${qty})</strong>`;
    btn.title = `${m.desc} • Cresce em ${formatTime(m.growSeconds)} (planta 1 → colhe 2)`;
    btn.addEventListener('click', () => onSelectSeed(m.id));
    container.appendChild(btn);
  });
}

export function renderPanel(state, actions, now) {
  const body = document.getElementById('panel-body');
  if (!body) return;

  if (state.activeTab === 'farm') {
    body.innerHTML = renderFarmTab(state, now);
    bindFarmEvents(body, actions);
  } else if (state.activeTab === 'gnome') {
    body.innerHTML = renderGnomeTab(state, now);
    bindGnomeEvents(body, actions);
  } else if (state.activeTab === 'pets') {
    body.innerHTML = renderPetsTab(state, now);
    bindPetsEvents(body, actions);
  } else if (state.activeTab === 'craft') {
    body.innerHTML = renderCraftTab(state, now);
    bindCraftEvents(body, actions);
  } else if (state.activeTab === 'dungeon') {
    body.innerHTML = renderDungeonTab(state, now);
    bindDungeonEvents(body, actions);
  } else if (state.activeTab === 'orders') {
    body.innerHTML = renderOrdersTab(state);
    bindOrdersEvents(body, actions);
  } else if (state.activeTab === 'market') {
    body.innerHTML = renderMarketTab(state);
    bindMarketEvents(body, actions);
  }
}

function renderFarmTab(state, now) {
  const unlockedCount = state.plots.filter((p) => p.unlocked).length;
  const plotsHtml = state.plots
    .map((p) => {
      if (!p.unlocked) {
        const cost = getPlotUnlockCost(p.index);
        return `
          <div class="plot-mini locked" data-plot-click="${p.index}">
            <div class="item-name">🔒 Canteiro ${p.index + 1}</div>
            <div class="item-sub">Desbloquear: ${cost} 🪙</div>
          </div>
        `;
      }
      if (!p.mushroomId) {
        return `
          <div class="plot-mini" data-plot-click="${p.index}">
            <div class="item-name">🌱 Vazio #${p.index + 1}</div>
            <div class="item-sub">${p.pendingAction === 'plant' ? 'Gnomo a caminho...' : 'Clique p/ plantar'}</div>
          </div>
        `;
      }
      const m = MUSHROOMS[p.mushroomId];
      const ready = isPlotReady(p, now);
      const prog = Math.round(getPlotProgress(p, now) * 100);
      const remSec = Math.max(0, (p.readyAt - now) / 1000);
      return `
        <div class="plot-mini ${ready ? 'ready' : ''}" data-plot-click="${p.index}">
          <div class="item-name">${m.emoji} ${m.name}</div>
          <div class="item-sub">${ready ? '✨ Pronto! Clique p/ colher' : `⏳ ${formatTime(remSec)}`}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${prog}%"></div></div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section-header">
      <h2 class="section-title">Canteiros da Clareira (${unlockedCount}/9)</h2>
      <button class="btn btn-sm ${state.autoHarvest ? 'btn-primary' : ''}" id="btn-toggle-auto">
        ${state.autoHarvest ? '✅ Auto-colheita ON' : '⚙️ Auto-colheita OFF'}
      </button>
    </div>
    <p class="muted-text">Você administra as plantações e o gnomo caminha sozinho para plantar e colher em tempo real.</p>
    <div class="card-actions">
      <button class="btn btn-primary" id="btn-plant-all">🌱 Plantar vazios</button>
      <button class="btn btn-gold" id="btn-harvest-all">🍄 Colher prontos</button>
    </div>
    <div class="plots-grid">${plotsHtml}</div>
  `;
}

function bindFarmEvents(body, actions) {
  body.querySelector('#btn-toggle-auto')?.addEventListener('click', actions.toggleAutoHarvest);
  body.querySelector('#btn-plant-all')?.addEventListener('click', actions.plantAllEmpty);
  body.querySelector('#btn-harvest-all')?.addEventListener('click', actions.harvestAllReady);
  body.querySelectorAll('[data-plot-click]').forEach((el) => {
    el.addEventListener('click', () => actions.onPlotClick(Number(el.dataset.plotClick)));
  });
}

function renderCraftTab(state, now = Date.now()) {
  const filters = [
    { id: 'all', label: 'Todos' },
    { id: 'potion', label: '🧪 Poções' },
    { id: 'tea', label: '🍵 Chás' },
    { id: 'pipe', label: '💨 Erva de Cachimbo' }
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
            return `
              <div class="item-card">
                <div class="item-card-top">
                  <div class="item-name">🔥 ${rec?.emoji || '⚗️'} ${rec?.name || ''}</div>
                  <span class="tag tag-moss">${formatTime(remSec)}</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join('');

  const queueHtml =
    state.craftQueue.length > 0
      ? `
        <div class="item-card">
          <div class="item-name">📋 Fila de espera (${state.craftQueue.length})</div>
          <div class="ingredients-row">
            ${state.craftQueue
              .map((rid, i) => {
                const rec = RECIPES[rid];
                return `<span class="ing-pill">#${i + 1} ${rec?.emoji || ''} ${rec?.name || rid}</span>`;
              })
              .join('')}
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
      const isUnlocked = unlockedSet.has(r.id);
      if (!isUnlocked) {
        const lockInfo =
          r.unlockType === 'shop'
            ? `🔒 Compre o pergaminho no Mercado (${r.recipePrice} 🪙)`
            : '📜 Receita Lendária — encontrada nos Baús do Poço (a cada 3 andares)';
        return `
          <div class="item-card" style="opacity:0.72;border-style:dashed;">
            <div class="item-card-top">
              <div class="item-title-row">
                <span class="item-emoji">🔒</span>
                <div>
                  <div class="item-name">${r.name}</div>
                  <div class="item-sub">${lockInfo}</div>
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
          return `<span class="ing-pill ${have >= qty ? 'ok' : 'missing'}">${meta.emoji} ${meta.name}: ${have}/${qty}</span>`;
        })
        .join('');

      const useBtn =
        r.usableBuff && owned > 0
          ? `<button class="btn btn-sm btn-gold" data-use-buff="${r.id}">✨ Usar buff</button>`
          : '';

      return `
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${r.emoji}</span>
              <div>
                <div class="item-name">${r.name}</div>
                <div class="item-sub">${r.desc}</div>
              </div>
            </div>
            <span class="tag tag-gold">Estoque: ${owned}</span>
          </div>
          <div class="ingredients-row">${ingHtml}</div>
          <div class="card-actions">
            <span class="muted-text">Valor base: ${r.sellPrice} 🪙 • ⏳ ${formatTime(r.craftSeconds)}</span>
            <div style="display:flex;gap:6px;">
              ${useBtn}
              <button class="btn btn-sm btn-primary" data-craft="${r.id}" ${canCraft ? '' : 'disabled'}>
                ${state.activeCrafts.length >= state.craftSlots ? '🥣 Macerar (Fila)' : '🥣 Macerar & Preparar'}
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section-header">
      <h2 class="section-title">Espaços: ${state.activeCrafts.length}/${state.craftSlots} (máx. ${MAX_CRAFT_SLOTS})</h2>
      ${
        canExpand
          ? `<button class="btn btn-sm btn-gold" id="btn-expand-craft-slot" ${state.gold < slotCost ? 'disabled' : ''}>➕ +1 Espaço (${slotCost} 🪙)</button>`
          : '<span class="tag tag-moss">Máximo</span>'
      }
    </div>
    <div class="card-list">${activeSlotsHtml}${queueHtml}</div>
    <div class="filter-row">
      ${filters
        .map(
          (f) =>
            `<button class="filter-pill ${state.craftFilter === f.id ? 'active' : ''}" data-craft-filter="${f.id}">${f.label}</button>`
        )
        .join('')}
    </div>
    <div class="card-list">${cards}</div>
  `;
}

function bindCraftEvents(body, actions) {
  body.querySelector('#btn-expand-craft-slot')?.addEventListener('click', actions.upgradeCraftSlot);
  body.querySelectorAll('[data-craft-filter]').forEach((btn) => {
    btn.addEventListener('click', () => actions.setCraftFilter(btn.dataset.craftFilter));
  });
  body.querySelectorAll('[data-craft]').forEach((btn) => {
    btn.addEventListener('click', () => actions.queueCraft(btn.dataset.craft));
  });
  body.querySelectorAll('[data-use-buff]').forEach((btn) => {
    btn.addEventListener('click', () => actions.useCraftedBuff(btn.dataset.useBuff));
  });
}

function renderGnomeTab(state, now) {
  const stats = getGnomeDerivedStats(state, now);
  const hpPct = Math.max(0, Math.min(100, Math.round((state.gnomeHp / stats.hpMax) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((state.gnomeXp / state.gnomeXpNext) * 100)));
  const canSmokeHeal = !state.dungeon.active && state.gnomeHp < stats.hpMax;

  const statList = [
    { key: 'vit', name: 'Vitalidade', emoji: '❤️', val: `${stats.hpMax} HP`, bonus: '+16 HP' },
    { key: 'atk', name: 'Potência do Cachimbo', emoji: '🚬', val: `${stats.atk} ATQ`, bonus: '+3 ATQ' },
    { key: 'def', name: 'Defesa de Musgo', emoji: '🛡️', val: `${stats.def} DEF`, bonus: '+2 DEF' },
    { key: 'spd', name: 'Fôlego', emoji: '💨', val: `${stats.spd.toFixed(2)}x`, bonus: '+11% Vel.' }
  ];

  const statsHtml = statList
    .map((st) => {
      const rank = state.gnomeStats?.[st.key] || 0;
      const cost = getStatUpgradeCost(rank);
      return `
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${st.emoji}</span>
              <div>
                <div class="item-name">${st.name} (Nv.${rank})</div>
                <div class="item-sub">Atual: ${st.val} • Próx.: ${st.bonus} • Custo: ${cost} 🪙 Ouro</div>
              </div>
            </div>
            <button class="btn btn-sm btn-gold" data-upgrade-stat="${st.key}" ${state.gold < cost ? 'disabled' : ''}>
              ⬆️ ${cost} 🪙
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
      return `
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${sk.emoji}</span>
              <div>
                <div class="item-name">${sk.name} (${lvl}/${sk.maxLevel})</div>
                <div class="item-sub">${sk.desc}</div>
              </div>
            </div>
            <button class="btn btn-sm btn-primary" data-upgrade-skill="${sk.id}" ${canLearn ? '' : 'disabled'}>
              ${isMax ? 'Máx.' : lvl === 0 ? 'Aprender (1 PH)' : 'Melhorar (1 PH)'}
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="item-card">
      <div class="item-card-top">
        <div class="item-name">🧙‍♂️ Gnomo — Nível ${state.gnomeLevel}</div>
        <span class="tag tag-gold">Pontos de Habilidade: ${state.skillPoints || 0}</span>
      </div>
      <div class="item-sub">❤️ Vida: ${Math.ceil(state.gnomeHp)}/${stats.hpMax}</div>
      <div class="progress-track"><div class="progress-fill" style="width:${hpPct}%"></div></div>
      <div class="item-sub">⭐ XP: ${state.gnomeXp}/${state.gnomeXpNext}</div>
      <div class="progress-track"><div class="progress-fill gold" style="width:${xpPct}%"></div></div>
      <div class="card-actions" style="margin-top:4px;">
        <span class="muted-text">Arma: Cachimbo Mágico</span>
        <button class="btn btn-sm btn-primary" id="btn-smoke-heal" ${canSmokeHeal ? '' : 'disabled'}>
          🚬 Fumar Cachimbo (+Vida)
        </button>
      </div>
    </div>

    <div class="section-header"><h2 class="section-title">Aprimorar Status</h2></div>
    <p class="muted-text">Gasta apenas <strong>🪙 Ouro</strong> (não consome itens nem pontos de habilidade).</p>
    <div class="card-list">${statsHtml}</div>

    <div class="section-header"><h2 class="section-title">Habilidades do Cachimbo</h2></div>
    <p class="muted-text">Gasta <strong>⭐ Pontos de Habilidade (PH)</strong> — você ganha +1 PH a cada nível subido no Poço.</p>
    <div class="card-list">${skillsHtml}</div>
  `;
}

function bindGnomeEvents(body, actions) {
  body.querySelector('#btn-smoke-heal')?.addEventListener('click', actions.smokePipeHeal);
  body.querySelectorAll('[data-upgrade-stat]').forEach((btn) => {
    btn.addEventListener('click', () => actions.upgradeGnomeStat(btn.dataset.upgradeStat));
  });
  body.querySelectorAll('[data-upgrade-skill]').forEach((btn) => {
    btn.addEventListener('click', () => actions.upgradeGnomeSkill(btn.dataset.upgradeSkill));
  });
}

function renderPetsTab(state, now) {
  const unlocked = (state.dungeon.maxFloorReached || 0) >= 20 || state.firstPetEggDropped || state.pets.length > 0;

  let incubatorHtml = '';
  if (!state.incubatorOwned) {
    incubatorHtml = `
      <div class="item-card">
        <div class="item-card-top">
          <div>
            <div class="item-name">🥚 Incubadora de Ovos</div>
            <div class="item-sub">Choca até ${INCUBATOR_SLOTS} ovos por vez em tempo real (não pode ser melhorada).</div>
          </div>
          <button class="btn btn-sm btn-gold" id="btn-buy-incubator" ${state.gold < INCUBATOR_COST ? 'disabled' : ''}>
            Comprar (${INCUBATOR_COST} 🪙)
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
              return `
                <div class="item-card">
                  <div class="item-card-top">
                    <div class="item-name">🥚 Ovo Rank ${egg.rank}</div>
                    ${
                      ready
                        ? `<button class="btn btn-sm btn-primary" data-hatch-egg="${egg.id}">🐣 Chocar!</button>`
                        : `<span class="tag tag-moss">⏳ ${formatTime(remSec)}</span>`
                    }
                  </div>
                  <div class="progress-track"><div class="progress-fill gold" style="width:${pct}%"></div></div>
                </div>
              `;
            })
            .join('');

    incubatorHtml = `
      <div class="section-header">
        <h2 class="section-title">Incubadora (${state.incubatingEggs.length}/${INCUBATOR_SLOTS} — Fixo)</h2>
      </div>
      <div class="card-list">${slotsCards}</div>
    `;
  }

  const eggsHtml =
    state.petEggs.length === 0
      ? '<p class="muted-text">Nenhum ovo guardado. Derrote chefes a partir do <strong>Andar 20</strong> do Poço (100% na 1ª vez, 5% depois).</p>'
      : state.petEggs
          .map((egg) => {
            const canIncubate = state.incubatorOwned && state.incubatingEggs.length < INCUBATOR_SLOTS;
            return `
              <div class="item-card">
                <div class="item-card-top">
                  <div>
                    <div class="item-name">🥚 Ovo Misterioso — Rank ${egg.rank}</div>
                    <div class="item-sub">Tempo de incubação: ${formatTime(egg.hatchSeconds)}</div>
                  </div>
                  <button class="btn btn-sm btn-primary" data-incubate-egg="${egg.id}" ${canIncubate ? '' : 'disabled'}>
                    🔥 Incubar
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
            return `
              <div class="item-card">
                <div class="item-card-top">
                  <div class="item-title-row">
                    <span class="item-emoji">${pet.emoji}</span>
                    <div>
                      <div class="item-name">${pet.speciesName} <span class="tag tag-gold">Rank ${pet.rank}</span></div>
                      <div class="item-sub">Bônus: +${r.atkBonus} ATQ • +${r.hpBonus} HP</div>
                    </div>
                  </div>
                  <button class="btn btn-sm ${isEquipped ? 'btn-gold' : 'btn-primary'}" data-equip-pet="${pet.id}">
                    ${isEquipped ? '✅ Equipado' : 'Equipar'}
                  </button>
                </div>
              </div>
            `;
          })
          .join('');

  return `
    ${
      !unlocked
        ? `<div class="item-card"><p class="muted-text">🔒 Chegue ao <strong>Andar 20</strong> do Poço e derrote o chefão para desbloquear seu primeiro Ovo de Pet (100% garantido na 1ª vez)!</p></div>`
        : ''
    }
    ${incubatorHtml}
    <div class="section-header"><h2 class="section-title">Ovos de Pet (${state.petEggs.length})</h2></div>
    <div class="card-list">${eggsHtml}</div>
    <div class="section-header"><h2 class="section-title">Companheiros Animais (${state.pets.length})</h2></div>
    <div class="card-list">${petsHtml}</div>
  `;
}

function bindPetsEvents(body, actions) {
  body.querySelector('#btn-buy-incubator')?.addEventListener('click', actions.buyIncubator);
  body.querySelectorAll('[data-incubate-egg]').forEach((btn) => {
    btn.addEventListener('click', () => actions.incubateEgg(btn.dataset.incubateEgg));
  });
  body.querySelectorAll('[data-hatch-egg]').forEach((btn) => {
    btn.addEventListener('click', () => actions.hatchEgg(btn.dataset.hatchEgg));
  });
  body.querySelectorAll('[data-equip-pet]').forEach((btn) => {
    btn.addEventListener('click', () => actions.equipPet(btn.dataset.equipPet));
  });
}

function renderDungeonTab(state, now) {
  const stats = getGnomeDerivedStats(state, now);
  const potions = state.inventory.pocao_brilho || 0;
  const logsHtml = (state.dungeon.log || [])
    .slice(-6)
    .reverse()
    .map((line) => `<div>• ${line}</div>`)
    .join('');

  return `
    <div class="item-card">
      <div class="item-card-top">
        <div class="item-name">🕳️ Poço das Sombras</div>
        <span class="tag tag-gold">Recorde: Andar ${state.dungeon.maxFloorReached || 0}</span>
      </div>
      <p class="muted-text">
        Desça andar por andar derrotando sombras com seu cachimbo para ganhar <strong>XP</strong> e <strong>sementes raras</strong>.
      </p>
      <div class="ingredients-row">
        <span class="ing-pill ok">❤️ HP: ${Math.ceil(state.gnomeHp)}/${stats.hpMax}</span>
        <span class="ing-pill ok">🚬 ATQ: ${stats.atk}</span>
        <span class="ing-pill ${potions > 0 ? 'ok' : 'missing'}">🧪 Poções (auto ≤30%): ${potions}</span>
      </div>
      <p class="muted-text">
        • Ao morrer: volta perdendo <strong>20% do loot</strong>.<br/>
        • Pedir socorro: outro gnomo te puxa no <strong>balde</strong> sem perder loot!
      </p>
      <button class="btn btn-primary" id="btn-enter-well" ${state.dungeon.active ? 'disabled' : ''}>
        🕳️ Entrar no Poço (Acompanhar Descida)
      </button>
    </div>

    <div class="section-header"><h2 class="section-title">Diário do Poço</h2></div>
    <div class="dungeon-log">${logsHtml}</div>
  `;
}

function bindDungeonEvents(body, actions) {
  body.querySelector('#btn-enter-well')?.addEventListener('click', actions.enterWellDungeon);
}

function renderOrdersTab(state) {
  const cards = state.orders
    .map((ord) => {
      const meta = getItemMeta(ord.itemId);
      const have = state.inventory[ord.itemId] || 0;
      const canDeliver = have >= ord.qty;
      let bonusText = '';
      if (ord.bonus?.type === 'buff') {
        const b = BUFF_DEFS[ord.bonus.id];
        bonusText = `${b.emoji} Buff: ${b.name}`;
      } else if (ord.bonus?.type === 'seed') {
        const s = MUSHROOMS[ord.bonus.id];
        bonusText = `🌱 +${ord.bonus.qty} Semente de ${s.name}`;
      }

      return `
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${ord.creature.emoji}</span>
              <div>
                <div class="item-name">${ord.creature.name}</div>
                <div class="item-sub">${ord.creature.title}</div>
              </div>
            </div>
            <span class="tag tag-gold">+${ord.goldReward} 🪙</span>
          </div>
          <div class="ingredients-row">
            <span class="ing-pill ${canDeliver ? 'ok' : 'missing'}">
              Pedido: ${meta.emoji} ${meta.name} (${have}/${ord.qty})
            </span>
            ${bonusText ? `<span class="ing-pill ok">${bonusText}</span>` : ''}
          </div>
          <div class="card-actions">
            <button class="btn btn-sm" data-order-skip="${ord.id}">🔄 Novo pedido</button>
            <button class="btn btn-sm btn-primary" data-order-deliver="${ord.id}" ${canDeliver ? '' : 'disabled'}>
              📦 Entregar
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="section-header">
      <h2 class="section-title">Pedidos das Criaturas</h2>
      <span class="tag">Concluídos: ${state.stats.ordersDone}</span>
    </div>
    <p class="muted-text">Criaturas da floresta e do mercado externo pagam mais ouro e oferecem buffs ou sementes raras.</p>
    <div class="card-list">${cards}</div>
  `;
}

function bindOrdersEvents(body, actions) {
  body.querySelectorAll('[data-order-deliver]').forEach((btn) => {
    btn.addEventListener('click', () => actions.deliverOrder(btn.dataset.orderDeliver));
  });
  body.querySelectorAll('[data-order-skip]').forEach((btn) => {
    btn.addEventListener('click', () => actions.skipOrder(btn.dataset.orderSkip));
  });
}

function renderMarketTab(state) {
  const shopSeeds = Object.values(MUSHROOMS)
    .filter((m) => m.shopAvailable)
    .map((m) => {
      const owned = state.inventory[m.id] || 0;
      return `
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${m.emoji}</span>
              <div>
                <div class="item-name">${m.name}</div>
                <div class="item-sub">Cresce em ${formatTime(m.growSeconds)} (colhe 2) • Estoque: ${owned}</div>
              </div>
            </div>
            <button class="btn btn-sm btn-gold" data-buy-seed="${m.id}" ${state.gold < m.seedPrice ? 'disabled' : ''}>
              Comprar (${m.seedPrice} 🪙)
            </button>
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
            return `
              <div class="item-card">
                <div class="item-card-top">
                  <div class="item-title-row">
                    <span class="item-emoji">${meta.emoji}</span>
                    <div>
                      <div class="item-name">${meta.name} (x${qty})</div>
                      <div class="item-sub">Venda direta: ${meta.sellPrice} 🪙 cada</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button class="btn btn-sm" data-sell-one="${id}">Vender 1</button>
                    <button class="btn btn-sm btn-gold" data-sell-all="${id}">Tudo (${meta.sellPrice * qty} 🪙)</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join('');

  const shopRecipes = Object.values(RECIPES)
    .filter((r) => r.unlockType === 'shop' && !(state.unlockedRecipes || []).includes(r.id))
    .map(
      (r) => `
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">📜</span>
              <div>
                <div class="item-name">Receita: ${r.emoji} ${r.name}</div>
                <div class="item-sub">${r.desc}</div>
              </div>
            </div>
            <button class="btn btn-sm btn-gold" data-buy-recipe="${r.id}" ${state.gold < r.recipePrice ? 'disabled' : ''}>
              Comprar (${r.recipePrice} 🪙)
            </button>
          </div>
        </div>
      `
    )
    .join('');

  return `
    <div class="section-header">
      <h2 class="section-title">Loja de Fungos</h2>
    </div>
    <div class="card-list">${shopSeeds}</div>
    ${
      shopRecipes
        ? `<div class="section-header" style="margin-top:6px;"><h2 class="section-title">Pergaminhos de Receitas</h2></div><div class="card-list">${shopRecipes}</div>`
        : ''
    }
    <div class="section-header" style="margin-top:6px;">
      <h2 class="section-title">Vender ao Mercado Externo</h2>
    </div>
    <div class="card-list">${invHtml}</div>
  `;
}

function bindMarketEvents(body, actions) {
  body.querySelectorAll('[data-buy-seed]').forEach((btn) => {
    btn.addEventListener('click', () => actions.buySeed(btn.dataset.buySeed));
  });
  body.querySelectorAll('[data-buy-recipe]').forEach((btn) => {
    btn.addEventListener('click', () => actions.buyRecipe(btn.dataset.buyRecipe));
  });
  body.querySelectorAll('[data-sell-one]').forEach((btn) => {
    btn.addEventListener('click', () => actions.sellItem(btn.dataset.sellOne, 1));
  });
  body.querySelectorAll('[data-sell-all]').forEach((btn) => {
    btn.addEventListener('click', () => actions.sellItem(btn.dataset.sellAll, 'all'));
  });
}
