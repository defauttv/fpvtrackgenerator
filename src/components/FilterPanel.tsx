import { useState } from 'react';
import type { Difficulty, DroneClass, Focus, TrackFilters } from '../types';
import {
  DIFFICULTY_LABELS,
  DRONE_CLASS_LABELS,
  FOCUS_LABELS,
} from '../types';

interface Props {
  filters: TrackFilters;
  onChange: (f: TrackFilters) => void;
  onGenerate: () => void;
}

const DIFF_ICONS: Record<Difficulty, string> = {
  beginner: '▽',
  intermediate: '◇',
  pro: '△!',
};

const CLASS_ICONS: Record<DroneClass, string> = {
  tinywhoop: '⌂',
  threeinch: '◈',
  fiveinch: '➤',
  freestyle: '∿',
};

export default function FilterPanel({ filters, onChange, onGenerate }: Props) {
  const [open, setOpen] = useState(true);

  const toggleFocus = (f: Focus) => {
    const has = filters.focus.includes(f);
    onChange({
      ...filters,
      focus: has ? filters.focus.filter((x) => x !== f) : [...filters.focus, f],
    });
  };

  return (
    <section className="osd-panel overflow-hidden">
      <button
        className="flex w-full items-center justify-between px-4 py-3 text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="text-sm font-bold uppercase tracking-widest text-osd-accent">
          ⚙ Фильтры трассы
        </span>
        <span className="text-osd-dim">{open ? '▾' : '▸'}</span>
      </button>

      {open && (
        <div className="space-y-4 px-4 pb-4">
          {/* Сложность */}
          <div>
            <div className="osd-label">Сложность</div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => (
                <button
                  key={d}
                  className={filters.difficulty === d ? 'osd-chip-on' : 'osd-chip-off'}
                  onClick={() => onChange({ ...filters, difficulty: d })}
                >
                  {DIFF_ICONS[d]} {DIFFICULTY_LABELS[d]}
                </button>
              ))}
            </div>
          </div>

          {/* Класс дрона */}
          <div>
            <div className="osd-label">Класс дрона</div>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(DRONE_CLASS_LABELS) as DroneClass[]).map((c) => (
                <button
                  key={c}
                  className={filters.droneClass === c ? 'osd-chip-on' : 'osd-chip-off'}
                  onClick={() => onChange({ ...filters, droneClass: c })}
                >
                  {CLASS_ICONS[c]} {DRONE_CLASS_LABELS[c]}
                </button>
              ))}
            </div>
          </div>

          {/* Фокус тренировки */}
          <div>
            <div className="osd-label">Фокус тренировки (можно несколько)</div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(FOCUS_LABELS) as Focus[]).map((f) => (
                <button
                  key={f}
                  className={filters.focus.includes(f) ? 'osd-chip-on' : 'osd-chip-off'}
                  onClick={() => toggleFocus(f)}
                >
                  ✚ {FOCUS_LABELS[f]}
                </button>
              ))}
            </div>
            {filters.focus.length === 0 && (
              <p className="mt-1.5 text-[11px] text-osd-amber">
                ⚠ Ничего не выбрано — будет использован режим «Gates &amp; Slalom».
              </p>
            )}
          </div>

          <button
            className="osd-btn-primary w-full !py-3 text-base tracking-wider"
            onClick={onGenerate}
          >
            ⟳ СГЕНЕРИРОВАТЬ ТРАССУ
          </button>
        </div>
      )}
    </section>
  );
}
