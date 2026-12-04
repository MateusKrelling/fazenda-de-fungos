import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MUSHROOMS,
  LOOT_ITEMS,
  RECIPES,
  BUFF_DEFS,
  PET_RANKS,
  rollPetEgg,
  getItemMeta
} from '../js/data.js';
import {
  createInitialState,
  loadState,
  saveState,
  serializeState,
  parseAndValidateSaveJson,
  settleExpedition,
  getGnomeDerivedStats,
  getStatUpgradeCost,
  getGnomeUpgradeCost,
  getCraftSlotCost,
  grantGnomeXp,
  getActiveBuffMultipliers,
  addBuff,
  getPlotProgress,
  isPlotReady,
  hasIngredients,
  consumeIngredients,
  addItem,
  generateOrder
} from '../js/state.js';
import { SAVE_KEY, CORRUPT_BACKUP_KEY, CURRENT_SCHEMA_VERSION } from '../js/config.js';
import { escapeHtml, html, raw } from '../js/utils/html.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

function createSeededRng(seed = 123456) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function installMockStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
    clear: () => store.clear()
  };
  return store;
}

function readFixture(name) {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), 'utf8');
}

test('dados: integridade de MUSHROOMS, RECIPES, BUFF_DEFS e PET_RANKS', () => {
  assert.equal(MUSHROOMS.brilho.growSeconds, 180);

  for (const recipe of Object.values(RECIPES)) {
    for (const ingId of Object.keys(recipe.ingredients)) {
      const exists = Boolean(MUSHROOMS[ingId] || LOOT_ITEMS[ingId] || RECIPES[ingId]);
      assert.ok(exists, `Ingrediente inexistente ${ingId} em ${recipe.id}`);
    }
    if (recipe.usableBuff) {
      assert.ok(BUFF_DEFS[recipe.usableBuff], `usableBuff inexistente ${recipe.usableBuff}`);
    }
  }

  const totalWeight = Object.values(PET_RANKS).reduce((sum, r) => sum + r.weight, 0);
  assert.ok(totalWeight > 0);

  const egg = rollPetEgg(createSeededRng(42));
  assert.ok(PET_RANKS[egg.rank]);
});

test('state: cálculos de status, custos, XP multi-nível, buffs, plots e inventário', () => {
  const state = createInitialState(createSeededRng(1));
  const baseStats = getGnomeDerivedStats(state, 1000);
  assert.equal(baseStats.hpMax, 60);
  assert.ok(baseStats.atk > 0);
  assert.equal(getStatUpgradeCost(0), 30);
  assert.ok(getStatUpgradeCost(2) > getStatUpgradeCost(1));
  assert.equal(getGnomeUpgradeCost(state), 55);
  assert.equal(getCraftSlotCost(state), 45);

  // XP multi-nível
  const leveled = grantGnomeXp(state, 200);
  assert.ok(leveled >= 2);
  assert.equal(state.gnomeLevel, 1 + leveled);
  assert.equal(state.skillPoints, 1 + leveled);

  // Buffs: empilhamento e expiração
  const t0 = 10000;
  addBuff(state, 'fast_grow', t0);
  assert.ok(getActiveBuffMultipliers(state, t0 + 1000).growMult > 1);
  const firstEnd = state.buffs[0].endsAt;
  addBuff(state, 'fast_grow', t0 + 1000);
  assert.ok(state.buffs[0].endsAt > firstEnd);
  assert.equal(getActiveBuffMultipliers(state, state.buffs[0].endsAt + 1).growMult, 1);

  // Plots
  const plot = state.plots[0];
  plot.mushroomId = 'brilho';
  plot.plantedAt = 1000;
  plot.readyAt = 11000;
  assert.equal(getPlotProgress(plot, 6000), 0.5);
  assert.equal(isPlotReady(plot, 6000), false);
  assert.equal(isPlotReady(plot, 11000), true);

  // Inventário
  assert.equal(hasIngredients(state, { brilho: 2, musgo: 1 }), true);
  consumeIngredients(state, { brilho: 2, musgo: 1 });
  assert.equal(state.inventory.brilho, 4);
  addItem(state, 'brilho', 3);
  assert.equal(state.inventory.brilho, 7);
});

test('generateOrder: 1000 iterações com rng semeado sem seeds e com dungeonWins 0', () => {
  const rng = createSeededRng(999);
  const state = createInitialState(rng);
  assert.equal('seeds' in state, false);
  state.stats.dungeonWins = 0;

  for (let i = 0; i < 1000; i++) {
    const ord = generateOrder(state, rng);
    const meta = getItemMeta(ord.itemId);
    assert.ok(meta && meta.name);
    assert.ok(ord.qty >= 1);
    assert.ok(ord.goldReward > 0);
  }
});

test('migração/load: fixture v1 com seeds padrão NÃO duplica no inventário', () => {
  const store = installMockStorage();
  store.set(SAVE_KEY, readFixture('save-v1-default-seeds.json'));
  const loaded = loadState({ rng: createSeededRng(7) });
  assert.equal(loaded.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal('seeds' in loaded, false);
  assert.equal(loaded.inventory.brilho, 6);
  assert.equal(loaded.inventory.musgo, 3);
});

test('migração/load: fixture v1 com seeds customizados soma ao inventário', () => {
  const store = installMockStorage();
  store.set(SAVE_KEY, readFixture('save-v1-custom-seeds.json'));
  const loaded = loadState({ rng: createSeededRng(8) });
  assert.equal(loaded.inventory.brilho, 9);
  assert.equal(loaded.inventory.musgo, 2);
  assert.equal(loaded.inventory.rubro, 2);
  assert.equal(loaded.inventory.lunar, 1);
});

test('migração/load: fixture v1 com activeCraft legado migra para activeCrafts', () => {
  const store = installMockStorage();
  store.set(SAVE_KEY, readFixture('save-v1-active-craft.json'));
  const loaded = loadState({ rng: createSeededRng(9) });
  assert.equal(loaded.activeCrafts.length, 1);
  assert.equal(loaded.activeCrafts[0].recipeId, 'pocao_brilho');
});

test('migração/load: fixture com dungeon.active liquida 80% do loot e notifica', () => {
  const store = installMockStorage();
  store.set(SAVE_KEY, readFixture('save-active-dungeon.json'));
  const notices = [];
  const loaded = loadState({ onNotice: (m) => notices.push(m), rng: createSeededRng(10) });

  assert.equal(loaded.dungeon.active, false);
  assert.equal(loaded.dungeon.enemy, null);
  assert.equal(loaded.gold, 100 + Math.floor(85 * 0.8));
  assert.equal(loaded.inventory.orvalho_sombrio, Math.floor(3 * 0.8));
  assert.equal(loaded.inventory.lunar, Math.floor(5 * 0.8));
  assert.equal(notices.length, 1);
});

test('migração/load: save corrompido cria backup e inicia jogo novo', () => {
  const store = installMockStorage();
  store.set(SAVE_KEY, '{json_invalido:::');
  const notices = [];
  const loaded = loadState({ onNotice: (m) => notices.push(m), rng: createSeededRng(11) });

  assert.equal(store.get(CORRUPT_BACKUP_KEY), '{json_invalido:::');
  assert.equal(loaded.gold, 65);
  assert.equal(notices.length, 1);
});

test('migração/load: fixture com valores inválidos é sanitizada sem quebrar', () => {
  const store = installMockStorage();
  store.set(SAVE_KEY, readFixture('save-invalid-values.json'));
  const loaded = loadState({ rng: createSeededRng(12) });

  assert.equal(loaded.gold, 65);
  assert.equal(loaded.gnomeLevel, 1);
  assert.equal(loaded.craftSlots, 10);
  assert.equal(loaded.plots.length, 9);
  assert.equal(loaded.inventory.rubro, 3);
  assert.equal(loaded.inventory.brilho, undefined);
  assert.equal(loaded.equippedPetId, null);
  assert.ok(!loaded.unlockedRecipes.includes('receita_inexistente'));
});

test('persistência: round-trip save -> load -> save preserva estado e remove dungeon.enemy', () => {
  installMockStorage();
  const state = createInitialState(createSeededRng(13));
  state.gold = 333;
  state.dungeon.enemy = { name: 'Temporário', hp: 10 };

  assert.equal(saveState(state), true);
  const rawSaved = serializeState(state);
  assert.ok(rawSaved.includes('"enemy":null'));

  const loaded = loadState({ rng: createSeededRng(13) });
  assert.equal(loaded.gold, 333);
  assert.equal(loaded.dungeon.enemy, null);

  const valid = parseAndValidateSaveJson(rawSaved);
  assert.equal(valid.ok, true);
  const invalid = parseAndValidateSaveJson('{"not":');
  assert.equal(invalid.ok, false);
});

test('settleExpedition: 80% vs 100% com Math.floor', () => {
  const s1 = createInitialState(createSeededRng(20));
  s1.gold = 10;
  s1.dungeon.lootGold = 53;
  s1.dungeon.lootItems = { orvalho_sombrio: 3 };
  s1.dungeon.lootSeeds = { lunar: 5 };
  const r80 = settleExpedition(s1, 0.8);
  assert.equal(r80.finalGold, 42);
  assert.equal(s1.gold, 52);
  assert.equal(s1.inventory.orvalho_sombrio, 2);
  assert.equal(s1.inventory.lunar, 4);

  const s2 = createInitialState(createSeededRng(21));
  s2.gold = 10;
  s2.dungeon.lootGold = 53;
  s2.dungeon.lootItems = { orvalho_sombrio: 3 };
  const r100 = settleExpedition(s2, 1.0);
  assert.equal(r100.finalGold, 53);
  assert.equal(s2.gold, 63);
  assert.equal(s2.inventory.orvalho_sombrio, 3);
});

test('utils/html: escapeHtml e template tag escapam XSS por padrão', () => {
  assert.equal(escapeHtml('<script>"a"</script>'), '&lt;script&gt;&quot;a&quot;&lt;/script&gt;');
  assert.equal(html`<p>${'<b>x</b>'}</p>`, '<p>&lt;b&gt;x&lt;/b&gt;</p>');
  assert.equal(html`<p>${raw('<b>x</b>')}</p>`, '<p><b>x</b></p>');
});
