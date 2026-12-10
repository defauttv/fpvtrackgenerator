import type { Track, TrackFilters } from '../types';
import { generateTrack } from './generator';

const FAV_KEY = 'fpvtg.favorites.v1';
const FILTERS_KEY = 'fpvtg.filters.v1';

export function loadFavorites(): Track[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    // Валидация минимальной структуры
    return arr.filter(
      (t: Track) =>
        t && typeof t.id === 'string' && Array.isArray(t.path) && t.stats && t.filters,
    );
  } catch {
    return [];
  }
}

export function saveFavorites(tracks: Track[]): void {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(tracks));
  } catch {
    /* quota exceeded — молча игнорируем */
  }
}

/**
 * Сохранение трассы в избранное. Трасса детерминирована по seed+filters,
 * поэтому при загрузке её можно полностью восстановить.
 */
export function addFavorite(track: Track): Track[] {
  const list = loadFavorites().filter((t) => t.seed !== track.seed || JSON.stringify(t.filters) !== JSON.stringify(track.filters));
  list.unshift(track);
  const trimmed = list.slice(0, 50);
  saveFavorites(trimmed);
  return trimmed;
}

export function removeFavorite(id: string): Track[] {
  const list = loadFavorites().filter((t) => t.id !== id);
  saveFavorites(list);
  return list;
}

export function isFavorite(track: Track, favorites: Track[]): boolean {
  return favorites.some(
    (t) => t.seed === track.seed && JSON.stringify(t.filters) === JSON.stringify(track.filters),
  );
}

/** Восстановление трассы из сохранённой конфигурации (на случай потери полей) */
export function restoreTrack(t: Track): Track {
  try {
    return generateTrack(t.filters as TrackFilters, t.seed);
  } catch {
    return t;
  }
}

export function loadFilters(): TrackFilters | null {
  try {
    const raw = localStorage.getItem(FILTERS_KEY);
    if (!raw) return null;
    const f = JSON.parse(raw);
    if (f && f.difficulty && f.droneClass && Array.isArray(f.focus)) return f as TrackFilters;
    return null;
  } catch {
    return null;
  }
}

export function saveFilters(filters: TrackFilters): void {
  try {
    localStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
  } catch {
    /* ignore */
  }
}
