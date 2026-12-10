import type {
  Difficulty,
  DroneClass,
  Focus,
  Obstacle,
  Track,
  TrackFilters,
  TrackStats,
} from '../types';

/* ------------------------------------------------------------------ */
/* Детерминированный ГПСЧ (mulberry32)                                 */
/* ------------------------------------------------------------------ */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RNG = () => number;

const rand = (rng: RNG, min: number, max: number) => min + rng() * (max - min);
const pick = <T,>(rng: RNG, arr: T[]): T => arr[Math.floor(rng() * arr.length)];

/* ------------------------------------------------------------------ */
/* Параметры по классу дрона и сложности                                */
/* ------------------------------------------------------------------ */

interface ClassParams {
  areaW: number;
  areaH: number;
  gateBase: number; // базовая ширина гейта, м
  spacing: [number, number]; // шаг контрольных точек, м
  radiusScale: number;
  namePrefix: string;
}

function classParams(droneClass: DroneClass): ClassParams {
  switch (droneClass) {
    case 'tinywhoop':
      return { areaW: 24, areaH: 18, gateBase: 0.7, spacing: [2.2, 3.6], radiusScale: 0.55, namePrefix: 'WHOOP' };
    case 'threeinch':
      return { areaW: 45, areaH: 34, gateBase: 1.3, spacing: [4, 6.5], radiusScale: 0.8, namePrefix: 'PARK' };
    case 'fiveinch':
      return { areaW: 90, areaH: 62, gateBase: 2.4, spacing: [8, 14], radiusScale: 1.25, namePrefix: 'RACE' };
    case 'freestyle':
      return { areaW: 60, areaH: 46, gateBase: 2.0, spacing: [6, 10], radiusScale: 1.1, namePrefix: 'FLOW' };
  }
}

interface DiffParams {
  waypoints: [number, number];
  chicaneChance: number;
  hairpinChance: number;
  gapMul: number; // множитель ширины пролётов
  turniness: number; // амплитуда случайных отклонений
  elementsBonus: number;
}

function diffParams(difficulty: Difficulty): DiffParams {
  switch (difficulty) {
    case 'beginner':
      return { waypoints: [5, 6], chicaneChance: 0.0, hairpinChance: 0.0, gapMul: 1.6, turniness: 0.25, elementsBonus: 0 };
    case 'intermediate':
      return { waypoints: [6, 8], chicaneChance: 0.75, hairpinChance: 0.25, gapMul: 1.0, turniness: 0.55, elementsBonus: 2 };
    case 'pro':
      return { waypoints: [8, 11], chicaneChance: 1.0, hairpinChance: 0.6, gapMul: 0.62, turniness: 0.9, elementsBonus: 4 };
  }
}

/* ------------------------------------------------------------------ */
/* Геометрия                                                            */
/* ------------------------------------------------------------------ */

interface Pt {
  x: number;
  y: number;
}

function catmullRom(points: Pt[], samplesPerSeg = 14): Pt[] {
  if (points.length < 3) return points.slice();
  const res: Pt[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < samplesPerSeg; j++) {
      const t = j / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      res.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  res.push(res[0]);
  return res;
}

function polylineLength(pts: Pt[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) {
    l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return l;
}

/** Точка на замкнутой полилинии по нормализованному параметру t∈[0,1) */
function pointAt(pts: Pt[], t: number): { p: Pt; dir: number } {
  const total = polylineLength(pts);
  let target = (((t % 1) + 1) % 1) * total;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (target <= seg) {
      const k = seg === 0 ? 0 : target / seg;
      const p = {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k,
      };
      const dir = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
      return { p, dir };
    }
    target -= seg;
  }
  return { p: pts[0], dir: 0 };
}

/* ------------------------------------------------------------------ */
/* Генерация формы трассы                                               */
/* ------------------------------------------------------------------ */

function generateWaypoints(
  rng: RNG,
  difficulty: Difficulty,
  cp: ClassParams,
  dp: DiffParams,
): Pt[] {
  const cx = cp.areaW / 2;
  const cy = cp.areaH / 2;
  const count = Math.round(rand(rng, dp.waypoints[0], dp.waypoints[1]));
  const rx = cp.areaW * 0.36;
  const ry = cp.areaH * 0.36;
  const jitter = cp.spacing[0] * dp.turniness;

  const wps: Pt[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand(rng, -0.18, 0.18);
    let rMod = rand(rng, 0.78, 1.12);
    // «вытянутость» — для средних/про добавляем лепестки
    if (difficulty !== 'beginner') {
      rMod *= 1 + 0.22 * Math.sin(a * 2 + rng() * 0.4);
    }
    let x = cx + Math.cos(a) * rx * rMod + rand(rng, -jitter, jitter);
    let y = cy + Math.sin(a) * ry * rMod + rand(rng, -jitter, jitter);
    x = Math.min(cp.areaW - 2, Math.max(2, x));
    y = Math.min(cp.areaH - 2, Math.max(2, y));
    wps.push({ x, y });
  }
  return wps;
}

/* ------------------------------------------------------------------ */
/* Названия                                                             */
/* ------------------------------------------------------------------ */

const NAME_A = ['NEON', 'IRON', 'VIPER', 'ORBIT', 'RAZOR', 'PHANTOM', 'TURBO', 'QUANTUM', 'STORM', 'ECHO'];
const NAME_B = ['CIRCUIT', 'LOOP', 'RUN', 'LINE', 'TRACK', 'GAUNTLET', 'FLOW', 'RUSH'];

function trackName(rng: RNG, cp: ClassParams): string {
  return `${cp.namePrefix}-${pick(rng, NAME_A)}-${pick(rng, NAME_B)}-${Math.floor(rand(rng, 10, 99))}`;
}

/* ------------------------------------------------------------------ */
/* Основной генератор                                                   */
/* ------------------------------------------------------------------ */

export function generateTrack(filters: TrackFilters, seed?: number): Track {
  const s = seed ?? Math.floor(Math.random() * 1e9);
  const rng = mulberry32(s);
  const cp = classParams(filters.droneClass);
  const dp = diffParams(filters.difficulty);
  const focus = filters.focus.length > 0 ? filters.focus : (['gates'] as Focus[]);

  const wps = generateWaypoints(rng, filters.difficulty, cp, dp);
  const path = catmullRom(wps, 16);

  const obstacles: Obstacle[] = [];
  const tips: string[] = [];

  /* --- Старт и финиш ------------------------------------------------ */
  const startPt = pointAt(path, 0);
  const finishPt = pointAt(path, 0.985);

  /* --- Количество элементов ----------------------------------------- */
  const baseCount = Math.round(
    rand(rng, dp.waypoints[0], dp.waypoints[1]) + dp.elementsBonus,
  );
  const elementCount = Math.max(4, Math.min(14, baseCount));

  /* --- Распределяем фокусы по сегментам ------------------------------ */
  const slots: Focus[] = [];
  for (let i = 0; i < elementCount; i++) {
    slots.push(focus[i % focus.length]);
  }
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }

  let gateNo = 0;
  let flagNo = 0;

  const addGate = (t: number, narrow = false, tag?: string): void => {
    gateNo++;
    const { p } = pointAt(path, t);
    const width =
      cp.gateBase * dp.gapMul * (narrow ? 0.72 : 1) * rand(rng, 0.92, 1.1);
    obstacles.push({
      kind: 'gate',
      x: p.x,
      y: p.y,
      label: `G${gateNo}`,
      width: Math.round(width * 10) / 10,
      heightTag: tag,
    });
  };

  const addFlag = (t: number, side: number): void => {
    flagNo++;
    const { p, dir } = pointAt(path, t);
    const off = cp.gateBase * 1.4;
    obstacles.push({
      kind: 'slalomFlag',
      x: p.x + Math.cos(dir + Math.PI / 2) * off * side,
      y: p.y + Math.sin(dir + Math.PI / 2) * off * side,
      label: `F${flagNo}`,
    });
  };

  const step = 1 / elementCount;

  for (let i = 0; i < elementCount; i++) {
    const t = 0.04 + i * step + rand(rng, -step * 0.15, step * 0.15);
    const f = slots[i];

    switch (f) {
      case 'splitS': {
        addGate(t, filters.difficulty === 'pro', 'H+');
        addGate(t + step * 0.35, filters.difficulty === 'pro');
        if (i === Math.floor(elementCount / 3)) {
          tips.push('Split-S: вход в верхний гейт на H+, полувёрот с потерей высоты, выход плавно, не перетяни руль.');
        }
        break;
      }
      case 'powerloop': {
        addGate(t, false, 'LOOP');
        if (filters.difficulty !== 'beginner') addFlag(t + step * 0.2, rng() > 0.5 ? 1 : -1);
        if (i === Math.floor(elementCount / 2)) {
          tips.push('Powerloop: разгон перед петлёй, тяга вверх до apex, сброс газа в инверсии, возврат по той же линии.');
        }
        break;
      }
      case 'dive': {
        const { p } = pointAt(path, t);
        obstacles.push({
          kind: 'diveGate',
          x: p.x,
          y: p.y,
          label: `D${obstacles.filter((o) => o.kind === 'diveGate').length + 1}`,
          width: Math.round(cp.gateBase * dp.gapMul * rand(rng, 0.9, 1.15) * 10) / 10,
          heightTag: 'H+',
        });
        addGate(t + step * 0.4, filters.difficulty === 'pro', 'LOW');
        if (i === Math.floor(elementCount / 4)) {
          tips.push('Dive / Mattyflip: крутая пикированная дуга с дайв-гейта, флип на минимальной высоте, вытягивание до следующего гейта.');
        }
        break;
      }
      case 'gates': {
        if (filters.difficulty === 'beginner') {
          addGate(t);
          addGate(t + step * 0.4);
        } else {
          addFlag(t - step * 0.12, 1);
          addGate(t, filters.difficulty === 'pro');
          addFlag(t + step * 0.12, -1);
          addGate(t + step * 0.28, filters.difficulty === 'pro');
          if (i === Math.floor(elementCount / 5)) {
            tips.push('Gates & Slalom: держи линию сквозь змейку, тормози взглядом на следующий флаг, газ — только после выхода из ворот.');
          }
        }
        break;
      }
      case 'flow': {
        addGate(t);
        if (filters.droneClass !== 'tinywhoop') {
          const { p } = pointAt(path, t + step * 0.45);
          obstacles.push({
            kind: 'gap',
            x: p.x,
            y: p.y,
            label: `GP${obstacles.filter((o) => o.kind === 'gap').length + 1}`,
            heightTag: 'DROP',
          });
        } else {
          addGate(t + step * 0.45, false);
        }
        if (filters.difficulty === 'pro') {
          const { p } = pointAt(path, t + step * 0.75);
          obstacles.push({ kind: 'pylon', x: p.x, y: p.y, label: 'P' });
        }
        if (i === Math.floor(elementCount / 6)) {
          tips.push('Flow: единая линия без остановок, гэп проходится с запасом скорости, разворот плавный, камера смотрит вперёд.');
        }
        break;
      }
    }
  }

  /* --- Резкие развороты для про -------------------------------------- */
  if (filters.difficulty === 'pro' && rng() < dp.hairpinChance + 0.3) {
    const t = rand(rng, 0.3, 0.7);
    const { p } = pointAt(path, t);
    obstacles.push({ kind: 'pylon', x: p.x, y: p.y, label: 'HAIRPIN' });
    tips.push('Hairpin: торможение ДО пилона, разворот на месте с фиксацией, выход ускорением по касательной.');
  }

  /* --- Подсказки по сложности ---------------------------------------- */
  if (filters.difficulty === 'beginner') {
    tips.unshift('Новичок: широкие пролёты, плавные дуги. Летай на стабильном газу, целься в центр каждого гейта.');
  } else if (filters.difficulty === 'intermediate') {
    tips.unshift('Средний: связки и шиканы. Разбивай трассу на сектора, отрабатывай смену направления и высоты.');
  } else {
    tips.unshift('Про: узкие окна и резкие развороты. Медленный стик + быстрый мозг, готовь линию заранее.');
  }
  if (filters.droneClass === 'tinywhoop') {
    tips.push('Whoop-класс: компактные дистанции, береги рамки об препятствия, минимум инверсий.');
  }
  if (filters.droneClass === 'fiveinch') {
    tips.push('5" Racing: большие радиусы и скорость — упреждай повороты, тормози раньше, чем кажется нужным.');
  }

  /* --- Статистика ----------------------------------------------------- */
  const lengthM = Math.round(polylineLength(path));
  const gates = obstacles.filter((o) => o.kind === 'gate').length;
  const diveGates = obstacles.filter((o) => o.kind === 'diveGate').length;
  const flags = obstacles.filter((o) => o.kind === 'slalomFlag').length;
  const gaps = obstacles.filter((o) => o.kind === 'gap').length;
  const pylons = obstacles.filter((o) => o.kind === 'pylon').length;
  const widths = obstacles
    .filter((o) => o.width !== undefined)
    .map((o) => o.width as number);
  const minGapM = widths.length ? Math.min(...widths) : cp.gateBase;

  const diffScore =
    filters.difficulty === 'beginner' ? 25 : filters.difficulty === 'intermediate' ? 55 : 85;
  const density = (gates + diveGates + flags + gaps + pylons) / Math.max(20, lengthM);
  const complexity = Math.round(
    Math.min(100, diffScore * 0.7 + density * 160 + (minGapM < cp.gateBase ? 12 : 0)),
  );

  const stats: TrackStats = {
    lengthM,
    elements: gates + diveGates + flags + gaps + pylons,
    gates,
    flags,
    diveGates,
    gaps,
    complexity,
    areaW: cp.areaW,
    areaH: cp.areaH,
    minGapM: Math.round(minGapM * 10) / 10,
    maxAltTag: focus.includes('splitS') || focus.includes('dive') ? 'H+' : 'H',
  };

  return {
    id: `trk_${Date.now().toString(36)}_${Math.floor(rng() * 1e6).toString(36)}`,
    name: trackName(rng, cp),
    createdAt: Date.now(),
    seed: s,
    filters,
    path,
    start: startPt.p,
    finish: finishPt.p,
    obstacles,
    tips: Array.from(new Set(tips)),
    stats,
  };
}

/* ------------------------------------------------------------------ */
/* Сериализация конфигурации (JSON export/import)                       */
/* ------------------------------------------------------------------ */

export interface TrackConfigV1 {
  app: 'fpv-track-generator';
  version: 1;
  seed: number;
  filters: TrackFilters;
  name?: string;
}

export function trackToConfig(track: Track): TrackConfigV1 {
  return {
    app: 'fpv-track-generator',
    version: 1,
    seed: track.seed,
    filters: track.filters,
    name: track.name,
  };
}

export function configToTrack(cfg: TrackConfigV1): Track {
  if (!cfg || cfg.app !== 'fpv-track-generator' || !cfg.filters) {
    throw new Error('Некорректный JSON конфигурации трассы');
  }
  return generateTrack(cfg.filters, cfg.seed);
}
