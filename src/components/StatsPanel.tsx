import type { Track } from '../types';
import { DIFFICULTY_LABELS, DRONE_CLASS_LABELS, FOCUS_LABELS } from '../types';

interface Props {
  track: Track;
}

function complexityColor(c: number): string {
  if (c < 40) return '#4ade80';
  if (c < 70) return '#fbbf24';
  return '#f87171';
}

export default function StatsPanel({ track }: Props) {
  const s = track.stats;
  const cc = complexityColor(s.complexity);

  return (
    <section className="osd-panel p-4">
      <div className="osd-label">▮ Телеметрия трассы</div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded bg-osd-card px-2 py-2">
          <div className="text-lg font-bold text-osd-accent">{s.lengthM}</div>
          <div className="text-[10px] uppercase tracking-wider text-osd-dim">длина, м</div>
        </div>
        <div className="rounded bg-osd-card px-2 py-2">
          <div className="text-lg font-bold text-osd-green">{s.elements}</div>
          <div className="text-[10px] uppercase tracking-wider text-osd-dim">элементов</div>
        </div>
        <div className="rounded bg-osd-card px-2 py-2">
          <div className="text-lg font-bold" style={{ color: cc }}>
            {s.complexity}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-osd-dim">сложность</div>
        </div>
      </div>

      {/* Шкала сложности */}
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-osd-card">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${s.complexity}%`, background: cc }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-osd-dim">
        <span>Гейты: <b className="text-osd-amber">{s.gates}</b></span>
        <span>Флаги: <b className="text-osd-ink">{s.flags}</b></span>
        <span>Дайв-гейты: <b className="text-osd-ink">{s.diveGates}</b></span>
        <span>Гэпы: <b className="text-osd-ink">{s.gaps}</b></span>
        <span>Мин. пролёт: <b className="text-osd-ink">{s.minGapM} м</b></span>
        <span>Площадка: <b className="text-osd-ink">{s.areaW}×{s.areaH} м</b></span>
        <span>Высота: <b className="text-osd-ink">{s.maxAltTag}</b></span>
        <span>Seed: <b className="text-osd-ink">#{track.seed}</b></span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded border border-osd-border bg-osd-card px-2 py-0.5 text-[10px] text-osd-accent">
          {DIFFICULTY_LABELS[track.filters.difficulty]}
        </span>
        <span className="rounded border border-osd-border bg-osd-card px-2 py-0.5 text-[10px] text-osd-accent">
          {DRONE_CLASS_LABELS[track.filters.droneClass]}
        </span>
        {track.filters.focus.map((f) => (
          <span
            key={f}
            className="rounded border border-osd-border bg-osd-card px-2 py-0.5 text-[10px] text-osd-green"
          >
            {FOCUS_LABELS[f]}
          </span>
        ))}
      </div>

      {/* Подсказки по траектории */}
      <div className="mt-3 space-y-1.5">
        {track.tips.slice(0, 4).map((tip, i) => (
          <p key={i} className="rounded border-l-2 border-osd-accent/60 bg-osd-card/70 px-2 py-1.5 text-[11px] leading-snug text-osd-ink/90">
            ▸ {tip}
          </p>
        ))}
      </div>
    </section>
  );
}
