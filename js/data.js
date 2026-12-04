export const MUSHROOMS = {
  brilho: {
    id: 'brilho',
    name: 'Cogumelo-Brilho',
    emoji: '🍄',
    capColor: '#d9534f',
    spotColor: '#fff5dc',
    glowColor: 'rgba(245, 200, 105, 0.35)',
    growSeconds: 180,
    seedPrice: 8,
    sellPrice: 14,
    yieldMin: 2,
    yieldMax: 3,
    shopAvailable: true,
    rarity: 'Comum',
    desc: 'Cresce rápido sob a sombra das samambaias.'
  },
  musgo: {
    id: 'musgo',
    name: 'Chapéu-de-Musgo',
    emoji: '🌿',
    capColor: '#58a86b',
    spotColor: '#c9f2cc',
    glowColor: 'rgba(110, 196, 134, 0.3)',
    growSeconds: 300,
    seedPrice: 16,
    sellPrice: 26,
    yieldMin: 2,
    yieldMax: 3,
    shopAvailable: true,
    rarity: 'Comum',
    desc: 'Aromático e macio, base perfeita para chás e fumo.'
  },
  rubro: {
    id: 'rubro',
    name: 'Esporo-Rubro',
    emoji: '🌺',
    capColor: '#c95c3c',
    spotColor: '#ffd6a5',
    glowColor: 'rgba(223, 116, 84, 0.38)',
    growSeconds: 600,
    seedPrice: 28,
    sellPrice: 46,
    yieldMin: 2,
    yieldMax: 4,
    shopAvailable: true,
    rarity: 'Incomum',
    desc: 'Quente ao toque, muito procurado por alquimistas.'
  },
  lunar: {
    id: 'lunar',
    name: 'Fungo-Lunar',
    emoji: '🌙',
    capColor: '#56a8a3',
    spotColor: '#d4fffb',
    glowColor: 'rgba(88, 201, 185, 0.45)',
    growSeconds: 900,
    seedPrice: 55,
    sellPrice: 82,
    yieldMin: 2,
    yieldMax: 3,
    shopAvailable: false,
    rarity: 'Raro (Poço)',
    desc: 'Sementes encontradas no Poço. Brilha com luz azulada.'
  },
  dourado: {
    id: 'dourado',
    name: 'Névoa-Dourada',
    emoji: '✨',
    capColor: '#d9a441',
    spotColor: '#fff4c2',
    glowColor: 'rgba(224, 179, 84, 0.5)',
    growSeconds: 1200,
    seedPrice: 90,
    sellPrice: 135,
    yieldMin: 2,
    yieldMax: 4,
    shopAvailable: false,
    rarity: 'Raro (Poço)',
    desc: 'Solta pólen dourado valorizado no mercado externo.'
  },
  sombra: {
    id: 'sombra',
    name: 'Cogumelo-Sombra',
    emoji: '🌑',
    capColor: '#4c5b6e',
    spotColor: '#b7d4e8',
    glowColor: 'rgba(130, 175, 210, 0.45)',
    growSeconds: 1800,
    seedPrice: 140,
    sellPrice: 210,
    yieldMin: 2,
    yieldMax: 3,
    shopAvailable: false,
    rarity: 'Épico (Poço)',
    desc: 'Nascido nas profundezas do poço. Essencial para elixires.'
  }
};

export const LOOT_ITEMS = {
  orvalho_sombrio: {
    id: 'orvalho_sombrio',
    name: 'Orvalho Sombrio',
    emoji: '💧',
    sellPrice: 22,
    desc: 'Gotas frias coletadas nas paredes do poço.'
  },
  cristal_raiz: {
    id: 'cristal_raiz',
    name: 'Cristal de Raiz',
    emoji: '💎',
    sellPrice: 45,
    desc: 'Seiva petrificada das árvores ancestrais.'
  },
  po_espectro: {
    id: 'po_espectro',
    name: 'Pó de Espectro',
    emoji: '🌫️',
    sellPrice: 80,
    desc: 'Resíduo cintilante deixado por criaturas das sombras.'
  }
};

export const RECIPES = {
  pocao_brilho: {
    id: 'pocao_brilho',
    category: 'potion',
    categoryLabel: 'Poção',
    name: 'Poção de Cura Pequena',
    emoji: '🧪',
    unlockType: 'starter',
    ingredients: { brilho: 2, musgo: 1 },
    craftSeconds: 300,
    sellPrice: 52,
    desc: 'Recupera 30% da vida automaticamente no Poço (quando HP ≤ 30%).'
  },
  tonico_crescimento: {
    id: 'tonico_crescimento',
    category: 'potion',
    categoryLabel: 'Poção',
    name: 'Tônico de Esporos',
    emoji: '⚗️',
    unlockType: 'shop',
    recipePrice: 120,
    ingredients: { brilho: 2, rubro: 1, orvalho_sombrio: 1 },
    craftSeconds: 600,
    sellPrice: 115,
    usableBuff: 'fast_grow',
    desc: 'Pode ser vendido ou usado (+45% crescimento por 2 min).'
  },
  elixir_sombra: {
    id: 'elixir_sombra',
    category: 'potion',
    categoryLabel: 'Poção',
    name: 'Elixir das Sombras',
    emoji: '🍶',
    unlockType: 'chest',
    ingredients: { sombra: 1, lunar: 1, po_espectro: 1 },
    craftSeconds: 900,
    sellPrice: 360,
    usableBuff: 'shadow_might',
    desc: 'Receita Lendária (Baús do Poço). +50% força no Poço por 3 min.'
  },
  cha_musgo: {
    id: 'cha_musgo',
    category: 'tea',
    categoryLabel: 'Chá Especial',
    name: 'Chá Inicial de Musgo',
    emoji: '🍵',
    unlockType: 'starter',
    ingredients: { musgo: 2 },
    craftSeconds: 300,
    sellPrice: 64,
    desc: 'Infusão inicial perfumada, adorada na aldeia e fora dela.'
  },
  infusao_lunar: {
    id: 'infusao_lunar',
    category: 'tea',
    categoryLabel: 'Chá Especial',
    name: 'Infusão Lunar',
    emoji: '🫖',
    unlockType: 'shop',
    recipePrice: 180,
    ingredients: { lunar: 2, orvalho_sombrio: 1 },
    craftSeconds: 600,
    sellPrice: 215,
    desc: 'Chá prateado que acalma até criaturas noturnas.'
  },
  cha_dourado: {
    id: 'cha_dourado',
    category: 'tea',
    categoryLabel: 'Chá Especial',
    name: 'Chá de Esporos Dourados',
    emoji: '☕',
    unlockType: 'chest',
    ingredients: { dourado: 2, cristal_raiz: 1 },
    craftSeconds: 900,
    sellPrice: 340,
    desc: 'Receita Lendária (Baús do Poço). Bebida nobre muito valorizada.'
  },
  fumo_musgo: {
    id: 'fumo_musgo',
    category: 'pipe',
    categoryLabel: 'Erva de Cachimbo',
    name: 'Fumo-Fúngico',
    emoji: '🚬',
    unlockType: 'starter',
    ingredients: { musgo: 1, brilho: 1 },
    craftSeconds: 300,
    sellPrice: 48,
    desc: 'Erva inicial para cachimbo com aroma de pinho e esporos.'
  },
  fumo_nevoa: {
    id: 'fumo_nevoa',
    category: 'pipe',
    categoryLabel: 'Erva de Cachimbo',
    name: 'Fumo de Névoa da Floresta',
    emoji: '💨',
    unlockType: 'shop',
    recipePrice: 140,
    ingredients: { rubro: 2, musgo: 1 },
    craftSeconds: 600,
    sellPrice: 132,
    desc: 'Produz anéis de fumaça aromática que duram minutos.'
  },
  fumo_cinzas: {
    id: 'fumo_cinzas',
    category: 'pipe',
    categoryLabel: 'Erva de Cachimbo',
    name: 'Fumo de Cinzas Sombrias',
    emoji: '🕯️',
    unlockType: 'chest',
    ingredients: { dourado: 1, sombra: 1, orvalho_sombrio: 1 },
    craftSeconds: 900,
    sellPrice: 390,
    desc: 'Receita Lendária (Baús do Poço). Mistura cobiçada por anciões.'
  },
  // +4 Poções
  pocao_cura_media: {
    id: 'pocao_cura_media',
    category: 'potion',
    categoryLabel: 'Poção',
    name: 'Poção de Cura Média',
    emoji: '❤️‍🩹',
    unlockType: 'shop',
    recipePrice: 150,
    ingredients: { brilho: 2, rubro: 2 },
    craftSeconds: 600,
    sellPrice: 145,
    desc: 'Poção concentrada muito procurada por aventureiros.'
  },
  pocao_agilidade: {
    id: 'pocao_agilidade',
    category: 'potion',
    categoryLabel: 'Poção',
    name: 'Elixir dos Passos Ligeiros',
    emoji: '🥾',
    unlockType: 'shop',
    recipePrice: 200,
    ingredients: { musgo: 2, lunar: 1 },
    craftSeconds: 900,
    sellPrice: 190,
    usableBuff: 'swift_gnome',
    desc: 'Pode ser vendida ou usada (+45% velocidade do gnomo por 2m30s).'
  },
  pocao_fortuna: {
    id: 'pocao_fortuna',
    category: 'potion',
    categoryLabel: 'Poção',
    name: 'Poção da Fortuna',
    emoji: '🪙',
    unlockType: 'shop',
    recipePrice: 260,
    ingredients: { dourado: 1, rubro: 2, cristal_raiz: 1 },
    craftSeconds: 1200,
    sellPrice: 285,
    usableBuff: 'gold_rush',
    desc: 'Pode ser vendida ou usada (+30% ouro em vendas e pedidos).'
  },
  pocao_ancestral: {
    id: 'pocao_ancestral',
    category: 'potion',
    categoryLabel: 'Poção',
    name: 'Néctar Ancestral da Floresta',
    emoji: '🏺',
    unlockType: 'chest',
    ingredients: { dourado: 2, sombra: 1, po_espectro: 1 },
    craftSeconds: 1500,
    sellPrice: 520,
    usableBuff: 'fast_grow',
    desc: 'Receita Lendária (Baús do Poço). Essência pura das árvores antigas.'
  },
  // +4 Chás
  cha_rubro: {
    id: 'cha_rubro',
    category: 'tea',
    categoryLabel: 'Chá Especial',
    name: 'Chá de Esporo-Rubro',
    emoji: '🫖',
    unlockType: 'shop',
    recipePrice: 130,
    ingredients: { rubro: 2, brilho: 1 },
    craftSeconds: 600,
    sellPrice: 130,
    desc: 'Bebida quente e picante que aquece nas noites da floresta.'
  },
  cha_raizes: {
    id: 'cha_raizes',
    category: 'tea',
    categoryLabel: 'Chá Especial',
    name: 'Infusão de Raízes Antigas',
    emoji: '🍵',
    unlockType: 'shop',
    recipePrice: 195,
    ingredients: { musgo: 2, cristal_raiz: 1 },
    craftSeconds: 900,
    sellPrice: 210,
    desc: 'Sabor terroso profundo, servido em cerimônias da aldeia.'
  },
  cha_sereno: {
    id: 'cha_sereno',
    category: 'tea',
    categoryLabel: 'Chá Especial',
    name: 'Chá do Orvalho Sereno',
    emoji: '🫧',
    unlockType: 'shop',
    recipePrice: 240,
    ingredients: { lunar: 2, musgo: 2, orvalho_sombrio: 1 },
    craftSeconds: 1200,
    sellPrice: 275,
    desc: 'Chá refrescante com brilho suave de vaga-lumes.'
  },
  cha_eclipse: {
    id: 'cha_eclipse',
    category: 'tea',
    categoryLabel: 'Chá Especial',
    name: 'Chá do Eclipse Sombrio',
    emoji: '🌑',
    unlockType: 'chest',
    ingredients: { sombra: 2, lunar: 1, po_espectro: 1 },
    craftSeconds: 1500,
    sellPrice: 495,
    desc: 'Receita Lendária (Baús do Poço). Infusão rara de sabor inesquecível.'
  },
  // +4 Ervas de Fumo
  fumo_brilho: {
    id: 'fumo_brilho',
    category: 'pipe',
    categoryLabel: 'Erva de Cachimbo',
    name: 'Fumo de Brilho Suave',
    emoji: '🌿',
    unlockType: 'shop',
    recipePrice: 115,
    ingredients: { brilho: 3 },
    craftSeconds: 600,
    sellPrice: 118,
    desc: 'Solta fagulhas douradas delicadas ao acender o cachimbo.'
  },
  fumo_lunar: {
    id: 'fumo_lunar',
    category: 'pipe',
    categoryLabel: 'Erva de Cachimbo',
    name: 'Fumo da Lua Prateada',
    emoji: '🌙',
    unlockType: 'shop',
    recipePrice: 175,
    ingredients: { lunar: 2, brilho: 1 },
    craftSeconds: 900,
    sellPrice: 205,
    desc: 'Fumaça azulada que cheira a chuva fresca da floresta.'
  },
  fumo_raiz: {
    id: 'fumo_raiz',
    category: 'pipe',
    categoryLabel: 'Erva de Cachimbo',
    name: 'Fumo de Cristal e Musgo',
    emoji: '💎',
    unlockType: 'shop',
    recipePrice: 230,
    ingredients: { musgo: 2, rubro: 1, cristal_raiz: 1 },
    craftSeconds: 1200,
    sellPrice: 268,
    desc: 'Mistura encorpada com queima lenta e aroma adocicado.'
  },
  fumo_anciao: {
    id: 'fumo_anciao',
    category: 'pipe',
    categoryLabel: 'Erva de Cachimbo',
    name: 'Fumo Real do Ancião',
    emoji: '👑',
    unlockType: 'chest',
    ingredients: { dourado: 2, sombra: 1, cristal_raiz: 1 },
    craftSeconds: 1500,
    sellPrice: 540,
    desc: 'Receita Lendária (Baús do Poço). A obra-prima dos gnomos fumeiros.'
  }
};

export const GNOME_SKILLS = {
  anel_fumaca: {
    id: 'anel_fumaca',
    name: 'Anel de Fumaça',
    emoji: '💨',
    maxLevel: 5,
    desc: 'A cada 3 ataques com o cachimbo, dispara um anel mágico que causa dano extra (+35% por nível).'
  },
  brasa: {
    id: 'brasa',
    name: 'Brasa do Cachimbo',
    emoji: '🔥',
    maxLevel: 5,
    desc: 'Queima as sombras causando dano contínuo extra (+3 de dano por turno por nível).'
  },
  nevoa: {
    id: 'nevoa',
    name: 'Névoa Protetora',
    emoji: '🌫️',
    maxLevel: 5,
    desc: 'Envolve o gnomo em fumaça aromática (+6% chance de esquiva por nível).'
  },
  sopro_esporos: {
    id: 'sopro_esporos',
    name: 'Sopro de Esporos',
    emoji: '✨',
    maxLevel: 5,
    desc: 'Os ataques do cachimbo drenam vitalidade das sombras (+4% de roubo de vida por nível).'
  }
};

export const DUNGEON_ENEMIES = [
  { name: 'Sombra Rastejante', emoji: '🕷️', minFloor: 1, baseHp: 28, baseAtk: 5, xp: 14 },
  { name: 'Besouro de Esporo', emoji: '🪲', minFloor: 1, baseHp: 34, baseAtk: 6, xp: 16 },
  { name: 'Morcego Sombrio', emoji: '🦇', minFloor: 3, baseHp: 46, baseAtk: 8, xp: 24 },
  { name: 'Limo Fúngico', emoji: '🟢', minFloor: 5, baseHp: 62, baseAtk: 10, xp: 34 },
  { name: 'Espectro da Raiz', emoji: '👻', minFloor: 7, baseHp: 82, baseAtk: 13, xp: 48 },
  { name: 'Guardião do Abismo', emoji: '💀', minFloor: 10, baseHp: 110, baseAtk: 16, xp: 68 }
];

export const INCUBATOR_COST = 350;
export const INCUBATOR_SLOTS = 2;

export const PET_RANKS = {
  D: { rank: 'D', hatchSeconds: 2 * 3600, weight: 42, atkBonus: 3, hpBonus: 15, color: '#9fb0a2' },
  C: { rank: 'C', hatchSeconds: 4 * 3600, weight: 28, atkBonus: 6, hpBonus: 30, color: '#6ec486' },
  B: { rank: 'B', hatchSeconds: 6 * 3600, weight: 16, atkBonus: 11, hpBonus: 55, color: '#58c9b9' },
  A: { rank: 'A', hatchSeconds: 8 * 3600, weight: 9, atkBonus: 18, hpBonus: 90, color: '#e0b354' },
  S: { rank: 'S', hatchSeconds: 10 * 3600, weight: 4, atkBonus: 28, hpBonus: 140, color: '#eb8854' },
  SS: { rank: 'SS', hatchSeconds: 12 * 3600, weight: 1, atkBonus: 45, hpBonus: 220, color: '#f5d76e' }
};

export const PET_SPECIES = [
  { name: 'Sapo-Cogumelo', emoji: '🐸' },
  { name: 'Raposa-Esporo', emoji: '🦊' },
  { name: 'Coruja-Lunar', emoji: '🦉' },
  { name: 'Texugo-Musgo', emoji: '🦡' },
  { name: 'Cervo-Brilho', emoji: '🦌' },
  { name: 'Dragão-Fúngico', emoji: '🐉' }
];

export function rollPetEgg() {
  const ranks = Object.values(PET_RANKS);
  const total = ranks.reduce((sum, r) => sum + r.weight, 0);
  let r = Math.random() * total;
  let chosen = ranks[0];
  for (const item of ranks) {
    r -= item.weight;
    if (r <= 0) {
      chosen = item;
      break;
    }
  }
  const species = PET_SPECIES[Math.floor(Math.random() * PET_SPECIES.length)];
  return {
    id: `egg_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    rank: chosen.rank,
    hatchSeconds: chosen.hatchSeconds,
    speciesName: species.name,
    emoji: species.emoji
  };
}

export const DUNGEON_FLOORS = [
  {
    id: 'borda',
    name: 'Borda do Poço',
    depth: '15m',
    recommendedPower: 10,
    durationSec: 12,
    enemy: { name: 'Sombra Rastejante', emoji: '🕷️', hp: 36, atk: 5 },
    goldRange: [18, 34],
    lootTable: [
      { type: 'loot', id: 'orvalho_sombrio', chance: 0.75, qty: 1 },
      { type: 'seed', id: 'lunar', chance: 0.45, qty: 1 },
      { type: 'seed', id: 'rubro', chance: 0.5, qty: 1 }
    ]
  },
  {
    id: 'caverna',
    name: 'Caverna Úmida',
    depth: '45m',
    recommendedPower: 18,
    durationSec: 18,
    enemy: { name: 'Morcego de Esporo', emoji: '🦇', hp: 68, atk: 9 },
    goldRange: [42, 75],
    lootTable: [
      { type: 'loot', id: 'orvalho_sombrio', chance: 0.65, qty: 2 },
      { type: 'loot', id: 'cristal_raiz', chance: 0.6, qty: 1 },
      { type: 'seed', id: 'lunar', chance: 0.5, qty: 1 },
      { type: 'seed', id: 'dourado', chance: 0.42, qty: 1 }
    ]
  },
  {
    id: 'abismo',
    name: 'Abismo das Raízes',
    depth: '90m',
    recommendedPower: 30,
    durationSec: 24,
    enemy: { name: 'Espectro das Sombras', emoji: '👻', hp: 115, atk: 14 },
    goldRange: [95, 160],
    lootTable: [
      { type: 'loot', id: 'cristal_raiz', chance: 0.7, qty: 2 },
      { type: 'loot', id: 'po_espectro', chance: 0.65, qty: 1 },
      { type: 'seed', id: 'dourado', chance: 0.45, qty: 1 },
      { type: 'seed', id: 'sombra', chance: 0.48, qty: 1 }
    ]
  }
];

export const BUFF_DEFS = {
  fast_grow: {
    id: 'fast_grow',
    name: 'Chuva de Esporos',
    emoji: '🌧️',
    desc: '+45% velocidade de crescimento',
    durationSec: 120,
    growMult: 1.45
  },
  gold_rush: {
    id: 'gold_rush',
    name: 'Bênção do Mercador',
    emoji: '🪙',
    desc: '+30% ouro em vendas e pedidos',
    durationSec: 150,
    goldMult: 1.3
  },
  shadow_might: {
    id: 'shadow_might',
    name: 'Coragem do Poço',
    emoji: '⚔️',
    desc: '+50% força na masmorra',
    durationSec: 180,
    powerMult: 1.5
  },
  swift_gnome: {
    id: 'swift_gnome',
    name: 'Passos Ligeiros',
    emoji: '🥾',
    desc: '+45% velocidade do gnomo',
    durationSec: 150,
    speedMult: 1.45
  }
};

export const CREATURES = [
  { name: 'Coruja Mercadora', emoji: '🦉', title: 'Correio Noturno' },
  { name: 'Sapo Alquimista', emoji: '🐸', title: 'Brejo Antigo' },
  { name: 'Texugo Fumeiro', emoji: '🦡', title: 'Toca do Carvalho' },
  { name: 'Fada das Raízes', emoji: '🧚', title: 'Clareira Alta' },
  { name: 'Goblin Colecionador', emoji: '👺', title: 'Mercado Externo' },
  { name: 'Elfo Errante', emoji: '🧝', title: 'Trilha Secreta' }
];

export const PLOT_UNLOCK_COSTS = [0, 0, 0, 0, 45, 95, 175, 290, 460];

export function getItemMeta(itemId) {
  if (MUSHROOMS[itemId]) return { ...MUSHROOMS[itemId], kind: 'mushroom' };
  if (LOOT_ITEMS[itemId]) return { ...LOOT_ITEMS[itemId], kind: 'loot' };
  if (RECIPES[itemId]) return { ...RECIPES[itemId], kind: 'crafted' };
  return { id: itemId, name: itemId, emoji: '📦', sellPrice: 10, kind: 'other' };
}
