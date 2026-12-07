export const NPC_HOUSES = [
  { x: 1120, y: 310, cap: '#c98e3a', name: 'Casa do Vovô Bramble' },
  { x: 1820, y: 370, cap: '#4f9c8c', name: 'Cabana da Tia Lumi' },
  { x: 1165, y: 1268, cap: '#689954', name: 'Toca do Mestre Pipoca' },
  { x: 650, y: 290, cap: '#b86843', name: 'Estufa dos Anciões' },
  { x: 960, y: 1320, cap: '#5a7896', name: 'Abrigo do Orvalho' }
];

export const NPC_FARMS = [
  {
    name: 'Horta do Vovô Bramble',
    x: 1260,
    y: 350,
    cols: 3,
    rows: 2,
    species: ['musgo', 'brilho', 'rubro']
  },
  {
    name: 'Jardim Lunar da Tia Lumi',
    x: 1860,
    y: 490,
    cols: 3,
    rows: 2,
    species: ['lunar', 'musgo', 'dourado']
  },
  {
    name: 'Canteiro do Mestre Pipoca',
    x: 1255,
    y: 1220,
    cols: 4,
    rows: 2,
    species: ['dourado', 'rubro', 'brilho']
  },
  {
    name: 'Plantação dos Anciões',
    x: 780,
    y: 260,
    cols: 3,
    rows: 2,
    species: ['sombra', 'lunar', 'musgo']
  }
];

export function createInitialNpcs() {
  return [
    { name: 'Vovô Bramble', hat: '#c98e3a', tunic: '#4d6b3c', x: 1320, y: 420, tx: 1360, ty: 440, facing: 1, phase: 0, wait: 1.2, zone: { x: 1320, y: 420, r: 160 } },
    { name: 'Tia Lumi', hat: '#4f9c8c', tunic: '#3b666b', x: 1920, y: 540, tx: 1900, ty: 580, facing: -1, phase: 1, wait: 2.0, zone: { x: 1920, y: 540, r: 150 } },
    { name: 'Mestre Pipoca', hat: '#689954', tunic: '#6b5336', x: 1360, y: 1355, tx: 1300, ty: 1345, facing: 1, phase: 2, wait: 1.5, zone: { x: 1360, y: 1330, r: 120 } },
    { name: 'Guardião da Praça', hat: '#5a7896', tunic: '#3d5442', x: 1240, y: 860, tx: 1390, ty: 790, facing: 1, phase: 0.5, wait: 2.2, zone: { x: 1320, y: 820, r: 150 } }
  ];
}

export function updateNpcs(npcs, dt) {
  for (const npc of npcs) {
    const dx = npc.tx - npc.x;
    const dy = npc.ty - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 6) {
      const spd = 48;
      npc.x += (dx / dist) * spd * dt;
      npc.y += (dy / dist) * spd * dt;
      npc.facing = dx >= 0 ? 1 : -1;
      npc.phase += dt * 8;
    } else {
      npc.wait -= dt;
      if (npc.wait <= 0) {
        npc.wait = 1.8 + Math.random() * 3.2;
        const ang = Math.random() * Math.PI * 2;
        const rad = 30 + Math.random() * npc.zone.r;
        npc.tx = npc.zone.x + Math.cos(ang) * rad;
        npc.ty = npc.zone.y + Math.sin(ang) * rad;
      }
    }
  }
}
