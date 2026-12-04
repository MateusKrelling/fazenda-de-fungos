import { MUSHROOMS, RECIPES, GNOME_SKILLS, INCUBATOR_COST, INCUBATOR_SLOTS, BUFF_DEFS, getItemMeta } from './data.js';
import {
  loadState,
  saveState,
  resetSavedState,
  createInitialState,
  getActiveBuffMultipliers,
  addBuff,
  isPlotReady,
  getPlotUnlockCost,
  generateOrder,
  hasIngredients,
  consumeIngredients,
  addItem,
  addSeed,
  getGnomeDerivedStats,
  getStatUpgradeCost,
  MAX_CRAFT_SLOTS,
  getCraftSlotCost
} from './state.js';
import { ForestWorld, STATIONS, getPlotRects } from './world.js';
import { DungeonController } from './dungeon.js';
import { MortarController } from './mortar.js';
import { renderHud, renderQuickSeeds, renderPanel, showToast } from './ui.js';

let state = loadState();
const plotRects = getPlotRects();
const canvas = document.getElementById('world-canvas');

const MENU_TITLES = {
  farm: '🌱 Canteiros da Clareira',
  gnome: '🧙‍♂️ Gnomo — Status & Habilidades',
  pets: '🐾 Companheiros Animais & Incubadora',
  craft: '⚗️ Alquimia, Chás & Cachimbo',
  dungeon: '🕳️ Masmorra do Poço',
  orders: '📜 Pedidos das Criaturas',
  market: '🛒 Mercado Externo & Fungos'
};

let openMenu = null;

const world = new ForestWorld(canvas, state, {
  onPlotClick: (index) => handlePlotClick(index),
  onOpenMenu: (menu) => setOpenMenu(menu)
});

const dungeonCtrl = new DungeonController(state, {
  onNotify: (msg) => showToast(msg),
  onRefresh: () => refreshUI()
});

const mortarCtrl = new MortarController((recipeId) => {
  commitCraftAfterMortar(recipeId);
});

function setOpenMenu(menu) {
  openMenu = menu;
  const drawer = document.getElementById('menu-drawer');
  const titleEl = document.getElementById('drawer-title');

  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.menu === openMenu);
  });

  if (!openMenu) {
    drawer.classList.add('hidden');
    return;
  }

  state.activeTab = openMenu;
  titleEl.textContent = MENU_TITLES[openMenu] || 'Menu';
  drawer.classList.remove('hidden');
  refreshUI();
}

function toggleMenu(menu) {
  setOpenMenu(openMenu === menu ? null : menu);
}

function handlePlotClick(index) {
  const plot = state.plots[index];
  if (!plot) return;

  // Desbloquear canteiro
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
    saveState(state);
    refreshUI();
    return;
  }

  // Colher se estiver maduro
  if (isPlotReady(plot)) {
    queueHarvest(index);
    return;
  }

  // Plantar se estiver vazio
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
      saveState(state);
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
      const qty = 2; // Cada fungo plantado gera exatamente 2 fungos ao colher
      addItem(state, m.id, qty);
      state.stats.harvested += qty;
      plot.mushroomId = null;
      plot.plantedAt = null;
      plot.readyAt = null;
      plot.pendingAction = null;

      world.spawnBurst(rect.cx, rect.cy, m.capColor, 12);
      world.spawnFloatingText(rect.cx, rect.cy - 14, `+${qty} ${m.emoji}`, '#fff2bd');
      saveState(state);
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
      saveState(state);
      refreshUI();
    }
  });

  refreshUI();
}

function updateCraft(now) {
  let changed = false;
  const remaining = [];

  for (const job of state.activeCrafts) {
    if (now >= job.endsAt) {
      changed = true;
      const recipe = RECIPES[job.recipeId];
      if (recipe) {
        addItem(state, recipe.id, 1);
        state.stats.crafted += 1;
        world.spawnBurst(STATIONS.alchemy.x, STATIONS.alchemy.y - 10, '#58c9b9', 14);
        world.spawnFloatingText(STATIONS.alchemy.x, STATIONS.alchemy.y - 26, `+1 ${recipe.emoji}`, '#b8fff3');
        showToast(`Preparo concluído: ${recipe.emoji} ${recipe.name}!`);
      }
    } else {
      remaining.push(job);
    }
  }

  if (changed) {
    state.activeCrafts = remaining;
    promoteCraftQueue(now);
    saveState(state);
    refreshUI();
  } else if (state.activeCrafts.length < state.craftSlots && state.craftQueue.length > 0) {
    promoteCraftQueue(now);
    saveState(state);
    refreshUI();
  }
}

function useCraftedBuff(recipeId) {
  const recipe = RECIPES[recipeId];
  if (!recipe?.usableBuff || (state.inventory[recipeId] || 0) <= 0) return;

  state.inventory[recipeId] -= 1;
  addBuff(state, recipe.usableBuff);
  const buff = BUFF_DEFS[recipe.usableBuff];
  showToast(`Buff ativado: ${buff.emoji} ${buff.name} (${buff.desc})!`);
  saveState(state);
  refreshUI();
}

function startDungeon(floorId) {
  if (state.dungeon.active) return;
  const floor = DUNGEON_FLOORS.find((f) => f.id === floorId);
  if (!floor) return;

  const now = Date.now();
  state.dungeon.active = true;
  state.dungeon.floorId = floor.id;
  state.dungeon.startedAt = now;
  state.dungeon.endsAt = now + floor.durationSec * 1000;
  state.dungeon.enemyHp = floor.enemy.hp;
  state.dungeon.enemyHpMax = floor.enemy.hp;
  state.dungeon.log.push(`Gnomo desceu para ${floor.name} enfrentando ${floor.enemy.name}!`);

  showToast(`Gnomo partiu para o Poço (${floor.name})!`);
  saveState(state);
  refreshUI();
}

function updateDungeon(now) {
  if (!state.dungeon.active) return;
  const floor = DUNGEON_FLOORS.find((f) => f.id === state.dungeon.floorId);
  if (!floor) {
    state.dungeon.active = false;
    return;
  }

  const total = Math.max(1000, state.dungeon.endsAt - state.dungeon.startedAt);
  const progress = Math.min(1, (now - state.dungeon.startedAt) / total);
  state.dungeon.enemyHp = Math.max(0, floor.enemy.hp * (1 - progress));

  if (now >= state.dungeon.endsAt) {
    const { powerMult, goldMult } = getActiveBuffMultipliers(state, now);
    const power = state.gnomePower * powerMult;
    const winChance = Math.min(0.96, Math.max(0.45, 0.55 + (power - floor.recommendedPower) * 0.03));
    const won = Math.random() <= winChance;

    state.dungeon.active = false;
    state.dungeon.floorId = null;

    if (won) {
      state.stats.dungeonWins += 1;
      const baseGold =
        floor.goldRange[0] + Math.floor(Math.random() * (floor.goldRange[1] - floor.goldRange[0] + 1));
      const goldWon = Math.round(baseGold * goldMult);
      state.gold += goldWon;

      const drops = [];
      for (const entry of floor.lootTable) {
        if (Math.random() <= entry.chance) {
          if (entry.type === 'seed') {
            addSeed(state, entry.id, entry.qty);
            drops.push(`+${entry.qty} 🌱 ${MUSHROOMS[entry.id].name}`);
          } else {
            addItem(state, entry.id, entry.qty);
            drops.push(`+${entry.qty} ${getItemMeta(entry.id).emoji} ${getItemMeta(entry.id).name}`);
          }
        }
      }

      const dropStr = drops.length ? ` e encontrou ${drops.join(', ')}` : '';
      state.dungeon.log.push(`Vitória em ${floor.name}! +${goldWon} ouro${dropStr}.`);
      world.spawnBurst(STATIONS.well.x, STATIONS.well.y - 15, '#e0b354', 16);
      world.spawnFloatingText(STATIONS.well.x, STATIONS.well.y - 34, `+${goldWon} 🪙`, '#ffe58f');
      showToast(`Vitória no Poço! +${goldWon} ouro${dropStr}`);
    } else {
      const consolation = Math.round(floor.goldRange[0] * 0.4);
      state.gold += consolation;
      state.dungeon.log.push(
        `O gnomo recuou de ${floor.name} com ${consolation} ouro. Treine mais o gnomo!`
      );
      showToast(`Gnomo recuou do Poço, mas trouxe ${consolation} ouro.`);
    }

    saveState(state);
    refreshUI();
  }
}

function deliverOrder(orderId) {
  const idx = state.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return;
  const ord = state.orders[idx];
  if ((state.inventory[ord.itemId] || 0) < ord.qty) return;

  state.inventory[ord.itemId] -= ord.qty;
  state.orders.splice(idx, 1);
  state.orders.push(generateOrder(state));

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
        extraMsg = ` + Semente de ${MUSHROOMS[ord.bonus.id].name}!`;
      }

      world.spawnBurst(STATIONS.market.x, STATIONS.market.y - 10, '#e0b354', 14);
      world.spawnFloatingText(STATIONS.market.x, STATIONS.market.y - 26, `+${rewardGold} 🪙`, '#ffe58f');
      showToast(`Pedido de ${ord.creature.name} entregue! +${rewardGold} ouro${extraMsg}`);
      saveState(state);
      refreshUI();
    }
  });

  refreshUI();
}

const actions = {
  onPlotClick: handlePlotClick,
  toggleAutoHarvest: () => {
    state.autoHarvest = !state.autoHarvest;
    saveState(state);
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
    saveState(state);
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
    const healAmt = Math.round(hpMax * 0.405);
    state.gnomeHp = Math.min(hpMax, state.gnomeHp + healAmt);
    world.spawnBurst(world.gnome.x, world.gnome.y - 14, '#c8f0e2', 12);
    world.spawnFloatingText(world.gnome.x, world.gnome.y - 28, `🚬 +${healAmt} HP`, '#9df5b6');
    showToast(`O gnomo fumou seu cachimbo e recuperou +${healAmt} HP!`);
    saveState(state);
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
    if (statKey === 'vit') state.gnomeHp = Math.min(hpMax, state.gnomeHp + 18);
    saveState(state);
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
    saveState(state);
    refreshUI();
  },
  buyIncubator: () => {
    if (state.incubatorOwned || state.gold < INCUBATOR_COST) return;
    state.gold -= INCUBATOR_COST;
    state.incubatorOwned = true;
    showToast('🥚 Incubadora comprada! Agora você pode chocar até 2 ovos por vez.');
    saveState(state);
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
    saveState(state);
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
    saveState(state);
    refreshUI();
  },
  equipPet: (petId) => {
    state.equippedPetId = state.equippedPetId === petId ? null : petId;
    const { hpMax } = getGnomeDerivedStats(state);
    state.gnomeHpMax = hpMax;
    state.gnomeHp = Math.min(state.gnomeHp, hpMax);
    saveState(state);
    refreshUI();
  },
  deliverOrder,
  skipOrder: (orderId) => {
    const idx = state.orders.findIndex((o) => o.id === orderId);
    if (idx !== -1) {
      state.orders[idx] = generateOrder(state);
      saveState(state);
      refreshUI();
    }
  },
  buySeed: (seedId) => {
    const m = MUSHROOMS[seedId];
    if (!m || state.gold < m.seedPrice) return;
    state.gold -= m.seedPrice;
    addSeed(state, seedId, 1);
    saveState(state);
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
    saveState(state);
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
    saveState(state);
    refreshUI();
  }
};

function refreshUI() {
  const now = Date.now();
  renderQuickSeeds(state, (seedId) => {
    state.selectedSeed = seedId;
    refreshUI();
  });
  renderHud(state, world, now);
  if (openMenu) {
    renderPanel(state, actions, now);
  }
}

// Eventos do dock de menus com toggle e controles de câmera
document.querySelectorAll('.dock-btn').forEach((btn) => {
  btn.addEventListener('click', () => toggleMenu(btn.dataset.menu));
});
document.getElementById('btn-close-drawer').addEventListener('click', () => setOpenMenu(null));
document.getElementById('btn-focus-gnome').addEventListener('click', () => world.focusOnGnome());
document.getElementById('btn-zoom-in').addEventListener('click', () => world.adjustZoom(0.15));
document.getElementById('btn-zoom-out').addEventListener('click', () => world.adjustZoom(-0.15));
document.getElementById('btn-rescue-bucket').addEventListener('click', () => dungeonCtrl.rescueWithBucket());

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    setOpenMenu(null);
    settingsModal.classList.add('hidden');
  }
});

const settingsModal = document.getElementById('settings-modal');
document.getElementById('btn-save-reset').addEventListener('click', () => {
  settingsModal.classList.remove('hidden');
});
document.getElementById('btn-close-settings').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});
document.getElementById('btn-manual-save').addEventListener('click', () => {
  saveState(state);
  showToast('Progresso salvo!');
  settingsModal.classList.add('hidden');
});
document.getElementById('btn-reset-game').addEventListener('click', () => {
  resetSavedState();
  state = createInitialState();
  world.state = state;
  dungeonCtrl.state = state;
  world.taskQueue = [];
  world.currentTask = null;
  settingsModal.classList.add('hidden');
  showToast('Fazenda reiniciada!');
  refreshUI();
});

// Loop de animação (60fps) + tick de jogo (500ms)
let lastFrame = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastFrame) / 1000);
  lastFrame = ts;
  const now = Date.now();

  world.update(dt, now);
  world.render(now);
  dungeonCtrl.update(dt, now);
  dungeonCtrl.render(now);
  mortarCtrl.update(dt);
  mortarCtrl.render();
  requestAnimationFrame(frame);
}

setInterval(() => {
  const now = Date.now();
  updateCraft(now);

  // Auto-colheita opcional
  if (state.autoHarvest && !state.dungeon.active) {
    for (const p of state.plots) {
      if (isPlotReady(p, now) && p.pendingAction !== 'harvest') {
        queueHarvest(p.index);
      }
    }
  }

  renderHud(state, world, now);
  if (openMenu && (openMenu === 'farm' || openMenu === 'dungeon' || openMenu === 'craft' || openMenu === 'gnome' || openMenu === 'pets')) {
    renderPanel(state, actions, now);
  }
}, 500);

setInterval(() => saveState(state), 15000);

refreshUI();
requestAnimationFrame(frame);
