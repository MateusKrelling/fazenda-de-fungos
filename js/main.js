import { MUSHROOMS, RECIPES, GNOME_SKILLS, INCUBATOR_COST, INCUBATOR_SLOTS, BUFF_DEFS, getItemMeta } from './data.js';
import {
  loadState,
  saveState,
  serializeState,
  parseAndValidateSaveJson,
  resetSavedState,
  createInitialState,
  getActiveBuffMultipliers,
  addBuff,
  isPlotReady,
  getPlotUnlockCost,
  generateOrder,
  ensureDailyOrder,
  hasIngredients,
  consumeIngredients,
  addItem,
  addSeed,
  getGnomeDerivedStats,
  getStatUpgradeCost,
  MAX_CRAFT_SLOTS,
  getCraftSlotCost
} from './state.js';
import {
  SAVE_KEY,
  SAVE_INTERVAL_MS,
  UI_TICK_MS,
  PIPE_HEAL_RATIO,
  HARVEST_YIELD
} from './config.js';
import { ForestWorld, STATIONS, getPlotRects } from './world.js';
import { DungeonController } from './dungeon.js';
import { MortarController } from './mortar.js';
import {
  initPanelDelegation,
  renderHud,
  renderQuickSeeds,
  renderPanel,
  updatePanelLive,
  showToast,
  showDungeonSummaryModal,
  closeDungeonSummaryModal,
  showWelcomeBackModal,
  closeWelcomeBackModal
} from './ui.js';
import { uiSpriteImg } from './assets.js';
import { html, raw } from './utils/html.js';

// Referências DOM no topo do módulo
const canvas = document.getElementById('world-canvas');
const menuDrawer = document.getElementById('menu-drawer');
const drawerTitle = document.getElementById('drawer-title');
const settingsModal = document.getElementById('settings-modal');
const confirmModal = document.getElementById('confirm-modal');
const confirmTitle = document.getElementById('confirm-title');
const confirmMessage = document.getElementById('confirm-message');
const confirmExportBtn = document.getElementById('btn-confirm-export');
const confirmOkBtn = document.getElementById('btn-confirm-ok');
const confirmCancelBtn = document.getElementById('btn-confirm-cancel');
const importInput = document.getElementById('input-import-save');

let pendingConfirmAction = null;
const startupNotices = [];
let hadExistingSave = false;
try {
  hadExistingSave = Boolean(localStorage.getItem(SAVE_KEY));
} catch {
  hadExistingSave = false;
}
let state = loadState({
  onNotice: (msg) => startupNotices.push(msg)
});
const loadedLastSavedAt = state.lastSavedAt;
ensureDailyOrder(state);

const plotRects = getPlotRects();

const MENU_TITLES = {
  farm: { icon: 'ui-icone-canteiros', text: 'Canteiros da Clareira' },
  gnome: { icon: 'fazenda-gnomo-heroi', text: 'Gnomo — Status & Habilidades' },
  pets: { icon: 'ui-icone-pets', text: 'Companheiros Animais & Incubadora' },
  craft: { icon: 'fazenda-pilao-alquimia', text: 'Alquimia, Chás & Cachimbo' },
  dungeon: { icon: 'ui-icone-poco', text: 'Masmorra do Poço' },
  orders: { icon: 'fazenda-ui-pergaminho-pedido', text: 'Pedidos das Criaturas' },
  market: { icon: 'ui-icone-mercado', text: 'Mercado Externo & Fungos' }
};

let openMenu = null;

function persistState() {
  return saveState(state, (errMsg) => showToast(errMsg));
}

function exportSaveFile() {
  const json = serializeState(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bosque-dos-esporos-save-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('📤 Save exportado!');
}

function openConfirmDialog({ title, message, showExport = false, onConfirm }) {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmExportBtn.classList.toggle('hidden', !showExport);
  pendingConfirmAction = onConfirm;
  confirmModal.classList.remove('hidden');
}

function closeConfirmDialog() {
  pendingConfirmAction = null;
  confirmModal.classList.add('hidden');
}

const toggleControlBtn = document.getElementById('btn-toggle-control');

function updateControlButton(isManual) {
  if (!toggleControlBtn) return;
  toggleControlBtn.textContent = isManual ? '🚶 Manual' : '🤖 Auto';
  toggleControlBtn.classList.toggle('active', isManual);
}

const world = new ForestWorld(canvas, state, {
  onPlotClick: (index) => handlePlotClick(index),
  onOpenMenu: (menu) => setOpenMenu(menu),
  onControlModeChange: (isManual) => updateControlButton(isManual)
});

const dungeonCtrl = new DungeonController(state, {
  onNotify: (msg) => showToast(msg),
  onRefresh: () => refreshUI(),
  onSummary: (summary) => showDungeonSummaryModal(summary)
});

const mortarCtrl = new MortarController((recipeId) => {
  commitCraftAfterMortar(recipeId);
});

function setOpenMenu(menu) {
  openMenu = menu;

  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.menu === openMenu);
  });

  if (!openMenu) {
    menuDrawer.classList.add('hidden');
    return;
  }

  state.activeTab = openMenu;
  const titleMeta = MENU_TITLES[openMenu];
  drawerTitle.innerHTML = titleMeta
    ? html`${raw(uiSpriteImg(titleMeta.icon, 22))} ${titleMeta.text}`
    : 'Menu';
  menuDrawer.classList.remove('hidden');
  refreshUI();
}

function toggleMenu(menu) {
  setOpenMenu(openMenu === menu ? null : menu);
}

function handlePlotClick(index) {
  const plot = state.plots[index];
  if (!plot) return;

  if (!plot.unlocked) {
    const cost = getPlotUnlockCost(index);
    if (state.gold < cost) {
      showToast(`Precisa de ${cost} ouro para desbloquear este canteiro.`);
      return;
    }
    state.gold -= cost;
    plot.unlocked = true;
    const rect = plotRects[index];
    world.spawnBurst(rect.cx, rect.cy, '#e0b354', 14);
    world.spawnFloatingText(rect.cx, rect.cy - 10, 'Novo canteiro!', '#f5df9c');
    showToast(`Canteiro #${index + 1} desbloqueado!`);
    persistState();
    refreshUI();
    return;
  }

  if (isPlotReady(plot)) {
    queueHarvest(index);
    return;
  }

  if (!plot.mushroomId && !plot.pendingAction) {
    queuePlant(index, state.selectedSeed);
  }
}

function queuePlant(plotIndex, seedId) {
  const plot = state.plots[plotIndex];
  const m = MUSHROOMS[seedId];
  if (!plot || !plot.unlocked || plot.mushroomId || plot.pendingAction || !m) return;

  if ((state.inventory[seedId] || 0) <= 0) {
    showToast(`Sem ${m.name} no estoque. Compre no Mercado ou abra baús no Poço!`);
    return;
  }

  state.inventory[seedId] -= 1;
  plot.pendingAction = 'plant';
  const rect = plotRects[plotIndex];

  world.enqueueTask({
    type: 'plant',
    x: rect.cx,
    y: rect.cy + 14,
    duration: 0.85,
    movingLabel: `Indo plantar ${m.emoji}`,
    workingLabel: `Plantando ${m.emoji}`,
    onComplete: () => {
      const now = Date.now();
      const { growMult } = getActiveBuffMultipliers(state, now);
      plot.mushroomId = seedId;
      plot.plantedAt = now;
      plot.readyAt = now + Math.round((m.growSeconds * 1000) / growMult);
      plot.pendingAction = null;
      world.spawnBurst(rect.cx, rect.cy, '#a8845c', 8);
      world.spawnFloatingText(rect.cx, rect.cy - 12, `🌱 ${m.name}`, '#d9f5d0');
      persistState();
      refreshUI();
    }
  });

  refreshUI();
}

function queueHarvest(plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !isPlotReady(plot) || plot.pendingAction === 'harvest') return;

  const m = MUSHROOMS[plot.mushroomId];
  plot.pendingAction = 'harvest';
  const rect = plotRects[plotIndex];

  world.enqueueTask({
    type: 'harvest',
    x: rect.cx,
    y: rect.cy + 14,
    duration: 0.75,
    movingLabel: `Indo colher ${m.emoji}`,
    workingLabel: `Colhendo ${m.emoji}`,
    onComplete: () => {
      addItem(state, m.id, HARVEST_YIELD);
      state.stats.harvested += HARVEST_YIELD;
      plot.mushroomId = null;
      plot.plantedAt = null;
      plot.readyAt = null;
      plot.pendingAction = null;

      world.spawnBurst(rect.cx, rect.cy, m.capColor, 12);
      world.spawnFloatingText(rect.cx, rect.cy - 14, `+${HARVEST_YIELD} ${m.emoji}`, '#fff2bd');
      persistState();
      refreshUI();
    }
  });
}

function promoteCraftQueue(now = Date.now()) {
  while (state.activeCrafts.length < state.craftSlots && state.craftQueue.length > 0) {
    const nextRecipeId = state.craftQueue.shift();
    const rec = RECIPES[nextRecipeId];
    if (!rec) continue;
    state.activeCrafts.push({
      id: `cr_${now}_${Math.floor(Math.random() * 10000)}`,
      recipeId: rec.id,
      startedAt: now,
      endsAt: now + rec.craftSeconds * 1000
    });
  }
}

function queueCraft(recipeId) {
  const recipe = RECIPES[recipeId];
  if (!recipe || !hasIngredients(state, recipe.ingredients)) return;
  mortarCtrl.open(recipeId);
}

function commitCraftAfterMortar(recipeId) {
  const recipe = RECIPES[recipeId];
  if (!recipe || !hasIngredients(state, recipe.ingredients)) return;

  consumeIngredients(state, recipe.ingredients);
  const willQueue = state.activeCrafts.length >= state.craftSlots;
  showToast(
    willQueue
      ? `🥣 Ingredientes macerados! ${recipe.name} entrou na fila da alquimia.`
      : `🥣 Ingredientes macerados! Gnomo foi colocar ${recipe.name} no caldeirão!`
  );

  world.enqueueTask({
    type: 'craft',
    x: STATIONS.alchemy.x + 26,
    y: STATIONS.alchemy.y + 10,
    duration: 0.9,
    movingLabel: 'Indo à Alquimia',
    workingLabel: `Preparando ${recipe.emoji}`,
    onComplete: () => {
      const now = Date.now();
      state.craftQueue.push(recipe.id);
      promoteCraftQueue(now);
      world.spawnBurst(STATIONS.alchemy.x, STATIONS.alchemy.y - 10, '#58c9b9', 10);
      persistState();
      refreshUI();
    }
  });

  refreshUI();
}

function updateCraft(now, { silent = false } = {}) {
  let completedCount = 0;
  let promoted = false;

  while (true) {
    const finished = [];
    const remaining = [];

    for (const job of state.activeCrafts) {
      if (job.endsAt <= now) {
        finished.push(job);
      } else {
        remaining.push(job);
      }
    }

    if (finished.length === 0) break;

    finished.sort((a, b) => a.endsAt - b.endsAt);
    state.activeCrafts = remaining;

    for (const job of finished) {
      const recipe = RECIPES[job.recipeId];
      if (recipe) {
        addItem(state, recipe.id, 1);
        state.stats.crafted += 1;
        completedCount += 1;
        if (!silent) {
          world.spawnBurst(STATIONS.alchemy.x, STATIONS.alchemy.y - 10, '#58c9b9', 14);
          world.spawnFloatingText(STATIONS.alchemy.x, STATIONS.alchemy.y - 26, `+1 ${recipe.emoji}`, '#b8fff3');
          showToast(`Preparo concluído: ${recipe.emoji} ${recipe.name}!`);
        }
      }

      if (state.activeCrafts.length < state.craftSlots && state.craftQueue.length > 0) {
        const nextRecipeId = state.craftQueue.shift();
        const nextRec = RECIPES[nextRecipeId];
        if (nextRec) {
          state.activeCrafts.push({
            id: `cr_${job.endsAt}_${Math.floor(Math.random() * 10000)}`,
            recipeId: nextRec.id,
            startedAt: job.endsAt,
            endsAt: job.endsAt + nextRec.craftSeconds * 1000
          });
          promoted = true;
        }
      }
    }
  }

  if (state.activeCrafts.length < state.craftSlots && state.craftQueue.length > 0) {
    promoteCraftQueue(now);
    promoted = true;
  }

  if (completedCount > 0 || promoted) {
    persistState();
    if (!silent) refreshUI();
  }

  return completedCount;
}

function useCraftedBuff(recipeId) {
  const recipe = RECIPES[recipeId];
  if (!recipe?.usableBuff || (state.inventory[recipeId] || 0) <= 0) return;

  state.inventory[recipeId] -= 1;
  addBuff(state, recipe.usableBuff);
  const buff = BUFF_DEFS[recipe.usableBuff];
  showToast(`Buff ativado: ${buff.emoji} ${buff.name} (${buff.desc})!`);
  persistState();
  refreshUI();
}

function deliverOrder(orderId) {
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return;
  const ord = state.orders[idx];
  if (!ord || ord.waitingUntil) return;
  if ((state.inventory[ord.itemId] || 0) < ord.qty) return;

  state.inventory[ord.itemId] -= ord.qty;
  world.onOrderDelivered?.(idx, ord);
  const now = Date.now();
  state.orders.splice(idx, 1, {
    id: `wait_${now}_${idx}`,
    waitingUntil: now + 60000
  });

  world.enqueueTask({
    type: 'order',
    x: STATIONS.market.x - 10,
    y: STATIONS.market.y + 16,
    duration: 0.9,
    movingLabel: 'Entregando pedido',
    workingLabel: 'Negociando 🪙',
    onComplete: () => {
      const { goldMult } = getActiveBuffMultipliers(state);
      const rewardGold = Math.round(ord.goldReward * goldMult);
      state.gold += rewardGold;
      state.stats.ordersDone += 1;

      let extraMsg = '';
      if (ord.bonus?.type === 'buff') {
        addBuff(state, ord.bonus.id);
        const b = BUFF_DEFS[ord.bonus.id];
        extraMsg = ` + Buff ${b.name}!`;
      } else if (ord.bonus?.type === 'seed') {
        addSeed(state, ord.bonus.id, ord.bonus.qty);
        extraMsg = ` + ${MUSHROOMS[ord.bonus.id].name}!`;
      }

      world.spawnBurst(STATIONS.market.x, STATIONS.market.y - 10, '#e0b354', 14);
      world.spawnFloatingText(STATIONS.market.x, STATIONS.market.y - 26, `+${rewardGold} 🪙`, '#ffe58f');
      showToast(`Pedido de ${ord.creature.name} entregue! +${rewardGold} ouro${extraMsg}`);
      persistState();
      refreshUI();
    }
  });

  persistState();
  refreshUI();
}

function updateWaitingOrders(now = Date.now()) {
  let arrived = false;
  for (let i = 0; i < state.orders.length; i++) {
    const ord = state.orders[i];
    if (ord && ord.waitingUntil && now >= ord.waitingUntil) {
      const next = generateOrder(state);
      state.orders[i] = next;
      world.onOrderArrived?.(i, next);
      arrived = true;
    }
  }
  if (arrived) {
    persistState();
    refreshUI();
  }
  return arrived;
}

function deliverDailyOrder() {
  const daily = state.daily;
  if (!daily?.order || daily.completed) return;
  const ord = daily.order;
  if ((state.inventory[ord.itemId] || 0) < ord.qty) return;

  state.inventory[ord.itemId] -= ord.qty;
  daily.completed = true;
  daily.streak = (daily.streak || 0) + 1;

  world.enqueueTask({
    type: 'order',
    x: STATIONS.market.x - 10,
    y: STATIONS.market.y + 16,
    duration: 0.9,
    movingLabel: 'Entregando Correio da Manhã',
    workingLabel: 'Negociando 🪙',
    onComplete: () => {
      const { goldMult } = getActiveBuffMultipliers(state);
      const rewardGold = Math.round(ord.goldReward * goldMult);
      state.gold += rewardGold;
      state.stats.ordersDone += 1;

      let extraMsg = '';
      if (ord.bonus?.type === 'seed' && MUSHROOMS[ord.bonus.id]) {
        addSeed(state, ord.bonus.id, ord.bonus.qty);
        extraMsg = ` + ${MUSHROOMS[ord.bonus.id].name}!`;
      }

      world.spawnBurst(STATIONS.market.x, STATIONS.market.y - 10, '#e8be5a', 18);
      world.spawnFloatingText(STATIONS.market.x, STATIONS.market.y - 26, `+${rewardGold} 🪙`, '#ffe58f');
      showToast(`Correio da Manhã entregue! +${rewardGold} ouro${extraMsg} (${daily.streak}d seguidos)`);
      persistState();
      refreshUI();
    }
  });

  persistState();
  refreshUI();
}

function harvestAndReplantAll() {
  state.plots.forEach((p) => {
    if (isPlotReady(p) && p.pendingAction !== 'harvest') {
      queueHarvest(p.index);
    }
  });
  state.plots.forEach((p) => {
    if (p.unlocked && !p.mushroomId && !p.pendingAction) {
      queuePlant(p.index, state.selectedSeed);
    }
  });
}

const actions = {
  onPlotClick: handlePlotClick,
  toggleAutoHarvest: () => {
    state.autoHarvest = !state.autoHarvest;
    persistState();
    refreshUI();
  },
  plantAllEmpty: () => {
    state.plots.forEach((p) => {
      if (p.unlocked && !p.mushroomId && !p.pendingAction) {
        queuePlant(p.index, state.selectedSeed);
      }
    });
  },
  harvestAllReady: () => {
    state.plots.forEach((p) => {
      if (isPlotReady(p) && p.pendingAction !== 'harvest') {
        queueHarvest(p.index);
      }
    });
  },
  harvestAndReplantAll,
  setCraftFilter: (filter) => {
    state.craftFilter = filter;
    refreshUI();
  },
  queueCraft,
  upgradeCraftSlot: () => {
    if (state.craftSlots >= MAX_CRAFT_SLOTS) return;
    const cost = getCraftSlotCost(state);
    if (state.gold < cost) return;
    state.gold -= cost;
    state.craftSlots += 1;
    promoteCraftQueue(Date.now());
    showToast(`Bancada expandida para ${state.craftSlots} espaços de preparo!`);
    persistState();
    refreshUI();
  },
  useCraftedBuff,
  enterWellDungeon: () => {
    setOpenMenu(null);
    dungeonCtrl.enter();
  },
  smokePipeHeal: () => {
    if (state.dungeon.active) return;
    const { hpMax } = getGnomeDerivedStats(state);
    if (state.gnomeHp >= hpMax) return;
    const healAmt = Math.round(hpMax * PIPE_HEAL_RATIO);
    state.gnomeHp = Math.min(hpMax, state.gnomeHp + healAmt);
    world.spawnBurst(world.gnome.x, world.gnome.y - 14, '#c8f0e2', 12);
    world.spawnFloatingText(world.gnome.x, world.gnome.y - 28, `🚬 +${healAmt} HP`, '#9df5b6');
    showToast(`O gnomo fumou seu cachimbo e recuperou +${healAmt} HP!`);
    persistState();
    refreshUI();
  },
  upgradeGnomeStat: (statKey) => {
    const rank = state.gnomeStats?.[statKey] || 0;
    const cost = getStatUpgradeCost(rank);
    if (state.gold < cost) return;
    state.gold -= cost;
    state.gnomeStats[statKey] = rank + 1;
    const { hpMax } = getGnomeDerivedStats(state);
    state.gnomeHpMax = hpMax;
    if (statKey === 'vit') state.gnomeHp = Math.min(hpMax, state.gnomeHp + 16);
    persistState();
    refreshUI();
  },
  upgradeGnomeSkill: (skillId) => {
    const sk = GNOME_SKILLS[skillId];
    if (!sk || (state.skillPoints || 0) <= 0) return;
    const cur = state.gnomeSkills?.[skillId] || 0;
    if (cur >= sk.maxLevel) return;
    state.skillPoints -= 1;
    state.gnomeSkills[skillId] = cur + 1;
    showToast(`Habilidade ${sk.emoji} ${sk.name} aprimorada para Nível ${cur + 1}!`);
    persistState();
    refreshUI();
  },
  buyIncubator: () => {
    if (state.incubatorOwned || state.gold < INCUBATOR_COST) return;
    state.gold -= INCUBATOR_COST;
    state.incubatorOwned = true;
    showToast('🥚 Incubadora comprada! Agora você pode chocar até 2 ovos por vez.');
    persistState();
    refreshUI();
  },
  incubateEgg: (eggId) => {
    if (!state.incubatorOwned || state.incubatingEggs.length >= INCUBATOR_SLOTS) return;
    const idx = state.petEggs.findIndex((e) => e.id === eggId);
    if (idx === -1) return;
    const [egg] = state.petEggs.splice(idx, 1);
    const now = Date.now();
    state.incubatingEggs.push({
      ...egg,
      startedAt: now,
      endsAt: now + egg.hatchSeconds * 1000
    });
    showToast(`🥚 Ovo Rank ${egg.rank} colocado na incubadora!`);
    persistState();
    refreshUI();
  },
  hatchEgg: (eggId) => {
    const idx = state.incubatingEggs.findIndex((e) => e.id === eggId);
    if (idx === -1) return;
    const egg = state.incubatingEggs[idx];
    if (Date.now() < egg.endsAt) return;
    state.incubatingEggs.splice(idx, 1);
    const pet = {
      id: `pet_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      rank: egg.rank,
      speciesName: egg.speciesName,
      emoji: egg.emoji
    };
    state.pets.push(pet);
    if (!state.equippedPetId) state.equippedPetId = pet.id;
    showToast(`🐣 Nasceu ${pet.emoji} ${pet.speciesName} (Rank ${pet.rank})!`);
    persistState();
    refreshUI();
  },
  equipPet: (petId) => {
    state.equippedPetId = state.equippedPetId === petId ? null : petId;
    const { hpMax } = getGnomeDerivedStats(state);
    state.gnomeHpMax = hpMax;
    state.gnomeHp = Math.min(state.gnomeHp, hpMax);
    persistState();
    refreshUI();
  },
  deliverOrder,
  deliverDailyOrder,
  skipOrder: (orderId) => {
    const ORDER_SKIP_COOLDOWN_MS = 30000;
    const now = Date.now();
    const remainingMs = ORDER_SKIP_COOLDOWN_MS - (now - (state.lastOrderSkipAt || 0));
    if (remainingMs > 0) {
      showToast(`⏳ Aguarde ${Math.ceil(remainingMs / 1000)}s para trocar de pedido novamente.`);
      return;
    }
    const idx = state.orders.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      state.orders[idx] = generateOrder(state);
      state.lastOrderSkipAt = now;
      persistState();
      refreshUI();
    }
  },
  buySeed: (seedId, qty = 1) => {
    const m = MUSHROOMS[seedId];
    const count = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = m ? m.seedPrice * count : 0;
    if (!m || state.gold < totalCost) return;
    state.gold -= totalCost;
    addSeed(state, seedId, count);
    persistState();
    refreshUI();
  },
  buyRecipe: (recipeId) => {
    const rec = RECIPES[recipeId];
    if (!rec || rec.unlockType !== 'shop') return;
    if ((state.unlockedRecipes || []).includes(recipeId)) return;
    if (state.gold < rec.recipePrice) return;
    state.gold -= rec.recipePrice;
    state.unlockedRecipes.push(recipeId);
    showToast(`📜 Receita desbloqueada: ${rec.emoji} ${rec.name}!`);
    persistState();
    refreshUI();
  },
  sellItem: (itemId, mode) => {
    const have = state.inventory[itemId] || 0;
    if (have <= 0) return;
    const qty = mode === 'all' ? have : Math.min(have, Number(mode) || 1);
    const meta = getItemMeta(itemId);
    const { goldMult } = getActiveBuffMultipliers(state);
    const earned = Math.round(meta.sellPrice * qty * goldMult);
    state.inventory[itemId] -= qty;
    state.gold += earned;
    world.spawnFloatingText(STATIONS.market.x, STATIONS.market.y - 20, `+${earned} 🪙`, '#ffe58f');
    persistState();
    refreshUI();
  }
};

function refreshUI() {
  const now = Date.now();
  renderQuickSeeds(
    state,
    (seedId) => {
      state.selectedSeed = seedId;
      refreshUI();
    },
    harvestAndReplantAll
  );
  renderHud(state, world, now);
  if (openMenu) {
    renderPanel(state, actions, now);
  }
}

initPanelDelegation(actions);

// Eventos do dock, câmera e modais
document.querySelectorAll('.dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => toggleMenu(btn.dataset.menu));
});
document.getElementById('btn-close-drawer').addEventListener('click', () => setOpenMenu(null));
toggleControlBtn?.addEventListener('click', () => {
  world.setManualMode(!world.manualMode);
});
document.getElementById('btn-focus-gnome').addEventListener('click', () => world.focusOnGnome());
document.getElementById('btn-zoom-in').addEventListener('click', () => world.adjustZoom(0.15));
document.getElementById('btn-zoom-out').addEventListener('click', () => world.adjustZoom(-0.15));
document.getElementById('btn-rescue-bucket').addEventListener('click', () => dungeonCtrl.rescueWithBucket());
document.getElementById('btn-close-dungeon-summary')?.addEventListener('click', closeDungeonSummaryModal);
document.getElementById('btn-dungeon-summary-ok')?.addEventListener('click', closeDungeonSummaryModal);
document.getElementById('dungeon-summary-modal')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeDungeonSummaryModal();
});
document.getElementById('btn-close-welcome-back')?.addEventListener('click', closeWelcomeBackModal);
document.getElementById('btn-welcome-back-ok')?.addEventListener('click', closeWelcomeBackModal);
document.getElementById('welcome-back-modal')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeWelcomeBackModal();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    setOpenMenu(null);
    settingsModal.classList.add('hidden');
    closeConfirmDialog();
    closeDungeonSummaryModal();
    closeWelcomeBackModal();
    if (mortarCtrl.active) mortarCtrl.close();
  }
});

document.getElementById('btn-save-reset').addEventListener('click', () => {
  settingsModal.classList.remove('hidden');
});
document.getElementById('btn-close-settings').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});
document.getElementById('btn-manual-save').addEventListener('click', () => {
  if (persistState()) showToast('Progresso salvo!');
  settingsModal.classList.add('hidden');
});
document.getElementById('btn-export-save').addEventListener('click', () => {
  exportSaveFile();
});
document.getElementById('btn-import-save').addEventListener('click', () => {
  importInput.value = '';
  importInput.click();
});
importInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const res = parseAndValidateSaveJson(text);
    if (!res.ok) {
      showToast(`❌ Arquivo de save inválido: ${res.error}`);
      return;
    }
    settingsModal.classList.add('hidden');
    openConfirmDialog({
      title: '📥 Importar save',
      message: 'Isso vai substituir o progresso atual da sua fazenda pelo arquivo selecionado. Deseja continuar?',
      showExport: true,
      onConfirm: () => {
        state = res.state;
        world.state = state;
        dungeonCtrl.state = state;
        world.taskQueue = [];
        world.currentTask = null;
        persistState();
        showToast('✅ Save importado com sucesso!');
        refreshUI();
      }
    });
  } catch {
    showToast('❌ Não foi possível ler o arquivo selecionado.');
  }
});

document.getElementById('btn-reset-game').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
  openConfirmDialog({
    title: '🗑️ Reiniciar fazenda',
    message: 'Todo o seu progresso (canteiros, ouro, receitas, gnomo e pets) será apagado permanentemente. Deseja continuar?',
    showExport: true,
    onConfirm: () => {
      resetSavedState();
      state = createInitialState();
      world.state = state;
      dungeonCtrl.state = state;
      world.taskQueue = [];
      world.currentTask = null;
      showToast('Fazenda reiniciada!');
      refreshUI();
    }
  });
});

confirmExportBtn.addEventListener('click', () => exportSaveFile());
confirmCancelBtn.addEventListener('click', closeConfirmDialog);
document.getElementById('btn-close-confirm').addEventListener('click', closeConfirmDialog);
confirmOkBtn.addEventListener('click', () => {
  const fn = pendingConfirmAction;
  closeConfirmDialog();
  if (fn) fn();
});

// Tela inicial com história (oculta automaticamente para saves recorrentes)
const welcomeScreen = document.getElementById('welcome-screen');
if (hadExistingSave) {
  welcomeScreen?.classList.add('hidden');
}
document.getElementById('btn-start-game')?.addEventListener('click', () => {
  welcomeScreen?.classList.add('hidden');
});

// Salva ao ocultar aba e recupera progresso em segundo plano ao voltar
let hiddenAt = null;
let lastDungeonTickAt = Date.now();

function catchUpDungeonIfBehind(now, thresholdSec = 0.6) {
  if (!state.dungeon.active) {
    lastDungeonTickAt = now;
    return false;
  }
  const elapsedSec = (now - lastDungeonTickAt) / 1000;
  if (elapsedSec >= thresholdSec) {
    lastDungeonTickAt = now;
    dungeonCtrl.catchUpOffline(elapsedSec, now);
    return true;
  }
  return false;
}

function handleReturnToGame() {
  const now = Date.now();
  const elapsedSec = hiddenAt ? (now - hiddenAt) / 1000 : 0;
  hiddenAt = null;

  // Conclui tarefas pendentes do gnomo apenas se o jogador ficou fora tempo suficiente (>= 8s)
  if (elapsedSec >= 8) {
    world.flushPendingTasks();
  }
  ensureDailyOrder(state, now);
  updateWaitingOrders(now);
  updateCraft(now);
  catchUpDungeonIfBehind(now, 0.25);
  if (state.autoHarvest && !state.dungeon.active) {
    for (const p of state.plots) {
      if (isPlotReady(p, now) && p.pendingAction !== 'harvest') {
        queueHarvest(p.index);
      }
    }
    if (elapsedSec >= 8) {
      world.flushPendingTasks();
    }
  }
  persistState();
  refreshUI();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
    persistState();
  } else if (document.visibilityState === 'visible') {
    handleReturnToGame();
  }
});
window.addEventListener('focus', () => {
  const now = Date.now();
  if (catchUpDungeonIfBehind(now, 0.4)) {
    persistState();
    refreshUI();
  }
});
function flushAndPersistOnExit() {
  world.flushPendingTasks();
  persistState();
}
window.addEventListener('pagehide', flushAndPersistOnExit);
window.addEventListener('beforeunload', flushAndPersistOnExit);

// Loop de animação (60fps) + tick de jogo (500ms)
let lastFrame = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastFrame) / 1000);
  lastFrame = ts;
  const now = Date.now();

  world.update(dt, now);
  world.render(now);
  if (!catchUpDungeonIfBehind(now, 0.6)) {
    dungeonCtrl.update(dt, now);
    lastDungeonTickAt = now;
  }
  dungeonCtrl.render(now);
  mortarCtrl.update(dt);
  mortarCtrl.render();
  requestAnimationFrame(frame);
}

setInterval(() => {
  const now = Date.now();
  const dailyChanged = ensureDailyOrder(state, now);
  updateWaitingOrders(now);
  updateCraft(now);

  // Mantém o Poço avançando em tempo real mesmo quando a aba está em segundo plano (rAF pausado)
  if (catchUpDungeonIfBehind(now, 0.85)) {
    persistState();
  }

  if (state.autoHarvest && !state.dungeon.active) {
    for (const p of state.plots) {
      if (isPlotReady(p, now) && p.pendingAction !== 'harvest') {
        queueHarvest(p.index);
      }
    }
  }

  renderHud(state, world, now);
  if (openMenu) {
    const needsFullRender = updatePanelLive(state, now) || dailyChanged;
    if (needsFullRender) {
      renderPanel(state, actions, now);
    }
  }
}, UI_TICK_MS);

setInterval(() => persistState(), SAVE_INTERVAL_MS);

// Resumo "Bem-vindo de volta" ao recarregar após >= 5 min fora
const startupNow = Date.now();
updateWaitingOrders(startupNow);
const offlineCraftsCompleted = updateCraft(startupNow, { silent: true });
const awaySeconds = hadExistingSave && loadedLastSavedAt ? Math.floor((startupNow - loadedLastSavedAt) / 1000) : 0;
if (hadExistingSave && awaySeconds >= 300) {
  const readyPlots = state.plots.filter((p) => isPlotReady(p, startupNow)).length;
  const readyEggs = (state.incubatingEggs || []).filter((e) => startupNow >= e.endsAt).length;
  showWelcomeBackModal({
    awaySeconds,
    readyPlots,
    craftsCompleted: offlineCraftsCompleted,
    readyEggs
  });
}

refreshUI();
for (const msg of startupNotices) showToast(msg);
requestAnimationFrame(frame);
