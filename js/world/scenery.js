import { MUSHROOMS } from '../data.js';
import { getPlotProgress, isPlotReady } from '../state.js';
import {
  drawSprite,
  getLoadedImage,
  SPRITE_META,
  MUSHROOM_SPRITES,
  HOUSE_SPRITES,
  NPC_SPRITES
} from '../assets.js';

const TREE_SPRITES = [
  'fazenda-arvore-ancestral',
  'arvore-pinheiro-secreto',
  'arvore-cogumelo-gigante',
  'arvore-salgueiro-lunar'
];

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const GRASS_TINT = 'rgba(10, 26, 16, 0.36)';

const FLOWER_PATCHES = (() => {
  const rand = createSeededRandom(42197);
  const patches = [];
  let attempts = 0;
  while (patches.length < 52 && attempts < 1400) {
    attempts++;
    const x = Math.round(170 + rand() * 2300);
    const y = Math.round(160 + rand() * 1330);
    // Evitar praça central
    if (Math.hypot(x - 1320, y - 825) < 195) continue;
    // Evitar faixa do rio
    if (Math.abs(x - 1695) < 105) continue;
    // Evitar interior imediato dos canteiros da fazenda
    if (x > 460 && x < 860 && y > 690 && y < 960) continue;
    // Evitar caminho horizontal principal (casa -> poço -> mercado)
    if (y > 785 && y < 865 && x > 540 && x < 2160) continue;
    // Evitar aglomeração excessiva
    let tooClose = false;
    for (const p of patches) {
      if (Math.hypot(x - p.x, y - p.y) < 135) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    patches.push({ x, y });
  }
  return patches;
})();

const TERRAIN_PATCHES = (() => {
  const rand = createSeededRandom(91337);
  const colors = [
    'rgba(10, 30, 18, 0.22)',
    'rgba(38, 110, 58, 0.14)',
    'rgba(116, 88, 42, 0.13)',
    'rgba(18, 52, 34, 0.18)'
  ];
  const list = [];
  for (let i = 0; i < 44; i++) {
    list.push({
      x: Math.round(120 + rand() * 2400),
      y: Math.round(100 + rand() * 1450),
      rx: Math.round(60 + rand() * 110),
      ry: Math.round(40 + rand() * 75),
      rot: rand() * Math.PI,
      color: colors[i % colors.length]
    });
  }
  return list;
})();

const TERRAIN_DETAILS = (() => {
  const rand = createSeededRandom(73519);
  const palette = [
    '#2f6b3a', // trevo escuro
    '#4c8f4a', // trevo claro
    '#7c633b', // folha seca
    '#9a7946', // folha âmbar
    '#5e6b63'  // pedrinha
  ];
  const list = [];
  for (let i = 0; i < 150; i++) {
    const x = Math.round(90 + rand() * 2460);
    const y = Math.round(80 + rand() * 1490);
    if (Math.abs(x - 1695) < 60) continue;
    list.push({
      x,
      y,
      w: rand() > 0.5 ? 4 : 3,
      h: rand() > 0.6 ? 4 : 3,
      color: palette[Math.floor(rand() * palette.length)]
    });
  }
  return list;
})();

const patternCache = new Map();
const tintedTileCache = new Map();
let terrainCacheCanvas = null;
let terrainCacheKey = '';

function getTilePattern(ctx, assetId, tileSize = 64, now = 0, tintColor = null) {
  const img = getLoadedImage(assetId);
  const meta = SPRITE_META[assetId];
  if (!img || !meta || typeof document === 'undefined') return null;

  const frame = meta.animated
    ? Math.floor(((now / 1000) * meta.fps) % meta.frames)
    : 0;
  const cacheKey = `${assetId}:${tileSize}:${frame}:${tintColor || ''}`;
  if (patternCache.has(cacheKey)) {
    return patternCache.get(cacheKey);
  }

  const off = document.createElement('canvas');
  off.width = tileSize;
  off.height = tileSize;
  const offCtx = off.getContext('2d');
  if (!offCtx) return null;

  offCtx.imageSmoothingEnabled = false;
  offCtx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, 0, 0, tileSize, tileSize);
  if (tintColor) {
    offCtx.fillStyle = tintColor;
    offCtx.fillRect(0, 0, tileSize, tileSize);
  }
  const pattern = ctx.createPattern(off, 'repeat');
  if (pattern) {
    patternCache.set(cacheKey, pattern);
  }
  return pattern;
}

function getTintedTileCanvas(assetId, tileSize = 48, now = 0, tintColor = null) {
  const img = getLoadedImage(assetId);
  const meta = SPRITE_META[assetId];
  if (!img || !meta || typeof document === 'undefined') return null;

  const frame = meta.animated
    ? Math.floor(((now / 1000) * meta.fps) % meta.frames)
    : 0;
  const cacheKey = `${assetId}:${tileSize}:${frame}:${tintColor || ''}`;
  if (tintedTileCache.has(cacheKey)) {
    return tintedTileCache.get(cacheKey);
  }

  const off = document.createElement('canvas');
  off.width = tileSize;
  off.height = tileSize;
  const offCtx = off.getContext('2d');
  if (!offCtx) return null;

  offCtx.imageSmoothingEnabled = false;
  offCtx.drawImage(img, frame * meta.w, 0, meta.w, meta.h, 0, 0, tileSize, tileSize);
  if (tintColor) {
    offCtx.fillStyle = tintColor;
    offCtx.fillRect(0, 0, tileSize, tileSize);
  }
  tintedTileCache.set(cacheKey, off);
  return off;
}

export function drawStationLabel(ctx, x, y, text) {
  ctx.save();
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = 'rgba(12, 19, 14, 0.8)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 10, w, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#e2ece3';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 3);
  ctx.restore();
}

function drawPlazaStaticBase(ctx, wellPos) {
  const px = wellPos.x;
  const py = wellPos.y;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. Anel externo de terra batida com dissolução orgânica no gramado
  const dirtPattern = getTilePattern(ctx, 'tile-caminho-terra', 64, 0);
  const outerDirtGrad = ctx.createRadialGradient(px, py, 146, px, py, 184);
  outerDirtGrad.addColorStop(0, 'rgba(66, 48, 30, 0.42)');
  outerDirtGrad.addColorStop(0.55, 'rgba(54, 40, 24, 0.24)');
  outerDirtGrad.addColorStop(1, 'rgba(54, 40, 24, 0)');
  ctx.fillStyle = outerDirtGrad;
  ctx.beginPath();
  ctx.arc(px, py, 184, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    const jitter = Math.sin(i * 3.1 + 0.7) * 6 + Math.cos(i * 5.3) * 4;
    const r = 172 + jitter;
    const vx = px + Math.cos(ang) * r;
    const vy = py + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.globalAlpha = 0.86;
  ctx.fillStyle = dirtPattern || 'rgba(104, 82, 56, 0.55)';
  ctx.fill();
  ctx.restore();

  // Manchas de terra e pedrinhas se dissolvendo na grama ao redor do anel externo
  for (let i = 0; i < 44; i++) {
    const ang = (i / 44) * Math.PI * 2 + Math.sin(i * 7.13) * 0.06;
    const dist = 166 + ((i * 19) % 24);
    const sx = Math.round(px + Math.cos(ang) * dist);
    const sy = Math.round(py + Math.sin(ang) * dist);
    const w = 6 + ((i * 5) % 8);
    const h = 4 + ((i * 3) % 5);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 72, 48, 0.42)' : 'rgba(68, 52, 34, 0.34)';
    ctx.fillRect(sx - Math.floor(w / 2), sy - Math.floor(h / 2), w, h);
    if (i % 4 === 0) {
      ctx.fillStyle = 'rgba(138, 134, 120, 0.52)';
      ctx.fillRect(sx + 2, sy - 2, 3, 2);
    }
  }

  // 2. Círculo principal de pedra com contorno levemente irregular
  const plazaPattern = getTilePattern(ctx, 'tile-praca-pedra', 64, 0);
  ctx.fillStyle = plazaPattern || 'rgba(116, 114, 102, 0.34)';
  ctx.beginPath();
  for (let i = 0; i < 56; i++) {
    const ang = (i / 56) * Math.PI * 2;
    const wobble = Math.sin(i * 4.7) * 4.5 + Math.cos(i * 7.3) * 2.5;
    const r = 146 + wobble;
    const vx = px + Math.cos(ang) * r;
    const vy = py + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
  ctx.fill();

  // 3. Borda irregular de paralelepípedos / lajes espaçadas e tufos de musgo
  for (let i = 0; i < 52; i++) {
    const ang = (i / 52) * Math.PI * 2 + Math.sin(i * 2.9) * 0.04;
    const ringOffset = (i % 3 === 0 ? 155 : i % 3 === 1 ? 148 : 162) + Math.sin(i * 5.1) * 4;
    const bx = Math.round(px + Math.cos(ang) * ringOffset);
    const by = Math.round(py + Math.sin(ang) * ringOffset);
    const bw = 9 + ((i * 7) % 7);
    const bh = 6 + ((i * 5) % 5);

    // Sombra pixel art do paralelepípedo
    ctx.fillStyle = 'rgba(24, 22, 18, 0.42)';
    ctx.fillRect(bx - Math.floor(bw / 2) + 1, by - Math.floor(bh / 2) + 2, bw, bh);

    // Corpo da pedra cinza
    ctx.fillStyle = i % 2 === 0 ? '#8c897d' : '#7b786c';
    ctx.fillRect(bx - Math.floor(bw / 2), by - Math.floor(bh / 2), bw, bh);

    // Realce superior em pixel art
    ctx.fillStyle = 'rgba(196, 192, 174, 0.45)';
    ctx.fillRect(bx - Math.floor(bw / 2) + 1, by - Math.floor(bh / 2), bw - 2, 2);

    // Tufos de musgo verde entre as lajes
    if (i % 2 === 0) {
      const mx = Math.round(px + Math.cos(ang + 0.06) * (ringOffset - 3));
      const my = Math.round(py + Math.sin(ang + 0.06) * (ringOffset - 3));
      ctx.fillStyle = '#3d6338';
      ctx.fillRect(mx - 3, my - 2, 6, 4);
      ctx.fillStyle = '#588246';
      ctx.fillRect(mx - 2, my - 2, 3, 2);
    }
  }

  // 4. Anel interno suave ao redor do poço
  ctx.fillStyle = plazaPattern ? 'rgba(224, 200, 145, 0.12)' : 'rgba(146, 140, 122, 0.28)';
  ctx.beginPath();
  ctx.arc(px, py, 94, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bakeStaticTerrain(ctx, worldW, worldH, stations) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const grassPattern = getTilePattern(ctx, 'tile-gramado-floresta', 64, 0, GRASS_TINT);
  if (grassPattern) {
    ctx.fillStyle = grassPattern;
    ctx.fillRect(0, 0, worldW, worldH);
  } else {
    ctx.fillStyle = '#15271a';
    ctx.fillRect(0, 0, worldW, worldH);
  }

  // Manchas orgânicas sutis para quebrar repetição do tile
  for (const patch of TERRAIN_PATCHES) {
    ctx.beginPath();
    ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, patch.rot, 0, Math.PI * 2);
    ctx.fillStyle = patch.color;
    ctx.fill();
  }

  // Clareira central com tom verde-musgo acolhedor
  const gladeGrad = ctx.createRadialGradient(1320, 825, 120, 1320, 825, 920);
  gladeGrad.addColorStop(0, 'rgba(116, 168, 78, 0.15)');
  gladeGrad.addColorStop(0.65, 'rgba(84, 134, 62, 0.07)');
  gladeGrad.addColorStop(1, 'rgba(84, 134, 62, 0)');
  ctx.fillStyle = gladeGrad;
  ctx.fillRect(0, 0, worldW, worldH);

  // Área da fazenda com tom verde-oliva mais quente
  const farmGrad = ctx.createRadialGradient(660, 825, 60, 660, 825, 420);
  farmGrad.addColorStop(0, 'rgba(186, 158, 76, 0.16)');
  farmGrad.addColorStop(0.7, 'rgba(156, 134, 68, 0.06)');
  farmGrad.addColorStop(1, 'rgba(156, 134, 68, 0)');
  ctx.fillStyle = farmGrad;
  ctx.fillRect(220, 400, 880, 850);

  ctx.beginPath();
  ctx.ellipse(660, 825, 390, 270, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(224, 179, 84, 0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Margens próximas ao rio com nuance verde-azulada úmida
  const riverBankGrad = ctx.createLinearGradient(1510, 0, 1880, 0);
  riverBankGrad.addColorStop(0, 'rgba(18, 86, 92, 0)');
  riverBankGrad.addColorStop(0.5, 'rgba(20, 96, 100, 0.24)');
  riverBankGrad.addColorStop(1, 'rgba(18, 86, 92, 0)');
  ctx.fillStyle = riverBankGrad;
  ctx.fillRect(1510, 0, 370, worldH);

  // Vinheta musgosa nas bordas externas da floresta
  const vignetteGrad = ctx.createRadialGradient(
    worldW * 0.5,
    worldH * 0.5,
    Math.min(worldW, worldH) * 0.36,
    worldW * 0.5,
    worldH * 0.5,
    Math.hypot(worldW, worldH) * 0.54
  );
  vignetteGrad.addColorStop(0, 'rgba(8, 22, 14, 0)');
  vignetteGrad.addColorStop(0.62, 'rgba(8, 22, 14, 0.14)');
  vignetteGrad.addColorStop(1, 'rgba(8, 22, 14, 0.38)');
  ctx.fillStyle = vignetteGrad;
  ctx.fillRect(0, 0, worldW, worldH);

  // Detalhes sutis em pixel art (trevos, folhas caídas, pedrinhas)
  for (const d of TERRAIN_DETAILS) {
    ctx.fillStyle = d.color;
    ctx.fillRect(d.x, d.y, d.w, d.h);
  }

  const tracePaths = () => {
    ctx.beginPath();
    ctx.moveTo(stations.home.x, stations.home.y + 20);
    ctx.lineTo(730, 820);
    ctx.lineTo(stations.well.x, stations.well.y);
    ctx.lineTo(stations.market.x, stations.market.y);
    ctx.lineTo(worldW, stations.market.y);
    ctx.moveTo(stations.alchemy.x, stations.alchemy.y);
    ctx.lineTo(620, 880);
    ctx.moveTo(stations.well.x, stations.well.y);
    ctx.lineTo(1320, 440);
    ctx.moveTo(stations.well.x, stations.well.y);
    ctx.lineTo(1640, 620);
    ctx.lineTo(1760, 620);
    ctx.lineTo(1880, 560);
    ctx.moveTo(stations.well.x, stations.well.y);
    ctx.lineTo(1235, 1285);
    ctx.moveTo(stations.well.x, stations.well.y);
    ctx.lineTo(880, 360);
    ctx.moveTo(stations.well.x, stations.well.y);
    ctx.lineTo(990, 1280);
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, worldW, worldH);
  ctx.clip();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const dirtPattern = getTilePattern(ctx, 'tile-caminho-terra', 64, 0);
  if (dirtPattern) {
    ctx.strokeStyle = 'rgba(34, 24, 15, 0.48)';
    ctx.lineWidth = 40;
    tracePaths();
    ctx.stroke();

    ctx.strokeStyle = dirtPattern;
    ctx.lineWidth = 32;
    tracePaths();
    ctx.stroke();
  } else {
    ctx.strokeStyle = 'rgba(104, 82, 56, 0.5)';
    ctx.lineWidth = 32;
    tracePaths();
    ctx.stroke();
  }
  ctx.restore();

  // Base estática da Praça Central (terra, pedra, paralelepípedos e musgo)
  drawPlazaStaticBase(ctx, stations.well);

  ctx.restore();
}

function getStaticTerrainCache(worldW, worldH, stations) {
  if (typeof document === 'undefined') return null;

  const hasGrass = Boolean(getLoadedImage('tile-gramado-floresta'));
  const hasDirt = Boolean(getLoadedImage('tile-caminho-terra'));
  const hasPlaza = Boolean(getLoadedImage('tile-praca-pedra'));
  const nextKey = `${worldW}x${worldH}:${hasGrass ? 1 : 0}${hasDirt ? 1 : 0}${hasPlaza ? 1 : 0}`;

  if (terrainCacheCanvas && terrainCacheKey === nextKey) {
    return terrainCacheCanvas;
  }

  const off = terrainCacheCanvas || document.createElement('canvas');
  if (off.width !== worldW) off.width = worldW;
  if (off.height !== worldH) off.height = worldH;
  const offCtx = off.getContext('2d');
  if (!offCtx) return null;

  offCtx.clearRect(0, 0, worldW, worldH);
  bakeStaticTerrain(offCtx, worldW, worldH, stations);

  terrainCacheCanvas = off;
  terrainCacheKey = nextKey;
  return terrainCacheCanvas;
}

export function drawTerrainAndPaths(ctx, worldW, worldH, stations, now = 0) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const cachedTerrain = getStaticTerrainCache(worldW, worldH, stations);
  if (cachedTerrain) {
    ctx.drawImage(cachedTerrain, 0, 0);
  } else {
    bakeStaticTerrain(ctx, worldW, worldH, stations);
  }

  // Patches de flores animados com o mesmo escurecimento suave do gramado
  const flowerTile = getTintedTileCanvas('tile-gramado-flores', 48, now, GRASS_TINT);
  for (const patch of FLOWER_PATCHES) {
    if (flowerTile) {
      ctx.drawImage(flowerTile, patch.x - 24, patch.y - 24);
    } else {
      drawSprite(ctx, 'tile-gramado-flores', patch.x, patch.y, 48, 48, now);
    }
  }
  ctx.restore();

  const gateX = worldW - 44;
  const gateY = stations.market.y;
  ctx.save();
  if (!drawSprite(ctx, 'portao-aldeia-vertical', gateX, gateY, 90, 180, now)) {
    ctx.fillStyle = '#5c3d24';
    ctx.fillRect(gateX - 10, gateY - 90, 20, 180);
    ctx.fillStyle = '#754f30';
    ctx.beginPath();
    ctx.roundRect(gateX - 18, gateY - 96, 36, 18, 4);
    ctx.fill();
  }
  drawStationLabel(ctx, gateX, gateY - 104, 'Fronteira da Aldeia');
  ctx.restore();
}

export function drawRiverAndBridges(ctx, worldH, now) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Clip estrito nos limites do mapa para evitar vazamento do rio nas bordas superior/inferior
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 2640, worldH);
  ctx.clip();

  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  const traceRiver = () => {
    ctx.beginPath();
    ctx.moveTo(1700, -32);
    ctx.bezierCurveTo(1640, 420, 1740, 680, 1690, 940);
    ctx.bezierCurveTo(1650, 1220, 1760, 1440, 1700, worldH + 32);
  };

  const riverPattern = getTilePattern(ctx, 'tile-rio-agua', 64, now);
  if (riverPattern) {
    ctx.strokeStyle = 'rgba(18, 42, 36, 0.58)';
    ctx.lineWidth = 56;
    traceRiver();
    ctx.stroke();

    ctx.strokeStyle = riverPattern;
    ctx.lineWidth = 46;
    traceRiver();
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#265c66';
    ctx.lineWidth = 46;
    traceRiver();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 226, 232, 0.28)';
    ctx.lineWidth = 10;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = -(now / 35);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  const bridges = [
    { x: 1703, y: 820 },
    { x: 1698, y: 620 }
  ];
  for (const bridge of bridges) {
    if (!drawSprite(ctx, 'fazenda-ponte-madeira', bridge.x, bridge.y, 108, 72, now)) {
      ctx.fillStyle = '#6e4c2e';
      ctx.beginPath();
      ctx.roundRect(bridge.x - 38, bridge.y - 26, 76, 52, 6);
      ctx.fill();
      ctx.strokeStyle = '#47301c';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawVillagePlaza(ctx, wellPos, now) {
  const px = wellPos.x;
  const py = wellPos.y;

  const benches = [
    { x: px, y: py - 116, w: 56, h: 12 },
    { x: px, y: py + 116, w: 56, h: 12 },
    { x: px - 120, y: py, w: 12, h: 52 },
    { x: px + 120, y: py, w: 12, h: 52 }
  ];
  for (const b of benches) {
    if (!drawSprite(ctx, 'banco-praca', b.x, b.y, 44, 44, now)) {
      ctx.fillStyle = '#6c492c';
      ctx.beginPath();
      ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 4);
      ctx.fill();
    }
  }

  const corners = [
    [-92, -92],
    [92, -92],
    [-92, 92],
    [92, 92]
  ];
  for (const [dx, dy] of corners) {
    const lx = px + dx;
    const ly = py + dy;
    const pulse = 0.24 + Math.sin(now / 320 + dx) * 0.08;
    ctx.fillStyle = `rgba(245, 200, 105, ${pulse})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 26, 0, Math.PI * 2);
    ctx.fill();

    if (!drawSprite(ctx, 'fazenda-lanterna-praca', lx, ly - 8, 48, 48, now)) {
      ctx.fillStyle = '#4f3722';
      ctx.fillRect(lx - 3, ly - 10, 6, 18);
      ctx.fillStyle = '#ffe082';
      ctx.beginPath();
      ctx.arc(lx, ly - 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawStationLabel(ctx, px, py + 162, 'Praça Central da Aldeia');
}

export function drawMushroomSprite(ctx, x, y, scale, m, now = 0, progress = 1) {
  const spriteId = progress < 0.35 ? 'broto-fungo' : MUSHROOM_SPRITES[m.id];
  const size = Math.round(44 * Math.max(0.55, scale));
  if (spriteId && drawSprite(ctx, spriteId, x, y - size * 0.32, size, size, now)) {
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#efe6d2';
  ctx.beginPath();
  ctx.roundRect(-6, -18, 12, 20, 4);
  ctx.fill();

  ctx.fillStyle = m.capColor;
  ctx.beginPath();
  ctx.ellipse(0, -18, 18, 12, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = m.spotColor;
  ctx.beginPath();
  ctx.arc(-6, -23, 2.3, 0, Math.PI * 2);
  ctx.arc(5, -24, 2.6, 0, Math.PI * 2);
  ctx.arc(0, -19, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawNpcFarms(ctx, npcFarms, now) {
  for (const farm of npcFarms) {
    const w = 68;
    const h = 48;
    const gap = 10;

    for (let r = 0; r < farm.rows; r++) {
      for (let c = 0; c < farm.cols; c++) {
        const x = farm.x + c * (w + gap);
        const y = farm.y + r * (h + gap);
        if (!drawSprite(ctx, 'fazenda-canteiro-terra', x + w / 2, y + h / 2, w, h, now)) {
          ctx.fillStyle = '#2d2217';
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(155, 145, 115, 0.28)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        const spId = farm.species[(r * farm.cols + c) % farm.species.length];
        const m = MUSHROOMS[spId];
        if (m) {
          const sway = 0.78 + Math.sin(now / 900 + c + r) * 0.06;
          drawMushroomSprite(ctx, x + w / 2, y + h / 2 + 8, sway, m, now, 1);
        }
      }
    }

    const labelX = farm.x + (farm.cols * (w + gap)) / 2 - 5;
    drawStationLabel(ctx, labelX, farm.y - 14, farm.name);
  }
}

export function drawMushroomHouse(ctx, x, y, capColor, label, now) {
  const houseSprite = HOUSE_SPRITES[label] || 'fazenda-casa-cogumelo';
  if (drawSprite(ctx, houseSprite, x, y - 6, 116, 116, now)) {
    drawStationLabel(ctx, x, y + 54, label);
    return;
  }

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 34, 52, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dcd0b6';
  ctx.beginPath();
  ctx.roundRect(x - 30, y - 6, 60, 42, 10);
  ctx.fill();

  ctx.fillStyle = '#6c482c';
  ctx.beginPath();
  ctx.roundRect(x - 10, y + 10, 20, 26, [10, 10, 2, 2]);
  ctx.fill();

  ctx.fillStyle = '#f5cc6c';
  ctx.beginPath();
  ctx.arc(x + 18, y + 14, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 52, 30, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  drawStationLabel(ctx, x, y + 54, label);
}

export function drawAlchemyBench(ctx, pos, isWorkingHere, now) {
  const { x, y } = pos;
  if (drawSprite(ctx, 'fazenda-bancada-alquimia', x, y - 14, 108, 108, now)) {
    drawStationLabel(ctx, x, y + 38, 'Alquimia & Chás');
    return;
  }

  ctx.fillStyle = '#5c3f28';
  ctx.beginPath();
  ctx.roundRect(x - 44, y - 8, 88, 24, 6);
  ctx.fill();

  ctx.fillStyle = '#252b2a';
  ctx.beginPath();
  ctx.arc(x - 10, y - 10, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isWorkingHere ? '#66e0c2' : '#439c88';
  ctx.beginPath();
  ctx.ellipse(x - 10, y - 19, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  drawStationLabel(ctx, x, y + 34, 'Alquimia & Chás');
}

export function drawMarketStall(ctx, pos, now = 0) {
  const { x, y } = pos;
  if (drawSprite(ctx, 'fazenda-barraca-mercado', x, y - 14, 114, 114, now)) {
    drawStationLabel(ctx, x, y + 40, 'Mercado & Pedidos');
    return;
  }

  ctx.fillStyle = '#6b4a2e';
  ctx.fillRect(x - 38, y - 34, 6, 46);
  ctx.fillRect(x + 32, y - 34, 6, 46);

  ctx.fillStyle = '#7c5636';
  ctx.beginPath();
  ctx.roundRect(x - 42, y - 4, 84, 18, 5);
  ctx.fill();

  ctx.fillStyle = '#c98e3a';
  ctx.beginPath();
  ctx.roundRect(x - 46, y - 44, 92, 17, 6);
  ctx.fill();

  drawStationLabel(ctx, x, y + 32, 'Mercado & Pedidos');
}

export function drawDungeonWell(ctx, pos, active, now) {
  const { x, y } = pos;
  if (active) {
    const pulse = 0.25 + Math.sin(now / 260) * 0.1;
    ctx.fillStyle = `rgba(92, 170, 185, ${pulse})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 56, 28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (drawSprite(ctx, 'fazenda-poco-masmorra', x, y - 16, 114, 114, now)) {
    drawStationLabel(ctx, x, y + 42, active ? 'Poço (Em combate!)' : 'Poço da Masmorra');
    return;
  }

  ctx.fillStyle = '#535e5c';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 36, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 36, y - 14, 72, 22);

  drawStationLabel(ctx, x, y + 38, active ? 'Poço (Em combate!)' : 'Poço da Masmorra');
}

export function drawPlayerPlots(ctx, plotRects, plots, hoveredPlot, now) {
  drawStationLabel(ctx, 735, 678, 'Sua Fazenda de Fungos');

  for (const rect of plotRects) {
    const plot = plots[rect.index];
    const isHover = hoveredPlot === rect.index;
    const ready = isPlotReady(plot, now);
    const progress = getPlotProgress(plot, now);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 11);

    if (!plot.unlocked) {
      if (!drawSprite(ctx, 'canteiro-bloqueado', rect.cx, rect.cy, rect.w, rect.h, now)) {
        ctx.fillStyle = 'rgba(20, 30, 22, 0.58)';
        ctx.fill();
      }
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = isHover ? '#e0b354' : 'rgba(173, 206, 175, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#e2ece3';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Bloqueado', rect.cx, rect.y + rect.h - 8);
      ctx.restore();
      continue;
    }

    if (!drawSprite(ctx, 'fazenda-canteiro-terra', rect.cx, rect.cy, rect.w, rect.h, now)) {
      ctx.fillStyle = isHover ? '#3f2e1f' : '#332519';
      ctx.fill();
    }
    ctx.strokeStyle = ready
      ? '#7be097'
      : isHover
        ? '#e0b354'
        : 'rgba(178, 155, 115, 0.38)';
    ctx.lineWidth = ready || isHover ? 2.4 : 1.3;
    ctx.stroke();

    if (plot.mushroomId) {
      const m = MUSHROOMS[plot.mushroomId];
      if (m) {
        const scale = 0.55 + progress * 0.5;
        drawMushroomSprite(ctx, rect.cx, rect.cy + 12, scale, m, now, progress);

        if (!ready) {
          const barW = rect.w - 22;
          const barX = rect.x + 11;
          const barY = rect.y + rect.h - 11;
          ctx.fillStyle = 'rgba(10, 16, 12, 0.8)';
          ctx.beginPath();
          ctx.roundRect(barX, barY, barW, 5, 3);
          ctx.fill();
          ctx.fillStyle = '#6ec486';
          ctx.beginPath();
          ctx.roundRect(barX, barY, barW * progress, 5, 3);
          ctx.fill();
        } else {
          ctx.fillStyle = '#dfffe7';
          ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✨ Pronto!', rect.cx, rect.y + 13);
        }
      }
    } else {
      ctx.fillStyle = 'rgba(235, 224, 198, 0.72)';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(plot.pendingAction === 'plant' ? '⏳ Indo plantar' : '+ Plantar', rect.cx, rect.cy + 4);
    }
    ctx.restore();
  }
}

export function drawGnomeCharacter(ctx, x, y, facing, walkPhase, hatColor, tunicColor, label, smoking, now, isPlayer = false) {
  const spriteId = isPlayer ? 'gnomo-heroi-ds' : NPC_SPRITES[label] || 'fazenda-npc-bramble';
  const isDs = spriteId.endsWith('-ds');
  const size = isDs ? 72 : 56;
  const drew = drawSprite(ctx, spriteId, x, y - (isDs ? 14 : 8), size, size, now, { flipX: facing < 0 });

  ctx.save();
  ctx.translate(x, y);

  if (!drew) {
    const bob = Math.abs(Math.sin(walkPhase)) * 3.2;
    ctx.translate(0, -bob);
    ctx.fillStyle = tunicColor;
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 16, 6);
    ctx.fill();
    ctx.fillStyle = hatColor;
    ctx.beginPath();
    ctx.moveTo(-11, -14);
    ctx.lineTo(11, -14);
    ctx.lineTo(facing * 2, -33);
    ctx.closePath();
    ctx.fill();
  }

  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  const textW = ctx.measureText(label).width + 14;
  ctx.fillStyle = isPlayer ? 'rgba(13, 21, 16, 0.88)' : 'rgba(13, 21, 16, 0.68)';
  ctx.beginPath();
  ctx.roundRect(-textW / 2, -55, textW, 18, 9);
  ctx.fill();
  ctx.strokeStyle = isPlayer ? 'rgba(224, 179, 84, 0.55)' : 'rgba(173, 206, 175, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = isPlayer ? '#fff4d6' : '#d6e3d8';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, -42);

  ctx.restore();
}

export function drawSingleTree(ctx, t, index, now = 0) {
  if (t.kind === 'bush') {
    const bushSize = Math.round(t.r * 2.1);
    if (drawSprite(ctx, 'arbusto-esporos', t.x, t.y - 6, bushSize, bushSize, now)) {
      return;
    }
    ctx.fillStyle = '#1b3b24';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const spriteId = TREE_SPRITES[(t.variant ?? index) % TREE_SPRITES.length];
  const size = Math.round(t.r * 2.25);
  if (drawSprite(ctx, spriteId, t.x, t.y - 12, size, size, now)) {
    return;
  }
}

export function drawTrees(ctx, trees, now = 0, viewBounds = null) {
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    if (
      viewBounds &&
      (t.x < viewBounds.minX ||
        t.x > viewBounds.maxX ||
        t.y < viewBounds.minY ||
        t.y > viewBounds.maxY)
    ) {
      continue;
    }
    drawSingleTree(ctx, t, i, now);
    if (t.kind === 'bush') continue;
    const spriteId = TREE_SPRITES[(t.variant ?? i) % TREE_SPRITES.length];
    const size = Math.round(t.r * 2.25);
    if (drawSprite(ctx, spriteId, t.x, t.y - 12, size, size, now)) continue;

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + 34, t.r * 0.75, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b291b';
    ctx.fillRect(t.x - 10, t.y - 6, 20, 42);

    ctx.fillStyle = '#14291b';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 16, t.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawParticlesAndTexts(ctx, particles, floatingTexts) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  for (const t of floatingTexts) {
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.fillStyle = '#0c130e';
    ctx.fillText(t.text, t.x + 1, t.y + 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

export function drawFireflies(ctx, fireflies) {
  for (const f of fireflies) {
    const alpha = 0.22 + (Math.sin(f.phase) + 1) * 0.28;
    ctx.fillStyle = `rgba(${f.hue}, ${alpha})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}
