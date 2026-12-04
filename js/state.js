import {
  MUSHROOMS,
  RECIPES,
  CREATURES,
  BUFF_DEFS,
  PLOT_UNLOCK_COSTS,
  getItemMeta
} from './data.js';

const SAVE_KEY = 'bosque_dos_esporos_save_v1';

export function createInitialState() {
  const now = Date.now();
  const plots = Array.from({ length: 9 }, (_, i) => ({
    index: i,
    unlocked: i < 4,
    mushroomId: null,
    plantedAt: null,
    readyAt: null,
    pendingAction: null // 'plant' | 'harvest' | null
  }));

  const state = {
    gold: 65,
    selectedSeed: 'brilho',
    activeTab: 'farm',
    craftFilter: 'all',
    autoHarvest: false,
    gnomeLevel: 1,
    gnomePower: 12,
    gnomeHpMax: 55,
    gnomeHp: 55,
    seeds: {
      brilho: 4,
      musgo: 2,
      rubro: 0,
      lunar: 0,
      dourado: 0,
      sombra: 0
    },
    inventory: {
      brilho: 2,
      musgo: 1
    },
    plots,
    orders: [],
    buffs: [], // { id, endsAt }
    craftSlots: 2,
    activeCrafts: [], // [{ id, recipeId, startedAt, endsAt }]
    craftQueue: [], // [recipeId, ...]
    dungeon: {
      active: false,
      floorId: null,
      startedAt: null,
      endsAt: null,
      enemyHp: 0,
      enemyHpMax: 0,
      gnomeHp: 55,
      log: ['O poço antigo aguarda uma expedição.']
    },
    stats: {
      harvested: 0,
      crafted: 0,
      ordersDone: 0,
      dungeonWins: 0
    },
    lastSavedAt: now
  };

  for (let i = 0; i < 3; i++) {
    state.orders.push(generateOrder(state));
  }
  return state;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const base = createInitialState();
    const merged = {
      ...base,
      ...parsed,
      seeds: { ...base.seeds, ...(parsed.seeds || {}) },
      inventory: { ...(parsed.inventory || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      dungeon: { ...base.dungeon, ...(parsed.dungeon || {}) },
      craftSlots: Math.min(10, Math.max(2, Number(parsed.craftSlots) || 2)),
      activeCrafts: Array.isArray(parsed.activeCrafts) ? parsed.activeCrafts : [],
      craftQueue: Array.isArray(parsed.craftQueue) ? parsed.craftQueue : []
    };
    // Migração de save antigo com activeCraft único
    if (parsed.activeCraft && merged.activeCrafts.length === 0) {
      merged.activeCrafts.push({ id: `cr_${Date.now()}`, ...parsed.activeCraft });
    }
    // Limpa pendingAction travado de sessão anterior
    merged.plots = (parsed.plots || base.plots).map((p, idx) => ({
      ...base.plots[idx],
      ...p,
      pendingAction: null
    }));
    if (!merged.orders || merged.orders.length === 0) {
      merged.orders = [generateOrder(merged), generateOrder(merged), generateOrder(merged)];
    }
    return merged;
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  state.lastSavedAt = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignora erro de quota
  }
}

export function resetSavedState() {
  localStorage.removeItem(SAVE_KEY);
}

export function getActiveBuffMultipliers(state, now = Date.now()) {
  let growMult = 1;
  let goldMult = 1;
  let powerMult = 1;
  let speedMult = 1;

  state.buffs = state.buffs.filter((b) => b.endsAt > now);
  for (const b of state.buffs) {
    const def = BUFF_DEFS[b.id];
    if (!def) continue;
    if (def.growMult) growMult *= def.growMult;
    if (def.goldMult) goldMult *= def.goldMult;
    if (def.powerMult) powerMult *= def.powerMult;
    if (def.speedMult) speedMult *= def.speedMult;
  }

  return { growMult, goldMult, powerMult, speedMult };
}

export function addBuff(state, buffId) {
  const def = BUFF_DEFS[buffId];
  if (!def) return;
  const now = Date.now();
  const existing = state.buffs.find((b) => b.id === buffId);
  if (existing) {
    existing.endsAt = Math.max(existing.endsAt, now) + def.durationSec * 1000;
  } else {
    state.buffs.push({ id: buffId, endsAt: now + def.durationSec * 1000 });
  }
}

export function getPlotProgress(plot, now = Date.now()) {
  if (!plot.mushroomId || !plot.plantedAt || !plot.readyAt) return 0;
  const total = Math.max(1000, plot.readyAt - plot.plantedAt);
  return Math.min(1, Math.max(0, (now - plot.plantedAt) / total));
}

export function isPlotReady(plot, now = Date.now()) {
  return Boolean(plot.mushroomId && plot.readyAt && now >= plot.readyAt);
}

export function getPlotUnlockCost(index) {
  return PLOT_UNLOCK_COSTS[index] ?? 500;
}

export function generateOrder(state) {
  const creature = CREATURES[Math.floor(Math.random() * CREATURES.length)];
  const pool = ['brilho', 'musgo', 'pocao_brilho', 'cha_musgo', 'fumo_musgo'];

  if (state.stats.harvested >= 4 || state.gold >= 90) {
    pool.push('rubro', 'fumo_nevoa', 'tonico_crescimento');
  }
  if (state.stats.dungeonWins >= 1 || (state.seeds.lunar || 0) > 0) {
    pool.push('lunar', 'infusao_lunar');
  }
  if (state.stats.dungeonWins >= 3 || (state.seeds.dourado || 0) > 0) {
    pool.push('dourado', 'cha_dourado');
  }

  const itemId = pool[Math.floor(Math.random() * pool.length)];
  const meta = getItemMeta(itemId);
  const qty = meta.kind === 'mushroom' ? 2 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
  const goldReward = Math.round(meta.sellPrice * qty * (1.35 + Math.random() * 0.25));

  // Recompensa extra: buff ou semente rara
  const roll = Math.random();
  let bonus = null;
  if (roll < 0.45) {
    const buffKeys = Object.keys(BUFF_DEFS);
    const buffId = buffKeys[Math.floor(Math.random() * buffKeys.length)];
    bonus = { type: 'buff', id: buffId };
  } else if (roll < 0.8) {
    const seedPool = ['musgo', 'rubro', 'lunar'];
    const seedId = seedPool[Math.floor(Math.random() * seedPool.length)];
    bonus = { type: 'seed', id: seedId, qty: 1 };
  }

  return {
    id: `ord_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    creature,
    itemId,
    qty,
    goldReward,
    bonus
  };
}

export function hasIngredients(state, ingredients) {
  return Object.entries(ingredients).every(([id, qty]) => (state.inventory[id] || 0) >= qty);
}

export function consumeIngredients(state, ingredients) {
  for (const [id, qty] of Object.entries(ingredients)) {
    state.inventory[id] = Math.max(0, (state.inventory[id] || 0) - qty);
  }
}

export function addItem(state, itemId, qty = 1) {
  state.inventory[itemId] = (state.inventory[itemId] || 0) + qty;
}

export function addSeed(state, seedId, qty = 1) {
  state.seeds[seedId] = (state.seeds[seedId] || 0) + qty;
}

export function getGnomeUpgradeCost(state) {
  return Math.round(55 * Math.pow(1.65, state.gnomeLevel - 1));
}

export const MAX_CRAFT_SLOTS = 10;

export function getCraftSlotCost(state) {
  const extra = Math.max(0, state.craftSlots - 2);
  return Math.round(45 * Math.pow(1.5, extra));
}
