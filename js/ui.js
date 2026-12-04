import {
  MUSHROOMS,
  RECIPES,
  DUNGEON_FLOORS,
  BUFF_DEFS,
  getItemMeta
} from './data.js';
import {
  getPlotProgress,
  isPlotReady,
  getPlotUnlockCost,
  hasIngredients,
  getActiveBuffMultipliers,
  getGnomeUpgradeCost,
  MAX_CRAFT_SLOTS,
  getCraftSlotCost
} from './state.js';

export function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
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
    const qty = state.seeds[m.id] || 0;
    const btn = document.createElement('button');
    btn.className = `seed-chip ${state.selectedSeed === m.id ? 'active' : ''} ${qty === 0 ? 'empty' : ''}`;
    btn.innerHTML = `${m.emoji} ${m.name} <strong>(${qty})</strong>`;
    btn.title = `${m.desc} • Cresce em ${formatTime(m.growSeconds)}`;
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

  const cards = recipes
    .map((r) => {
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
                ${state.activeCrafts.length >= state.craftSlots ? '📋 Enfileirar' : '⚗️ Preparar'}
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

function renderDungeonTab(state, now) {
  const { powerMult } = getActiveBuffMultipliers(state, now);
  const effectivePower = Math.round(state.gnomePower * powerMult);
  const upgCost = getGnomeUpgradeCost(state);

  let activeBlock = '';
  if (state.dungeon.active) {
    const floor = DUNGEON_FLOORS.find((f) => f.id === state.dungeon.floorId);
    const total = Math.max(1000, state.dungeon.endsAt - state.dungeon.startedAt);
    const pct = Math.min(100, Math.round(((now - state.dungeon.startedAt) / total) * 100));
    const enemyPct = Math.max(
      0,
      Math.round((state.dungeon.enemyHp / Math.max(1, state.dungeon.enemyHpMax)) * 100)
    );
    activeBlock = `
      <div class="item-card">
        <div class="item-card-top">
          <div class="item-name">⚔️ Explorando: ${floor?.name || 'Poço'}</div>
          <span class="tag tag-ember">${pct}%</span>
        </div>
        <div class="item-sub">${floor?.enemy.emoji} ${floor?.enemy.name} — HP ${Math.ceil(state.dungeon.enemyHp)}/${state.dungeon.enemyHpMax}</div>
        <div class="progress-track"><div class="progress-fill hp" style="width:${enemyPct}%"></div></div>
        <div class="item-sub">Progresso da expedição</div>
        <div class="progress-track"><div class="progress-fill gold" style="width:${pct}%"></div></div>
      </div>
    `;
  }

  const floorsHtml = DUNGEON_FLOORS.map((f) => {
    const rewardsText = f.lootTable
      .map((l) => (l.type === 'seed' ? `🌱 ${MUSHROOMS[l.id].name}` : `${getItemMeta(l.id).emoji} ${getItemMeta(l.id).name}`))
      .join(' • ');

    return `
      <div class="item-card">
        <div class="item-card-top">
          <div class="item-title-row">
            <span class="item-emoji">${f.enemy.emoji}</span>
            <div>
              <div class="item-name">${f.name} (${f.depth})</div>
              <div class="item-sub">Inimigo: ${f.enemy.name} • Força rec.: ${f.recommendedPower}</div>
            </div>
          </div>
          <span class="tag tag-gold">${f.goldRange[0]}-${f.goldRange[1]} 🪙</span>
        </div>
        <div class="item-sub">Saques possíveis: ${rewardsText}</div>
        <div class="card-actions">
          <span class="muted-text">Duração: ${f.durationSec}s</span>
          <button class="btn btn-sm btn-primary" data-dungeon-start="${f.id}" ${state.dungeon.active ? 'disabled' : ''}>
            🕳️ Enviar Gnomo
          </button>
        </div>
      </div>
    `;
  }).join('');

  const logsHtml = (state.dungeon.log || [])
    .slice(-5)
    .reverse()
    .map((line) => `<div>• ${line}</div>`)
    .join('');

  return `
    <div class="section-header">
      <h2 class="section-title">Masmorra do Poço</h2>
      <span class="tag tag-moss">⚔️ Força: ${effectivePower} (Nv.${state.gnomeLevel})</span>
    </div>
    <div class="card-actions">
      <span class="muted-text">Melhore o cajado e a lanterna do gnomo para descer mais fundo.</span>
      <button class="btn btn-sm btn-gold" id="btn-upgrade-gnome" ${state.gold < upgCost ? 'disabled' : ''}>
        ⬆️ Treinar Gnomo (${upgCost} 🪙)
      </button>
    </div>
    ${activeBlock}
    <div class="card-list">${floorsHtml}</div>
    <div class="dungeon-log">${logsHtml}</div>
  `;
}

function bindDungeonEvents(body, actions) {
  body.querySelector('#btn-upgrade-gnome')?.addEventListener('click', actions.upgradeGnome);
  body.querySelectorAll('[data-dungeon-start]').forEach((btn) => {
    btn.addEventListener('click', () => actions.startDungeon(btn.dataset.dungeonStart));
  });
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
      const owned = state.seeds[m.id] || 0;
      return `
        <div class="item-card">
          <div class="item-card-top">
            <div class="item-title-row">
              <span class="item-emoji">${m.emoji}</span>
              <div>
                <div class="item-name">Semente de ${m.name}</div>
                <div class="item-sub">Cresce em ${formatTime(m.growSeconds)} • Você tem: ${owned}</div>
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

  return `
    <div class="section-header">
      <h2 class="section-title">Loja de Sementes</h2>
    </div>
    <div class="card-list">${shopSeeds}</div>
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
  body.querySelectorAll('[data-sell-one]').forEach((btn) => {
    btn.addEventListener('click', () => actions.sellItem(btn.dataset.sellOne, 1));
  });
  body.querySelectorAll('[data-sell-all]').forEach((btn) => {
    btn.addEventListener('click', () => actions.sellItem(btn.dataset.sellAll, 'all'));
  });
}
