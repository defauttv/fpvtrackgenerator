import { useCallback, useEffect, useRef, useState } from 'react';
import type { Track, TrackFilters } from './types';
import { DEFAULT_FILTERS } from './types';
import {
  configToTrack,
  generateTrack,
  trackToConfig,
  type TrackConfigV1,
} from './lib/generator';
import { renderToCanvas } from './lib/draw';
import {
  addFavorite,
  isFavorite,
  loadFavorites,
  loadFilters,
  removeFavorite,
  restoreTrack,
  saveFavorites,
  saveFilters,
} from './lib/storage';
import TrackCanvas from './components/TrackCanvas';
import FilterPanel from './components/FilterPanel';
import StatsPanel from './components/StatsPanel';
import Legend from './components/Legend';
import FavoritesPanel from './components/FavoritesPanel';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default function App() {
  const [filters, setFilters] = useState<TrackFilters>(
    () => loadFilters() ?? DEFAULT_FILTERS,
  );
  const [track, setTrack] = useState<Track>(() => generateTrack(loadFilters() ?? DEFAULT_FILTERS));
  const [favorites, setFavorites] = useState<Track[]>(() => loadFavorites());
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    saveFilters(filters);
  }, [filters]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2500);
  }, []);

  /* ------------------------- Действия ----------------------------- */

  const regenerate = useCallback(() => {
    setTrack(generateTrack(filters));
  }, [filters]);

  // перегенерация по клику на кнопку; также авто-применение при смене фильтров
  const applyFilters = useCallback((f: TrackFilters) => {
    setFilters(f);
    setTrack(generateTrack(f));
  }, []);

  const toggleFavorite = useCallback(() => {
    if (isFavorite(track, favorites)) {
      const key = JSON.stringify(track.filters);
      const next = loadFavorites().filter(
        (t) => !(t.seed === track.seed && JSON.stringify(t.filters) === key),
      );
      saveFavorites(next);
      setFavorites(next);
      showToast('Удалено из избранного');
    } else {
      setFavorites(addFavorite(track));
      showToast('★ Трасса сохранена в избранное');
    }
  }, [track, favorites, showToast]);

  const openFavorite = useCallback((t: Track) => {
    const restored = restoreTrack(t);
    setFilters(restored.filters);
    setTrack(restored);
    showToast(`Загружена ${restored.name}`);
  }, [showToast]);

  const exportPng = useCallback(() => {
    try {
      const canvas = renderToCanvas(track, 1600, 1200);
      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, `${track.name}.png`);
          showToast('PNG сохранён');
        }
      }, 'image/png');
    } catch {
      showToast('Ошибка экспорта PNG');
    }
  }, [track, showToast]);

  const exportJson = useCallback(() => {
    const cfg = trackToConfig(track);
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `${track.name}.json`);
    showToast('JSON конфигурация сохранена');
  }, [track, showToast]);

  const importJson = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const cfg = JSON.parse(String(reader.result)) as TrackConfigV1;
          const t = configToTrack(cfg);
          setFilters(t.filters);
          setTrack(t);
          showToast(`Импортирована трасса ${t.name}`);
        } catch {
          showToast('Некорректный JSON-файл');
        }
      };
      reader.onerror = () => showToast('Не удалось прочитать файл');
      reader.readAsText(file);
    },
    [showToast],
  );

  const fav = isFavorite(track, favorites);

  /* --------------------------- UI --------------------------------- */

  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-3 p-3 pb-24">
      {/* Header */}
      <header className="osd-panel flex items-center justify-between px-4 py-3">
        <div>
          <h1 className="text-base font-black uppercase tracking-[0.2em] text-osd-accent sm:text-lg">
            ▶ FPV Track Generator
          </h1>
          <p className="text-[10px] uppercase tracking-widest text-osd-dim">
            трассы для гонок и тренировок · v1.0
          </p>
        </div>
        <div className="hidden items-center gap-3 text-[10px] text-osd-dim sm:flex">
          <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-osd-green" /> ARM</span>
          <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-osd-accent" /> GPS 12</span>
          <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-osd-amber" /> BAT 98%</span>
        </div>
      </header>

      {/* Canvas */}
      <main className="flex flex-col gap-3 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="osd-panel relative h-[46vh] min-h-[300px] overflow-hidden p-1 lg:h-[62vh]">
            <TrackCanvas track={track} />
          </div>

          {/* Действия */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <button className="osd-btn-primary !py-3" onClick={regenerate}>
              ⟳ Перегенерировать
            </button>
            <button
              className={`osd-btn !py-3 ${fav ? 'border-osd-amber text-osd-amber' : ''}`}
              onClick={toggleFavorite}
            >
              {fav ? '★ В избранном' : '☆ В избранное'}
            </button>
            <button className="osd-btn !py-3" onClick={exportPng}>
              ⬇ Экспорт PNG
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button className="osd-btn !px-1 !py-3 text-xs" onClick={exportJson}>
                ⬇ JSON
              </button>
              <button
                className="osd-btn !px-1 !py-3 text-xs"
                onClick={() => fileInputRef.current?.click()}
              >
                ⬆ JSON
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importJson(f);
                e.target.value = '';
              }}
            />
          </div>

          <FilterPanel filters={filters} onChange={applyFilters} onGenerate={regenerate} />
        </div>

        {/* Правая колонка */}
        <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-[340px]">
          <StatsPanel track={track} />
          <FavoritesPanel
            favorites={favorites}
            currentSeed={track.seed}
            onOpen={openFavorite}
            onRemove={(id) => setFavorites(removeFavorite(id))}
          />
          <Legend />
        </aside>
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-md border border-osd-accent/60 bg-osd-panel px-4 py-2 text-xs font-bold text-osd-accent shadow-[0_0_20px_rgba(34,211,238,0.3)]">
          {toast}
        </div>
      )}
    </div>
  );
}
