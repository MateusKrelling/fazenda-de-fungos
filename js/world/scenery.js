import { MUSHROOMS } from '../data.js';
import { getPlotProgress, isPlotReady } from '../state.js';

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

export function drawTerrainAndPaths(ctx, worldW, worldH, stations) {
  ctx.fillStyle = '#15271a';
  ctx.fillRect(0, 0, worldW, worldH);

  ctx.beginPath();
  ctx.ellipse(1320, 825, 1140, 640, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1d3422';
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(660, 825, 390, 270, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#233d28';
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 179, 84, 0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(104, 82, 56, 0.5)';
  ctx.lineWidth = 32;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(stations.home.x, stations.home.y + 20);
  ctx.lineTo(730, 820);
  ctx.lineTo(stations.well.x, stations.well.y);
  ctx.lineTo(stations.market.x, stations.market.y);
  ctx.moveTo(stations.alchemy.x, stations.alchemy.y);
  ctx.lineTo(620, 880);
  ctx.moveTo(stations.well.x, stations.well.y);
  ctx.lineTo(1320, 440);
  ctx.moveTo(stations.well.x, stations.well.y);
  ctx.lineTo(1880, 560);
  ctx.moveTo(stations.well.x, stations.well.y);
  ctx.lineTo(1540, 1240);
  ctx.moveTo(stations.well.x, stations.well.y);
  ctx.lineTo(880, 360);
  ctx.moveTo(stations.well.x, stations.well.y);
  ctx.lineTo(990, 1280);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = '#5c3d24';
  ctx.fillRect(stations.market.x + 88, stations.market.y - 90, 14, 180);
  ctx.fillRect(stations.market.x + 150, stations.market.y - 90, 14, 180);
  ctx.fillStyle = '#754f30';
  ctx.beginPath();
  ctx.roundRect(stations.market.x + 76, stations.market.y - 105, 100, 22, 6);
  ctx.fill();
  drawStationLabel(ctx, stations.market.x + 126, stations.market.y - 116, 'Fronteira da Aldeia');
  ctx.restore();
}

export function drawRiverAndBridges(ctx, worldH, now) {
  ctx.save();
  ctx.strokeStyle = '#265c66';
  ctx.lineWidth = 46;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1700, 0);
  ctx.bezierCurveTo(1640, 420, 1740, 680, 1690, 940);
  ctx.bezierCurveTo(1650, 1220, 1760, 1440, 1700, worldH);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 226, 232, 0.28)';
  ctx.lineWidth = 10;
  ctx.setLineDash([18, 22]);
  ctx.lineDashOffset = -(now / 35);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const by of [820, 520]) {
    ctx.fillStyle = '#6e4c2e';
    ctx.beginPath();
    ctx.roundRect(1658, by - 26, 76, 52, 6);
    ctx.fill();
    ctx.strokeStyle = '#47301c';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawVillagePlaza(ctx, wellPos, now) {
  const px = wellPos.x;
  const py = wellPos.y;

  ctx.fillStyle = 'rgba(116, 114, 102, 0.34)';
  ctx.beginPath();
  ctx.arc(px, py, 148, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 179, 84, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = 'rgba(146, 140, 122, 0.28)';
  ctx.beginPath();
  ctx.arc(px, py, 94, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#6c492c';
  ctx.beginPath();
  ctx.roundRect(px - 28, py - 122, 56, 12, 4);
  ctx.roundRect(px - 28, py + 110, 56, 12, 4);
  ctx.roundRect(px - 126, py - 26, 12, 52, 4);
  ctx.roundRect(px + 114, py - 26, 12, 52, 4);
  ctx.fill();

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

    ctx.fillStyle = '#4f3722';
    ctx.fillRect(lx - 3, ly - 10, 6, 18);
    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.arc(lx, ly - 12, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStationLabel(ctx, px, py + 162, 'Praça Central da Aldeia');
}

export function drawMushroomSprite(ctx, x, y, scale, m) {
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
        ctx.fillStyle = '#2d2217';
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(155, 145, 115, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        const spId = farm.species[(r * farm.cols + c) % farm.species.length];
        const m = MUSHROOMS[spId];
        if (m) {
          const sway = 0.72 + Math.sin(now / 900 + c + r) * 0.08;
          drawMushroomSprite(ctx, x + w / 2, y + h / 2 + 8, sway, m);
        }
      }
    }

    const labelX = farm.x + (farm.cols * (w + gap)) / 2 - 5;
    drawStationLabel(ctx, labelX, farm.y - 14, farm.name);
  }
}

export function drawMushroomHouse(ctx, x, y, capColor, label, now) {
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

  ctx.fillStyle = '#5e5045';
  ctx.fillRect(x + 20, y - 40, 10, 20);
  const puffY = (now / 35 + x) % 28;
  ctx.fillStyle = `rgba(220, 232, 224, ${0.38 - puffY / 80})`;
  ctx.beginPath();
  ctx.arc(x + 25 + Math.sin(now / 400 + x) * 4, y - 46 - puffY, 5 + puffY * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 52, 30, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f5ebd6';
  for (const [dx, dy, r] of [[-24, -18, 5], [0, -26, 6], [22, -16, 4.5], [-8, -13, 3.5]]) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStationLabel(ctx, x, y + 54, label);
}

export function drawAlchemyBench(ctx, pos, isWorkingHere, now) {
  const { x, y } = pos;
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

  if (isWorkingHere || Math.sin(now / 600) > 0) {
    const bY = (now / 28) % 24;
    ctx.fillStyle = 'rgba(130, 240, 210, 0.55)';
    ctx.beginPath();
    ctx.arc(x - 10 + Math.sin(now / 250) * 5, y - 25 - bY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#e0b354';
  ctx.fillRect(x + 15, y - 18, 8, 12);
  ctx.fillStyle = '#d96c5b';
  ctx.fillRect(x + 26, y - 15, 7, 9);

  drawStationLabel(ctx, x, y + 34, 'Alquimia & Chás');
}

export function drawMarketStall(ctx, pos) {
  const { x, y } = pos;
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
  ctx.fillStyle = '#f2e4c4';
  for (let i = -34; i <= 28; i += 20) {
    ctx.fillRect(x + i, y - 44, 10, 17);
  }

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

  ctx.fillStyle = '#535e5c';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 36, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 36, y - 14, 72, 22);

  ctx.fillStyle = '#0c1214';
  ctx.beginPath();
  ctx.ellipse(x, y - 14, 30, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7b8a87';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(x - 30, y - 52, 5, 38);
  ctx.fillRect(x + 25, y - 52, 5, 38);
  ctx.fillStyle = '#473020';
  ctx.beginPath();
  ctx.moveTo(x - 40, y - 48);
  ctx.lineTo(x, y - 66);
  ctx.lineTo(x + 40, y - 48);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#c8b082';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 50);
  ctx.lineTo(x, y - 10);
  ctx.stroke();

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
      ctx.fillStyle = 'rgba(20, 30, 22, 0.58)';
      ctx.fill();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = isHover ? '#e0b354' : 'rgba(173, 206, 175, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#a6b7a8';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒 Bloqueado', rect.cx, rect.cy + 4);
      ctx.restore();
      continue;
    }

    ctx.fillStyle = isHover ? '#3f2e1f' : '#332519';
    ctx.fill();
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
        if (ready) {
          const pulse = 0.22 + Math.sin(now / 280 + rect.index) * 0.1;
          ctx.fillStyle = m.glowColor;
          ctx.globalAlpha = 0.8 + pulse;
          ctx.beginPath();
          ctx.arc(rect.cx, rect.cy - 4, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        const scale = 0.38 + progress * 0.65;
        drawMushroomSprite(ctx, rect.cx, rect.cy + 10, scale, m);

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
      ctx.fillStyle = 'rgba(215, 200, 172, 0.55)';
      ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(plot.pendingAction === 'plant' ? '⏳ Indo plantar' : '+ Plantar', rect.cx, rect.cy + 4);
    }
    ctx.restore();
  }
}

export function drawGnomeCharacter(ctx, x, y, facing, walkPhase, hatColor, tunicColor, label, smoking, now, isPlayer = false) {
  const bob = Math.abs(Math.sin(walkPhase)) * 3.2;

  ctx.save();
  ctx.translate(x, y - bob);

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 16 + bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#472f1d';
  ctx.beginPath();
  ctx.arc(-5, 13, 4, 0, Math.PI * 2);
  ctx.arc(5, 13, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = tunicColor;
  ctx.beginPath();
  ctx.roundRect(-10, -4, 20, 16, 6);
  ctx.fill();

  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(0, -10, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f5f5f0';
  ctx.beginPath();
  ctx.moveTo(-7, -7);
  ctx.lineTo(7, -7);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = hatColor;
  ctx.beginPath();
  ctx.moveTo(-11, -14);
  ctx.lineTo(11, -14);
  ctx.lineTo(facing * 2, -33);
  ctx.closePath();
  ctx.fill();

  if (smoking) {
    const smokeY = (now / 40) % 16;
    ctx.fillStyle = `rgba(220, 235, 225, ${0.5 - smokeY / 35})`;
    ctx.beginPath();
    ctx.arc(facing * 11, -9 - smokeY, 2.5 + smokeY * 0.1, 0, Math.PI * 2);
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

export function drawTrees(ctx, trees) {
  for (const t of trees) {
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

    ctx.fillStyle = '#1b3824';
    ctx.beginPath();
    ctx.arc(t.x - 10, t.y - 24, t.r * 0.68, 0, Math.PI * 2);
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
