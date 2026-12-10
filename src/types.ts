export type Difficulty = 'beginner' | 'intermediate' | 'pro';
export type DroneClass = 'tinywhoop' | 'threeinch' | 'fiveinch' | 'freestyle';
export type Focus = 'splitS' | 'powerloop' | 'dive' | 'gates' | 'flow';

export type ObstacleKind = 'gate' | 'slalomFlag' | 'diveGate' | 'gap' | 'pylon';

export interface Obstacle {
  kind: ObstacleKind;
  x: number; // метры
  y: number; // метры
  label?: string;
  width?: number; // ширина пролёта, м (гейты/окна)
  heightTag?: string; // например "H+", "LOW"
}

export interface TrackFilters {
  difficulty: Difficulty;
  droneClass: DroneClass;
  focus: Focus[];
}

export interface TrackStats {
  lengthM: number;
  elements: number;
  gates: number;
  flags: number;
  diveGates: number;
  gaps: number;
  complexity: number; // 0..100
  areaW: number; // м
  areaH: number; // м
  minGapM: number; // минимальная ширина пролёта
  maxAltTag: string;
}

export interface Track {
  id: string;
  name: string;
  createdAt: number;
  seed: number;
  filters: TrackFilters;
  path: { x: number; y: number }[];
  start: { x: number; y: number };
  finish: { x: number; y: number };
  obstacles: Obstacle[];
  tips: string[];
  stats: TrackStats;
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: 'Новичок',
  intermediate: 'Средний',
  pro: 'Про',
};

export const DRONE_CLASS_LABELS: Record<DroneClass, string> = {
  tinywhoop: 'Tinywhoop / Cinewhoop',
  threeinch: '3–3.5"',
  fiveinch: '5" Racing',
  freestyle: 'Freestyle / Flow',
};

export const FOCUS_LABELS: Record<Focus, string> = {
  splitS: 'Split-S',
  powerloop: 'Powerloop',
  dive: 'Dive / Mattyflip',
  gates: 'Gates & Slalom',
  flow: 'Flow / Line building',
};

export const DEFAULT_FILTERS: TrackFilters = {
  difficulty: 'intermediate',
  droneClass: 'fiveinch',
  focus: ['gates'],
};
