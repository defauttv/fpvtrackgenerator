import type { Obstacle, Track } from '../types';

/* ------------------------------------------------------------------ */
/* Палитра в стиле FPV OSD                                              */
/* ------------------------------------------------------------------ */

export const COLORS = {
  bg: '#05080c',
  gridMinor: 'rgba(34,211,238,0.07)',
  gridMajor: 'rgba(34,211,238,0.16)',
  gridText: 'rgba(103,232,249,0.55)',
  path: '#22d3ee',
  pathGlow: 'rgba(34,211,238,0.35)',
  arrow: '#67e8f9',
  start: '#4ade80',
  finish: '#f87171',
  gate: '#fbbf24',
  gateLabel: '#fde68a',
  diveGate: '#a78bfa',
  flagBlue: '#60a5fa',
  flagYellow: '#facc15',
  pylon: '#fb923c',
  gap: '#34d399',
  text: '#e2f4ff',
  dim: '#6b8ba4',
};

interface View {
  scale: number; // px на метр
  ox: number; // offset x, px
  oy: number; // offset y, px
}

const mx = (v: View, x: number) => v.ox + x * v.scale;
const my = (v: View, y: number) => v.oy + y * v.scale;

/* ------------------------------------------------------------------ */
/* Сетка масштаба                                                       */
/* ------------------------------------------------------------------ */

function niceStep(minMeters: number): number {
  const steps = [1, 2, 5, 10, 20, 50, 100];
  for (const s of steps) if (s >= minMeters) return s;
  return 100;
}

function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, v: View) {
  const stepM = niceStep(60 / v.scale); // ~60px между линиями
  const stepPx = stepM * v.scale;

  const x0 = Math.floor(-v.ox / stepPx);
  const x1 = Math.ceil((w - v.ox) / stepPx);
  const y0 = Math.floor(-v.oy / stepPx);
  const y1 = Math.ceil((h - v.oy) / stepPx);

  ctx.lineWidth = 1;
  for (let i = x0; i <= x1; i++) {
    const isMajor = i % 5 === 0;
    ctx.strokeStyle = isMajor ? COLORS.gridMajor : COLORS.gridMinor;
    const x = Math.round(v.ox + i * stepPx) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let j = y0; j <= y1; j++) {
    const isMajor = j % 5 === 0;
    ctx.strokeStyle = isMajor ? COLORS.gridMajor : COLORS.gridMinor;
    const y = Math.round(v.oy + j * stepPx) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Подписи метров вдоль осей крупных линий
  ctx.fillStyle = COLORS.gridText;
  ctx.font = '10px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (let i = x0; i <= x1; i++) {
    if (i % 5 !== 0) continue;
    const x = v.ox + i * stepPx;
    if (x > 4 && x < w - 30) ctx.fillText(`${Math.round(i * stepM)}m`, x + 3, 4);
  }
}

/* ------------------------------------------------------------------ */
/* Стрелка направления                                                  */
/* ------------------------------------------------------------------ */

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, -size * 0.6);
  ctx.lineTo(-size * 0.7, size * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Препятствия                                                          */
/* ------------------------------------------------------------------ */

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  o: Obstacle,
  v: View,
  gateIndex: number,
) {
  const x = mx(v, o.x);
  const y = my(v, o.y);
  const halfW = ((o.width ?? 2) / 2) * v.scale;
  const postR = Math.max(3, Math.min(6, v.scale * 0.18));

  switch (o.kind) {
    case 'gate': {
      ctx.strokeStyle = COLORS.gate;
      ctx.lineWidth = 2;
      // дуга ворот
      ctx.beginPath();
      ctx.arc(x, y, Math.max(halfW, 6), Math.PI, 0);
      ctx.stroke();
      // стойки
      ctx.fillStyle = COLORS.gate;
      for (const sx of [-halfW, halfW]) {
        ctx.beginPath();
        ctx.arc(x + sx, y, postR, 0, Math.PI * 2);
        ctx.fill();
      }
      // номер
      ctx.fillStyle = COLORS.gateLabel;
      ctx.font = `bold ${Math.max(11, Math.min(15, v.scale * 0.5))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(o.label ?? `G${gateIndex}`, x, y - Math.max(halfW, 6) - 3);
      break;
    }
    case 'diveGate': {
      ctx.strokeStyle = COLORS.diveGate;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(halfW, 7), Math.PI, Math.PI * 2.02);
      ctx.stroke();
      // «арка» дайв-гейта — вторая дуга
      ctx.beginPath();
      ctx.arc(x, y, Math.max(halfW, 7) * 0.6, Math.PI, Math.PI * 2.02);
      ctx.stroke();
      ctx.fillStyle = COLORS.diveGate;
      for (const sx of [-halfW, halfW]) {
        ctx.beginPath();
        ctx.arc(x + sx, y, postR + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = `bold ${Math.max(11, Math.min(15, v.scale * 0.5))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`▼ ${o.label ?? 'DIVE'}`, x, y - Math.max(halfW, 7) - 3);
      break;
    }
    case 'slalomFlag': {
      const blue = (parseInt((o.label ?? 'F1').slice(1), 10) || 1) % 2 === 1;
      const c = blue ? COLORS.flagBlue : COLORS.flagYellow;
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.lineTo(x, y - 8);
      ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 9, y - 4.5);
      ctx.lineTo(x, y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y + 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pylon': {
      ctx.fillStyle = COLORS.pylon;
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x + 7, y + 6);
      ctx.lineTo(x - 7, y + 6);
      ctx.closePath();
      ctx.fill();
      if (o.label === 'HAIRPIN') {
        ctx.font = 'bold 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('⟲ HAIRPIN', x, y + 9);
      }
      break;
    }
    case 'gap': {
      ctx.strokeStyle = COLORS.gap;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 6);
      ctx.lineTo(x + 12, y - 6);
      ctx.moveTo(x - 12, y + 6);
      ctx.lineTo(x + 12, y + 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.gap;
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`⇓ ${o.label ?? 'GAP'}`, x, y - 9);
      break;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Отрисовка трассы целиком                                             */
/* ------------------------------------------------------------------ */

export function renderTrack(
  ctx: CanvasRenderingContext2D,
  track: Track,
  view: View,
  w: number,
  h: number,
) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, w, h);

  drawGrid(ctx, w, h, view);

  const pts = track.path;

  // линия трассы со свечением
  ctx.save();
  ctx.shadowColor = COLORS.pathGlow;
  ctx.shadowBlur = 10;
  ctx.strokeStyle = COLORS.path;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const x = mx(view, pts[i].x);
    const y = my(view, pts[i].y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // стрелки направления по всей петле
  const arrowEvery = Math.max(8, Math.floor(pts.length / 14));
  for (let i = arrowEvery; i < pts.length - 2; i += arrowEvery) {
    const a = pts[i];
    const b = pts[Math.min(i + 2, pts.length - 1)];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    drawArrowHead(ctx, mx(view, a.x), my(view, a.y), ang, 6, COLORS.arrow);
  }

  // гейты и препятствия
  let gateIdx = 0;
  for (const o of track.obstacles) {
    if (o.kind === 'gate') gateIdx++;
    drawObstacle(ctx, o, view, gateIdx);
  }

  // старт
  const sx = mx(view, track.start.x);
  const sy = my(view, track.start.y);
  ctx.fillStyle = COLORS.start;
  ctx.beginPath();
  ctx.arc(sx, sy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.start;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 11px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('START', sx, sy - 15);

  // финиш
  const fx = mx(view, track.finish.x);
  const fy = my(view, track.finish.y);
  ctx.fillStyle = COLORS.finish;
  ctx.fillRect(fx - 6, fy - 6, 6, 6);
  ctx.fillRect(fx, fy, 6, 6);
  ctx.fillStyle = '#fff';
  ctx.fillRect(fx, fy - 6, 6, 6);
  ctx.fillRect(fx - 6, fy, 6, 6);
  ctx.fillStyle = COLORS.finish;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('FINISH', fx, fy + 10);

  // масштабная линейка внизу слева
  const barM = niceStep(80 / view.scale);
  const barPx = barM * view.scale;
  const bx = 14;
  const by = h - 18;
  ctx.strokeStyle = COLORS.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + barPx, by);
  ctx.moveTo(bx, by - 4);
  ctx.lineTo(bx, by + 4);
  ctx.moveTo(bx + barPx, by - 4);
  ctx.lineTo(bx + barPx, by + 4);
  ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`${barM} m`, bx + barPx + 6, by + 4);

  // рамка OSD
  ctx.strokeStyle = 'rgba(34,211,238,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  ctx.strokeStyle = COLORS.path;
  ctx.lineWidth = 2;
  const L = 18;
  for (const [cx, cy, dx, dy] of [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [0, h, 1, -1],
    [w, h, -1, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 2, cy + dy * 2);
    ctx.lineTo(cx + dx * (2 + L), cy + dy * 2);
    ctx.moveTo(cx + dx * 2, cy + dy * 2);
    ctx.lineTo(cx + dx * 2, cy + dy * (2 + L));
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ */
/* Вспомогательные экспорты                                             */
/* ------------------------------------------------------------------ */

export function fitView(track: Track, w: number, h: number): View {
  const pad = 40;
  const scale = Math.min(
    (w - pad * 2) / track.stats.areaW,
    (h - pad * 2) / track.stats.areaH,
  );
  const ox = (w - track.stats.areaW * scale) / 2;
  const oy = (h - track.stats.areaH * scale) / 2;
  return { scale, ox, oy };
}

/** Рендер трассы в offscreen canvas фиксированного размера (для PNG) */
export function renderToCanvas(track: Track, width = 1600, height = 1200): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const view = fitView(track, width, height);
  renderTrack(ctx, track, view, width, height);

  // Заголовок поверх
  ctx.fillStyle = 'rgba(5,8,12,0.75)';
  ctx.fillRect(0, 0, width, 56);
  ctx.fillStyle = COLORS.path;
  ctx.font = 'bold 22px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`FPV TRACK :: ${track.name}`, 16, 28);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${track.stats.lengthM} m  |  gates ${track.stats.gates}  |  complexity ${track.stats.complexity}/100`,
    width - 16,
    28,
  );
  return canvas;
}
