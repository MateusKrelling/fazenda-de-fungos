export const ASSETS_BASE_URL = 'https://mateuskrelling.github.io/criador-assets-jogos/assets';

// Metadados essenciais para recorte de spritesheet (frames, fps, w, h)
const ANIM_16_32 = { w: 32, h: 32, frames: 16, fps: 10, animated: true };
const ANIM_16_48 = { w: 48, h: 48, frames: 16, fps: 10, animated: true };
const ANIM_16_16 = { w: 16, h: 16, frames: 16, fps: 10, animated: true };
const STATIC_32 = { w: 32, h: 32, frames: 1, fps: 1, animated: false };
const STATIC_48 = { w: 48, h: 48, frames: 1, fps: 1, animated: false };
const STATIC_48_32 = { w: 48, h: 32, frames: 1, fps: 1, animated: false };

export const SPRITE_META = {
  // Personagens
  'fazenda-gnomo-heroi': ANIM_16_32,
  'gnomo-heroi-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'npc-bramble-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'npc-lumi-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'npc-pipoca-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'pet-sapo-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'pet-coruja-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'pet-texugo-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'pet-raposa-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'boss-aranha-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'inimigo-aranha-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'inimigo-besouro-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'inimigo-morcego-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'inimigo-limo-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'inimigo-espectro-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'inimigo-guardiao-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'chefe-esporo-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'chefe-espectro-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'chefe-golem-ds': { w: 256, h: 256, frames: 16, fps: 16, animated: true },
  'fazenda-npc-bramble': ANIM_16_32,
  'fazenda-npc-lumi': ANIM_16_32,
  'fazenda-npc-pipoca': ANIM_16_32,
  'fazenda-npc-guardiao': ANIM_16_32,

  // Fungos
  'fazenda-cogumelo-brilho': ANIM_16_32,
  'fazenda-cogumelo-musgo': ANIM_16_32,
  'fazenda-cogumelo-rubro': ANIM_16_32,
  'fazenda-cogumelo-lunar': ANIM_16_32,
  'fazenda-cogumelo-dourado': ANIM_16_32,
  'fazenda-cogumelo-sombra': ANIM_16_32,
  'broto-fungo': ANIM_16_32,

  // Construções
  'fazenda-casa-cogumelo': ANIM_16_48,
  'casa-npc-bramble': ANIM_16_48,
  'casa-npc-lumi': ANIM_16_48,
  'casa-npc-pipoca': ANIM_16_48,
  'casa-npc-ancioes': ANIM_16_48,
  'casa-npc-orvalho': ANIM_16_48,
  'fazenda-poco-masmorra': ANIM_16_48,
  'fazenda-barraca-mercado': ANIM_16_48,
  'fazenda-bancada-alquimia': ANIM_16_48,
  'fazenda-portao-fronteira': STATIC_48,
  'portao-aldeia-vertical': { w: 40, h: 64, frames: 1, fps: 1, animated: false },

  // Cenário & Props
  'fazenda-arvore-ancestral': ANIM_16_48,
  'arvore-pinheiro-secreto': ANIM_16_48,
  'arvore-cogumelo-gigante': ANIM_16_48,
  'arvore-salgueiro-lunar': ANIM_16_48,
  'arbusto-esporos': ANIM_16_32,
  'fazenda-canteiro-terra': STATIC_48_32,
  'canteiro-bloqueado': STATIC_48_32,
  'fazenda-ponte-madeira': STATIC_48_32,
  'fazenda-lanterna-praca': ANIM_16_32,
  'banco-praca': STATIC_32,
  'fazenda-pilao-alquimia': ANIM_16_32,
  'fazenda-bau-tesouro': ANIM_16_32,
  'bau-tesouro-aberto': ANIM_16_32,
  'fazenda-incubadora-ovos': ANIM_16_32,
  'escada-masmorra': STATIC_32,
  'tile-piso-poco': STATIC_32,
  'tile-gramado-floresta': STATIC_32,
  'tile-gramado-flores': ANIM_16_32,
  'tile-caminho-terra': STATIC_32,
  'tile-praca-pedra': STATIC_32,
  'tile-rio-agua': ANIM_16_32,
  'balde-resgate-poco': ANIM_16_32,
  'projetil-fumaca': ANIM_16_16,

  // Inimigos & Chefes
  'fazenda-inimigo-aranha': ANIM_16_32,
  'fazenda-inimigo-besouro': ANIM_16_32,
  'fazenda-inimigo-morcego': ANIM_16_32,
  'fazenda-inimigo-limo': ANIM_16_32,
  'fazenda-inimigo-espectro': ANIM_16_32,
  'fazenda-inimigo-guardiao-abismo': ANIM_16_32,
  'fazenda-chefe-aranha-corrompida': ANIM_16_48,
  'fazenda-chefe-esporo-corrompido': ANIM_16_48,
  'fazenda-chefe-golem-musgo': ANIM_16_48,
  'fazenda-chefe-espectro-raizes': ANIM_16_48,

  // Pets & Criaturas
  'pet-sapo-cogumelo': ANIM_16_32,
  'pet-raposa-esporo': ANIM_16_32,
  'pet-coruja-lunar': ANIM_16_32,
  'pet-texugo-musgo': ANIM_16_32,
  'pet-cervo-brilho': ANIM_16_32,
  'pet-dragao-fungico': ANIM_16_32,
  'ovo-pet-misterioso': ANIM_16_32,
  'criatura-coruja-mercadora': ANIM_16_32,
  'criatura-sapo-alquimista': ANIM_16_32,
  'criatura-texugo-fumeiro': ANIM_16_32,
  'criatura-fada-raizes': ANIM_16_32,
  'criatura-goblin-colecionador': ANIM_16_32,
  'criatura-elfo-errante': ANIM_16_32,

  // Habilidades & Buffs
  'skill-anel-fumaca': ANIM_16_32,
  'skill-brasa-cachimbo': ANIM_16_32,
  'skill-nevoa-protetora': ANIM_16_32,
  'skill-sopro-esporos': ANIM_16_32,
  'buff-chuva-esporos': ANIM_16_32,
  'buff-bencao-mercador': ANIM_16_32,
  'buff-coragem-poco': ANIM_16_32,
  'buff-passos-ligeiros': ANIM_16_32,

  // Itens
  'loot-orvalho-sombrio': ANIM_16_32,
  'loot-cristal-raiz': ANIM_16_32,
  'loot-po-espectro': ANIM_16_32,
  'pocao-cura-pequena': ANIM_16_32,
  'tonico-esporos': ANIM_16_32,
  'elixir-sombras': ANIM_16_32,
  'pocao-cura-media': ANIM_16_32,
  'elixir-passos-ligeiros': ANIM_16_32,
  'pocao-fortuna': ANIM_16_32,
  'nectar-ancestral': ANIM_16_32,
  'cha-musgo': ANIM_16_32,
  'infusao-lunar': ANIM_16_32,
  'cha-esporos-dourados': ANIM_16_32,
  'cha-esporo-rubro': ANIM_16_32,
  'infusao-raizes-antigas': ANIM_16_32,
  'cha-orvalho-sereno': ANIM_16_32,
  'cha-eclipse-sombrio': ANIM_16_32,
  'fumo-fungico': ANIM_16_32,
  'fumo-nevoa-floresta': ANIM_16_32,
  'fumo-cinzas-sombrias': ANIM_16_32,
  'fumo-brilho-suave': ANIM_16_32,
  'fumo-lua-prateada': ANIM_16_32,
  'fumo-cristal-musgo': ANIM_16_32,
  'fumo-real-anciao': ANIM_16_32,
  'pergaminho-receita': STATIC_32,

  // UI
  'ui-painel-moldura': STATIC_48,
  'ui-emblema-bosque': ANIM_16_32,
  'ui-icone-canteiros': STATIC_32,
  'ui-icone-pets': STATIC_32,
  'ui-icone-poco': STATIC_32,
  'ui-icone-mercado': STATIC_32,
  'ui-icone-config': STATIC_32,
  'ui-icone-coracao': ANIM_16_32,
  'ui-icone-escudo': STATIC_32,
  'ui-icone-estrela-xp': ANIM_16_32,
  'ui-icone-cadeado': STATIC_32,
  'fazenda-ui-moeda-ouro': ANIM_16_32,
  'fazenda-ui-pocao-cura': ANIM_16_32,
  'fazenda-ui-cha-especial': ANIM_16_32,
  'fazenda-ui-cachimbo': ANIM_16_32,
  'fazenda-ui-pergaminho-pedido': STATIC_32,

  // Minigame Macerar no Pilão
  'macerar-bancada-madeira': { w: 96, h: 32, frames: 1, fps: 1, animated: false },
  'macerar-tigela-pilao': { w: 64, h: 48, frames: 1, fps: 1, animated: false },
  'macerar-mao-pilao': { w: 32, h: 48, frames: 1, fps: 1, animated: false },
  'macerar-frasco-vidro': { w: 32, h: 32, frames: 2, fps: 2, animated: true }
};

export const MUSHROOM_SPRITES = {
  brilho: 'fazenda-cogumelo-brilho',
  musgo: 'fazenda-cogumelo-musgo',
  rubro: 'fazenda-cogumelo-rubro',
  lunar: 'fazenda-cogumelo-lunar',
  dourado: 'fazenda-cogumelo-dourado',
  sombra: 'fazenda-cogumelo-sombra'
};

export const ITEM_SPRITES = {
  ...MUSHROOM_SPRITES,
  orvalho_sombrio: 'loot-orvalho-sombrio',
  cristal_raiz: 'loot-cristal-raiz',
  po_espectro: 'loot-po-espectro',
  pocao_brilho: 'pocao-cura-pequena',
  tonico_crescimento: 'tonico-esporos',
  elixir_sombra: 'elixir-sombras',
  pocao_cura_media: 'pocao-cura-media',
  pocao_agilidade: 'elixir-passos-ligeiros',
  pocao_fortuna: 'pocao-fortuna',
  pocao_ancestral: 'nectar-ancestral',
  cha_musgo: 'cha-musgo',
  infusao_lunar: 'infusao-lunar',
  cha_dourado: 'cha-esporos-dourados',
  cha_rubro: 'cha-esporo-rubro',
  cha_raizes: 'infusao-raizes-antigas',
  cha_sereno: 'cha-orvalho-sereno',
  cha_eclipse: 'cha-eclipse-sombrio',
  fumo_musgo: 'fumo-fungico',
  fumo_nevoa: 'fumo-nevoa-floresta',
  fumo_cinzas: 'fumo-cinzas-sombrias',
  fumo_brilho: 'fumo-brilho-suave',
  fumo_lunar: 'fumo-lua-prateada',
  fumo_raiz: 'fumo-cristal-musgo',
  fumo_anciao: 'fumo-real-anciao'
};

export const ENEMY_SPRITES = {
  'Sombra Rastejante': 'inimigo-aranha-ds',
  'Besouro de Esporo': 'inimigo-besouro-ds',
  'Morcego Sombrio': 'inimigo-morcego-ds',
  'Limo Fúngico': 'inimigo-limo-ds',
  'Espectro da Raiz': 'inimigo-espectro-ds',
  'Guardião do Abismo': 'inimigo-guardiao-ds',
  'Senhor dos Esporos Sombrios': 'chefe-esporo-ds',
  'Aranha Ancestral do Poço': 'boss-aranha-ds',
  'Espectro das Raízes Profundas': 'chefe-espectro-ds',
  'Golem de Pedra e Musgo': 'chefe-golem-ds'
};

export const NPC_SPRITES = {
  'Vovô Bramble': 'npc-bramble-ds',
  'Tia Lumi': 'npc-lumi-ds',
  'Mestre Pipoca': 'npc-pipoca-ds',
  'Guardião da Praça': 'fazenda-npc-guardiao'
};

export const HOUSE_SPRITES = {
  'Sua Casa': 'fazenda-casa-cogumelo',
  'Casa do Vovô Bramble': 'casa-npc-bramble',
  'Cabana da Tia Lumi': 'casa-npc-lumi',
  'Toca do Mestre Pipoca': 'casa-npc-pipoca',
  'Estufa dos Anciões': 'casa-npc-ancioes',
  'Abrigo do Orvalho': 'casa-npc-orvalho'
};

export const PET_SPRITES = {
  'Sapo-Cogumelo': 'pet-sapo-ds',
  'Raposa-Esporo': 'pet-raposa-ds',
  'Coruja-Lunar': 'pet-coruja-ds',
  'Texugo-Musgo': 'pet-texugo-ds',
  'Cervo-Brilho': 'pet-cervo-brilho',
  'Dragão-Fúngico': 'pet-dragao-fungico'
};

export const CREATURE_SPRITES = {
  'Coruja Mercadora': 'criatura-coruja-mercadora',
  'Sapo Alquimista': 'criatura-sapo-alquimista',
  'Texugo Fumeiro': 'criatura-texugo-fumeiro',
  'Fada das Raízes': 'criatura-fada-raizes',
  'Goblin Colecionador': 'criatura-goblin-colecionador',
  'Elfo Errante': 'criatura-elfo-errante'
};

export const SKILL_SPRITES = {
  anel_fumaca: 'skill-anel-fumaca',
  brasa: 'skill-brasa-cachimbo',
  nevoa: 'skill-nevoa-protetora',
  sopro_esporos: 'skill-sopro-esporos'
};

const imageCache = new Map();

export function getSpriteUrl(assetId, preferGif = false) {
  const meta = SPRITE_META[assetId];
  if (!meta) return null;
  if (preferGif && meta.animated) {
    return `${ASSETS_BASE_URL}/${assetId}/${assetId}.gif`;
  }
  const file = meta.animated ? `${assetId}.spritesheet.png` : `${assetId}.png`;
  return `${ASSETS_BASE_URL}/${assetId}/${file}`;
}

export function getLoadedImage(assetId) {
  if (typeof window === 'undefined' || typeof window.Image === 'undefined') return null;
  if (!SPRITE_META[assetId]) return null;
  if (imageCache.has(assetId)) {
    const entry = imageCache.get(assetId);
    return entry.ready ? entry.img : null;
  }
  const img = new window.Image();
  img.crossOrigin = 'anonymous';
  const entry = { img, ready: false, failed: false };
  img.onload = () => {
    entry.ready = true;
  };
  img.onerror = () => {
    entry.failed = true;
  };
  img.src = getSpriteUrl(assetId, false);
  imageCache.set(assetId, entry);
  return null;
}

export function drawSprite(ctx, assetId, cx, cy, drawW, drawH, now = 0, opts = {}) {
  const img = getLoadedImage(assetId);
  const meta = SPRITE_META[assetId];
  if (!img || !meta) return false;

  const frameW = meta.w ?? meta.frameW;
  const frameH = meta.h ?? meta.frameH;
  if (!frameW || !frameH) return false;

  const frame = meta.animated
    ? Math.floor(((now / 1000) * meta.fps) % meta.frames)
    : 0;
  const sx = frame * frameW;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, cy);
  if (opts.flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, sx, 0, frameW, frameH, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  return true;
}

export function uiSpriteImg(assetId, size = 24, alt = '') {
  const url = getSpriteUrl(assetId, true);
  if (!url) return '';
  return `<img class="px-icon" src="${url}" width="${size}" height="${size}" alt="${alt}" loading="lazy" />`;
}
