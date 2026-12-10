import type { Track } from '../types';
import { DIFFICULTY_LABELS, DRONE_CLASS_LABELS } from '../types';

interface Props {
  favorites: Track[];
  currentSeed: number | null;
  onOpen: (t: Track) => void;
  onRemove: (id: string) => void;
}

export default function FavoritesPanel({ favorites, currentSeed, onOpen, onRemove }: Props) {
  return (
    <section className="osd-panel p-4">
      <div className="osd-label">
        ★ Избранные трассы{' '}
        <span className="text-osd-accent">[{favorites.length}]</span>
      </div>

      {favorites.length === 0 ? (
        <p className="text-[11px] text-osd-dim">
          Пока пусто. Нажми «★ В избранное» под схемой — трасса сохранится в памяти устройства
          (localStorage) и будет доступна офлайн.
        </p>
      ) : (
        <ul className="space-y-2">
          {favorites.map((t) => (
            <li
              key={t.id}
              className={`flex items-center gap-2 rounded-md border px-2.5 py-2 ${
                t.seed === currentSeed
                  ? 'border-osd-accent/70 bg-osd-accent/10'
                  : 'border-osd-border bg-osd-card'
              }`}
            >
              <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(t)}>
                <div className="truncate text-xs font-bold text-osd-ink">{t.name}</div>
                <div className="truncate text-[10px] text-osd-dim">
                  {DIFFICULTY_LABELS[t.filters.difficulty]} ·{' '}
                  {DRONE_CLASS_LABELS[t.filters.droneClass]} · {t.stats.lengthM} м ·{' '}
                  {t.stats.complexity}/100
                </div>
              </button>
              <button
                className="shrink-0 rounded border border-osd-red/40 px-2 py-1 text-[10px] font-bold text-osd-red active:scale-95"
                onClick={() => onRemove(t.id)}
                aria-label={`Удалить ${t.name}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
