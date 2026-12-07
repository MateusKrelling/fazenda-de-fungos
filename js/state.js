import {
  MUSHROOMS,
  RECIPES,
  CREATURES,
  BUFF_DEFS,
  PLOT_UNLOCK_COSTS,
  PET_RANKS,
  getItemMeta
} from './data.js';
import {
  SAVE_KEY,
  CORRUPT_BACKUP_KEY,
  CURRENT_SCHEMA_VERSION,
  DEATH_LOOT_KEEP_RATIO,
  DEATH_HP_RECOVERY_RATIO,
  MAX_CRAFT_SLOTS,
  MIN_CRAFT_SLOTS,
  PLOT_COUNT
} from './config.js';

export { MAX_CRAFT_SLOTS };

const STARTER_RECIPES = ['pocao_brilho', 'cha_musgo', 'fumo_musgo'];
const LEGACY_DEFAULT_SEEDS = {
  brilho: 4,
  musgo: 2,
  rubro: 0,
  lunar: 0,
  dourado: 0,
  sombra: 0
};

function toNonNegNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function toPosInt(val, fallback = 1) {
  const n = Math.floor(Number(val));
  return Number.isFinite(n) && n >= 1 ? n : fallback;
}

function isLegacyDefaultSeeds(seeds) {
  if (!seeds || typeof seeds !== 'object') return false;
  const keys = Object.keys(LEGACY_DEFAULT_SEEDS);
  const seedKeys = Object.keys(seeds);
  if (seedKeys.length !== keys.length) return false;
  return keys.every((k) => Number(seeds[k]) === LEGACY_DEFAULT_SEEDS[k]);
}

export function createInitialState(rng = Math.random) {
  const now = Date.now();
  const plots = Array.from({ length: PLOT_COUNT }, (_, i) => ({
    index: i,
    unlocked: i < 4,
    mushroomId: null,
    plantedAt: null,
    readyAt: null,
    pendingAction: null // 'plant' | 'harvest' | null
  }));

  const state = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gold: 65,
    selectedSeed: 'brilho',
    activeTab: 'farm',
    craftFilter: 'all',
    autoHarvest: false,
    gnomeLevel: 1,
    gnomeXp: 0,
    gnomeXpNext: 40,
    skillPoints: 1,
    gnomeStats: {
      vit: 0,
      atk: 0,
      def: 0,
      spd: 0
    },
    gnomeSkills: {
      anel_fumaca: 0,
      brasa: 0,
      nevoa: 0,
      sopro_esporos: 0
    },
    gnomeHpMax: 60,
    gnomeHp: 60,
    inventory: {
      brilho: 6,
      musgo: 3,
      pocao_brilho: 1
    },
    plots,
    orders: [],
    buffs: [], // { id, endsAt }
    craftSlots: MIN_CRAFT_SLOTS,
    unlockedRecipes: [...STARTER_RECIPES],
    activeCrafts: [], // [{ id, recipeId, startedAt, endsAt }]
    craftQueue: [], // [recipeId, ...]
    firstPetEggDropped: false,
    incubatorOwned: false,
    petEggs: [], // [{ id, rank, hatchSeconds, speciesName, emoji }]
    incubatingEggs: [], // [{ ...egg, startedAt, endsAt }]
    pets: [], // [{ id, rank, speciesName, emoji }]
    equippedPetId: null,
    dungeon: {
      active: false,
      floor: 1,
      maxFloorReached: 0,
      enemy: null,
      attackCount: 0,
      potionsUsed: 0,
      lootGold: 0,
      lootXp: 0,
      lootItems: {},
      lootSeeds: {},
      monstersKilled: 0,
      bossesDefeated: 0,
      chestsOpened: 0,
      eggsFound: [],
      recipesFound: [],
      log: ['O poço antigo aguarda uma descida.']
    },
    stats: {
      harvested: 0,
      crafted: 0,
      ordersDone: 0,
      dungeonWins: 0
    },
    daily: {
      date: null,
      streak: 0,
      order: null,
      completed: false
    },
    lastSavedAt: now
  };

  for (let i = 0; i < 3; i++) {
    state.orders.push(generateOrder(state, rng));
  }
  return state;
}

const MIGRATIONS = {
  1: (raw) => {
    const next = { ...raw };
    next.inventory = next.inventory && typeof next.inventory === 'object' ? { ...next.inventory } : {};

    // Migração de seeds legado: ignora se for cópia exata do inicial legado (Bug 2)
    if (next.seeds && typeof next.seeds === 'object') {
      if (!isLegacyDefaultSeeds(next.seeds)) {
        for (const [id, qty] of Object.entries(next.seeds)) {
          const n = Math.floor(Number(qty));
          if (Number.isFinite(n) && n > 0) {
            next.inventory[id] = (Number(next.inventory[id]) || 0) + n;
          }
        }
      }
    }
    delete next.seeds;

    // Migração de activeCraft único legado
    if (next.activeCraft && typeof next.activeCraft === 'object') {
      const list = Array.isArray(next.activeCrafts) ? [...next.activeCrafts] : [];
      if (list.length === 0) {
        list.push({ id: `cr_${Date.now()}`, ...next.activeCraft });
      }
      next.activeCrafts = list;
    }
    delete next.activeCraft;

    next.schemaVersion = 2;
    return next;
  }
};

export function settleExpedition(state, keepRatio = DEATH_LOOT_KEEP_RATIO) {
  const d = state.dungeon;
  const ratio = Number.isFinite(keepRatio) ? Math.max(0, Math.min(1, keepRatio)) : DEATH_LOOT_KEEP_RATIO;
  const finalGold = Math.floor(toNonNegNumber(d.lootGold, 0) * ratio);
  state.gold += finalGold;

  const keptItems = {};
  if (d.lootItems && typeof d.lootItems === 'object') {
    for (const [id, qty] of Object.entries(d.lootItems)) {
      const kept = Math.floor(toNonNegNumber(qty, 0) * ratio);
      if (kept > 0) {
        addItem(state, id, kept);
        keptItems[id] = kept;
      }
    }
  }

  const keptSeeds = {};
  if (d.lootSeeds && typeof d.lootSeeds === 'object') {
    for (const [id, qty] of Object.entries(d.lootSeeds)) {
      const kept = Math.floor(toNonNegNumber(qty, 0) * ratio);
      if (kept > 0) {
        addSeed(state, id, kept);
        keptSeeds[id] = kept;
      }
    }
  }

  const floor = toPosInt(d.floor, 1);
  const lootXp = toNonNegNumber(d.lootXp, 0);
  const monstersKilled = Math.floor(toNonNegNumber(d.monstersKilled, 0));
  const bossesDefeated = Math.floor(toNonNegNumber(d.bossesDefeated, 0));
  const chestsOpened = Math.floor(toNonNegNumber(d.chestsOpened, 0));
  const eggsFound = Array.isArray(d.eggsFound) ? [...d.eggsFound] : [];
  const recipesFound = Array.isArray(d.recipesFound) ? [...d.recipesFound] : [];

  d.active = false;
  d.enemy = null;
  d.lootGold = 0;
  d.lootXp = 0;
  d.lootItems = {};
  d.lootSeeds = {};
  d.monstersKilled = 0;
  d.bossesDefeated = 0;
  d.chestsOpened = 0;
  d.eggsFound = [];
  d.recipesFound = [];

  return {
    floor,
    finalGold,
    lootXp,
    keptItems,
    keptSeeds,
    monstersKilled,
    bossesDefeated,
    chestsOpened,
    eggsFound,
    recipesFound
  };
}

export function migrateAndSanitizeState(parsed, options = {}) {
  const { onNotice = null, rng = Math.random } = options;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Formato de save inválido.');
  }

  let data = { ...parsed };
  let version = Number.isInteger(data.schemaVersion) && data.schemaVersion >= 1 ? data.schemaVersion : 1;
  while (version < CURRENT_SCHEMA_VERSION) {
    const fn = MIGRATIONS[version];
    if (!fn) break;
    data = fn(data);
    version = data.schemaVersion || version + 1;
  }

  // Remove campos obsoletos
  delete data.seeds;
  delete data.activeCraft;
  delete data.gnomePower;

  const base = createInitialState(rng);

  const cleanInventory = {};
  if (data.inventory && typeof data.inventory === 'object' && !Array.isArray(data.inventory)) {
    for (const [id, qty] of Object.entries(data.inventory)) {
      const n = Math.floor(Number(qty));
      if (Number.isFinite(n) && n > 0) {
        cleanInventory[id] = n;
      }
    }
  }

  const rawStats = data.gnomeStats && typeof data.gnomeStats === 'object' ? data.gnomeStats : {};
  const gnomeStats = {
    vit: Math.floor(toNonNegNumber(rawStats.vit, 0)),
    atk: Math.floor(toNonNegNumber(rawStats.atk, 0)),
    def: Math.floor(toNonNegNumber(rawStats.def, 0)),
    spd: Math.floor(toNonNegNumber(rawStats.spd, 0))
  };

  const rawSkills = data.gnomeSkills && typeof data.gnomeSkills === 'object' ? data.gnomeSkills : {};
  const gnomeSkills = {
    anel_fumaca: Math.floor(toNonNegNumber(rawSkills.anel_fumaca, 0)),
    brasa: Math.floor(toNonNegNumber(rawSkills.brasa, 0)),
    nevoa: Math.floor(toNonNegNumber(rawSkills.nevoa, 0)),
    sopro_esporos: Math.floor(toNonNegNumber(rawSkills.sopro_esporos, 0))
  };

  const rawPlots = Array.isArray(data.plots) ? data.plots : [];
  const plots = Array.from({ length: PLOT_COUNT }, (_, idx) => {
    const p = rawPlots[idx] && typeof rawPlots[idx] === 'object' ? rawPlots[idx] : {};
    const mushroomId = typeof p.mushroomId === 'string' && MUSHROOMS[p.mushroomId] ? p.mushroomId : null;
    return {
      index: idx,
      unlocked: idx < 4 ? true : Boolean(p.unlocked),
      mushroomId,
      plantedAt: mushroomId && Number.isFinite(Number(p.plantedAt)) ? Number(p.plantedAt) : null,
      readyAt: mushroomId && Number.isFinite(Number(p.readyAt)) ? Number(p.readyAt) : null,
      pendingAction: null
    };
  });

  const unlockedSet = new Set(STARTER_RECIPES);
  if (Array.isArray(data.unlockedRecipes)) {
    for (const rid of data.unlockedRecipes) {
      if (typeof rid === 'string' && RECIPES[rid]) unlockedSet.add(rid);
    }
  }

  const pets = Array.isArray(data.pets)
    ? data.pets.filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && PET_RANKS[p.rank])
    : [];
  const equippedPetId =
    typeof data.equippedPetId === 'string' && pets.some((p) => p.id === data.equippedPetId)
      ? data.equippedPetId
      : null;

  const rawDungeon = data.dungeon && typeof data.dungeon === 'object' ? data.dungeon : {};
  const wasDungeonActive = Boolean(rawDungeon.active);
  const dungeon = {
    active: wasDungeonActive,
    floor: toPosInt(rawDungeon.floor, 1),
    maxFloorReached: Math.floor(toNonNegNumber(rawDungeon.maxFloorReached, 0)),
    enemy: null,
    attackCount: Math.floor(toNonNegNumber(rawDungeon.attackCount, 0)),
    potionsUsed: Math.floor(toNonNegNumber(rawDungeon.potionsUsed, 0)),
    lootGold: toNonNegNumber(rawDungeon.lootGold, 0),
    lootXp: toNonNegNumber(rawDungeon.lootXp, 0),
    lootItems: rawDungeon.lootItems && typeof rawDungeon.lootItems === 'object' ? { ...rawDungeon.lootItems } : {},
    lootSeeds: rawDungeon.lootSeeds && typeof rawDungeon.lootSeeds === 'object' ? { ...rawDungeon.lootSeeds } : {},
    monstersKilled: Math.floor(toNonNegNumber(rawDungeon.monstersKilled, 0)),
    bossesDefeated: Math.floor(toNonNegNumber(rawDungeon.bossesDefeated, 0)),
    chestsOpened: Math.floor(toNonNegNumber(rawDungeon.chestsOpened, 0)),
    eggsFound: Array.isArray(rawDungeon.eggsFound) ? rawDungeon.eggsFound.filter((e) => e && typeof e === 'object') : [],
    recipesFound: Array.isArray(rawDungeon.recipesFound)
      ? rawDungeon.recipesFound.filter((id) => typeof id === 'string' && RECIPES[id])
      : [],
    log: Array.isArray(rawDungeon.log) ? rawDungeon.log.filter((l) => typeof l === 'string') : ['O poço antigo aguarda uma descida.']
  };

  const rawGameStats = data.stats && typeof data.stats === 'object' ? data.stats : {};
  const merged = {
    ...base,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    gold: Math.floor(toNonNegNumber(data.gold, base.gold)),
    selectedSeed: typeof data.selectedSeed === 'string' && MUSHROOMS[data.selectedSeed] ? data.selectedSeed : 'brilho',
    activeTab: typeof data.activeTab === 'string' ? data.activeTab : 'farm',
    craftFilter: typeof data.craftFilter === 'string' ? data.craftFilter : 'all',
    autoHarvest: Boolean(data.autoHarvest),
    gnomeLevel: toPosInt(data.gnomeLevel, 1),
    gnomeXp: Math.floor(toNonNegNumber(data.gnomeXp, 0)),
    gnomeXpNext: toPosInt(data.gnomeXpNext, 40),
    skillPoints: Math.floor(toNonNegNumber(data.skillPoints, 0)),
    gnomeStats,
    gnomeSkills,
    inventory: cleanInventory,
    plots,
    orders: Array.isArray(data.orders)
      ? data.orders
          .filter((o) => {
            if (!o || typeof o !== 'object') return false;
            const wu = Number(o.waitingUntil);
            if (Number.isFinite(wu) && wu > 0) return true;
            return typeof o.itemId === 'string' && Number.isFinite(Number(o.qty));
          })
          .map((o) => {
            const wu = Number(o.waitingUntil);
            if (Number.isFinite(wu) && wu > 0) {
              return {
                id: typeof o.id === 'string' ? o.id : `wait_${Date.now()}`,
                waitingUntil: wu
              };
            }
            return o;
          })
      : [],
    buffs: Array.isArray(data.buffs)
      ? data.buffs.filter((b) => b && typeof b === 'object' && BUFF_DEFS[b.id] && Number.isFinite(Number(b.endsAt)))
      : [],
    craftSlots: Math.min(MAX_CRAFT_SLOTS, Math.max(MIN_CRAFT_SLOTS, Math.floor(toNonNegNumber(data.craftSlots, MIN_CRAFT_SLOTS)))),
    unlockedRecipes: [...unlockedSet],
    activeCrafts: Array.isArray(data.activeCrafts)
      ? data.activeCrafts.filter((c) => c && typeof c === 'object' && RECIPES[c.recipeId] && Number.isFinite(Number(c.endsAt)))
      : [],
    craftQueue: Array.isArray(data.craftQueue)
      ? data.craftQueue.filter((rid) => typeof rid === 'string' && RECIPES[rid])
      : [],
    firstPetEggDropped: Boolean(data.firstPetEggDropped),
    incubatorOwned: Boolean(data.incubatorOwned),
    petEggs: Array.isArray(data.petEggs) ? data.petEggs.filter((e) => e && typeof e === 'object' && PET_RANKS[e.rank]) : [],
    incubatingEggs: Array.isArray(data.incubatingEggs)
      ? data.incubatingEggs.filter((e) => e && typeof e === 'object' && PET_RANKS[e.rank] && Number.isFinite(Number(e.endsAt)))
      : [],
    pets,
    equippedPetId,
    dungeon,
    stats: {
      harvested: Math.floor(toNonNegNumber(rawGameStats.harvested, 0)),
      crafted: Math.floor(toNonNegNumber(rawGameStats.crafted, 0)),
      ordersDone: Math.floor(toNonNegNumber(rawGameStats.ordersDone, 0)),
      dungeonWins: Math.floor(toNonNegNumber(rawGameStats.dungeonWins, 0))
    },
    daily: (() => {
      const rawDaily = data.daily && typeof data.daily === 'object' ? data.daily : {};
      const validOrder =
        rawDaily.order &&
        typeof rawDaily.order === 'object' &&
        typeof rawDaily.order.itemId === 'string' &&
        Number.isFinite(Number(rawDaily.order.qty)) &&
        rawDaily.order.creature &&
        typeof rawDaily.order.creature === 'object'
          ? rawDaily.order
          : null;
      return {
        date: typeof rawDaily.date === 'string' ? rawDaily.date : null,
        streak: Math.floor(toNonNegNumber(rawDaily.streak, 0)),
        order: validOrder,
        completed: Boolean(rawDaily.completed)
      };
    })(),
    lastSavedAt: Number.isFinite(Number(data.lastSavedAt)) ? Number(data.lastSavedAt) : Date.now()
  };

  const { hpMax } = getGnomeDerivedStats(merged);
  merged.gnomeHpMax = hpMax;
  merged.gnomeHp = Math.min(hpMax, Math.max(0, toNonNegNumber(data.gnomeHp, hpMax)));

  // Bug 3: se a aba foi fechada com expedição ativa, liquida com a regra de derrota (80% do loot)
  if (wasDungeonActive) {
    const settled = settleExpedition(merged, DEATH_LOOT_KEEP_RATIO);
    merged.gnomeHp = Math.max(1, Math.round(hpMax * DEATH_HP_RECOVERY_RATIO));
    if (onNotice) {
      onNotice(
        `O gnomo voltou do Poço (Andar ${settled.floor}) enquanto você estava fora e trouxe 80% do loot (+${settled.finalGold} 🪙).`
      );
    }
  }

  if (merged.orders.length === 0) {
    merged.orders = [
      generateOrder(merged, rng),
      generateOrder(merged, rng),
      generateOrder(merged, rng)
    ];
  }

  return merged;
}

export function loadState(options = {}) {
  const { onNotice = null, rng = Math.random } = options;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState(rng);
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      try {
        localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
      } catch {
        // Ignora erro ao gravar backup
      }
      if (onNotice) {
        onNotice('Save corrompido detectado. Uma cópia foi guardada em backup e uma nova fazenda foi iniciada.');
      }
      return createInitialState(rng);
    }
    return migrateAndSanitizeState(parsed, { onNotice, rng });
  } catch {
    return createInitialState(rng);
  }
}

export function parseAndValidateSaveJson(jsonText, options = {}) {
  try {
    const parsed = JSON.parse(jsonText);
    const state = migrateAndSanitizeState(parsed, options);
    return { ok: true, state };
  } catch (err) {
    return { ok: false, error: err?.message || 'Arquivo de save inválido.' };
  }
}

export function serializeState(state) {
  return JSON.stringify(state, (key, value) => {
    if (key === 'enemy') return null;
    return value;
  });
}

let saveErrorNotified = false;

export function saveState(state, onError = null) {
  state.lastSavedAt = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, serializeState(state));
    return true;
  } catch (err) {
    console.error('Falha ao salvar o jogo no localStorage:', err);
    if (!saveErrorNotified && onError) {
      saveErrorNotified = true;
      onError('Não foi possível salvar no navegador (armazenamento cheio ou modo privado).');
    }
    return false;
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

export function addBuff(state, buffId, now = Date.now()) {
  const def = BUFF_DEFS[buffId];
  if (!def) return;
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

export function generateOrder(state, rng = Math.random) {
  const creature = CREATURES[Math.floor(rng() * CREATURES.length)];
  const pool = ['brilho', 'musgo', 'pocao_brilho', 'cha_musgo', 'fumo_musgo'];
  const inv = state.inventory || {};

  if ((state.stats?.harvested || 0) >= 4 || (state.gold || 0) >= 90) {
    pool.push('rubro', 'fumo_nevoa', 'tonico_crescimento');
  }
  if ((state.stats?.dungeonWins || 0) >= 1 || (inv.lunar || 0) > 0) {
    pool.push('lunar', 'infusao_lunar');
  }
  if ((state.stats?.dungeonWins || 0) >= 3 || (inv.dourado || 0) > 0) {
    pool.push('dourado', 'cha_dourado');
  }

  const itemId = pool[Math.floor(rng() * pool.length)];
  const meta = getItemMeta(itemId);
  const qty = meta.kind === 'mushroom' ? 2 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 2);
  const goldReward = Math.round(meta.sellPrice * qty * (1.35 + rng() * 0.25));

  const roll = rng();
  let bonus = null;
  if (roll < 0.45) {
    const buffKeys = Object.keys(BUFF_DEFS);
    const buffId = buffKeys[Math.floor(rng() * buffKeys.length)];
    bonus = { type: 'buff', id: buffId };
  } else if (roll < 0.8) {
    const seedPool = ['musgo', 'rubro', 'lunar'];
    const seedId = seedPool[Math.floor(rng() * seedPool.length)];
    bonus = { type: 'seed', id: seedId, qty: 1 };
  }

  return {
    id: `ord_${Date.now()}_${Math.floor(rng() * 10000)}`,
    creature,
    itemId,
    qty,
    goldReward,
    bonus
  };
}

export function getLocalDateKey(now = Date.now()) {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ensureDailyOrder(state, now = Date.now(), rng = Math.random) {
  const today = getLocalDateKey(now);
  if (!state.daily || typeof state.daily !== 'object') {
    state.daily = { date: null, streak: 0, order: null, completed: false };
  }
  if (state.daily.date === today && state.daily.order) {
    return false;
  }

  const yesterday = getLocalDateKey(now - 86400000);
  const keepStreak = state.daily.date === yesterday && state.daily.completed;
  const nextStreak = keepStreak ? Math.floor(toNonNegNumber(state.daily.streak, 0)) : 0;

  const baseOrder = generateOrder(state, rng);
  const rareSeedId = rng() < 0.5 ? 'lunar' : 'rubro';
  const dailyOrder = {
    ...baseOrder,
    id: `daily_${today}`,
    goldReward: Math.round(baseOrder.goldReward * 2),
    bonus: { type: 'seed', id: rareSeedId, qty: 1 }
  };

  state.daily = {
    date: today,
    streak: nextStreak,
    order: dailyOrder,
    completed: false
  };
  return true;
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
  addItem(state, seedId, qty);
}

export function getGnomeUpgradeCost(state) {
  return Math.round(55 * Math.pow(1.65, state.gnomeLevel - 1));
}

export function getCraftSlotCost(state) {
  const extra = Math.max(0, state.craftSlots - MIN_CRAFT_SLOTS);
  return Math.round(45 * Math.pow(1.5, extra));
}

export function getGnomeDerivedStats(state, now = Date.now()) {
  const { powerMult } = getActiveBuffMultipliers(state, now);
  const s = state.gnomeStats || { vit: 0, atk: 0, def: 0, spd: 0 };
  const equippedPet = (state.pets || []).find((p) => p.id === state.equippedPetId);
  const petRank = equippedPet ? PET_RANKS[equippedPet.rank] : null;
  const petHp = petRank ? petRank.hpBonus : 0;
  const petAtk = petRank ? petRank.atkBonus : 0;

  const hpMax = Math.round(60 + (state.gnomeLevel - 1) * 10.8 + s.vit * 16.2 + petHp);
  const atk = Math.round((10 + (state.gnomeLevel - 1) * 2.7 + s.atk * 3.6 + petAtk) * powerMult * 0.9);
  const def = Math.round(1 + Math.floor((state.gnomeLevel - 1) * 0.54) + s.def * 1.8);
  const spd = 1 + s.spd * 0.11;
  return { hpMax, atk, def, spd };
}

export function getStatUpgradeCost(currentRank) {
  return Math.round(30 * Math.pow(1.45, currentRank || 0));
}

export function grantGnomeXp(state, amount) {
  state.gnomeXp = (state.gnomeXp || 0) + amount;
  let leveledUp = 0;
  while (state.gnomeXp >= state.gnomeXpNext) {
    state.gnomeXp -= state.gnomeXpNext;
    state.gnomeLevel += 1;
    state.skillPoints = (state.skillPoints || 0) + 1;
    state.gnomeXpNext = Math.round(40 * Math.pow(1.38, state.gnomeLevel - 1));
    const { hpMax } = getGnomeDerivedStats(state);
    state.gnomeHpMax = hpMax;
    state.gnomeHp = Math.min(hpMax, state.gnomeHp + 20);
    leveledUp += 1;
  }
  return leveledUp;
}
