export const TILE = 40;
export const COLS = 19;
export const ROWS = 15;
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;
export const START_LIVES = 20;
export const TOTAL_WAVES = 20;

export type TowerKind = 'wick' | 'firefly' | 'bell' | 'kite' | 'prism' | 'sunstone';
export type EnemyKind = 'smudge' | 'skitter' | 'hulk' | 'moth' | 'blotch' | 'droplet' | 'warden' | 'matron';
export type Targeting = 'first' | 'strong' | 'last';

export interface TowerLevel {
  cost: number;
  damage: number;
  range: number;
  cooldown: number;
  /** Splash radius (kite), pulse slow (bell) or chain count (prism). */
  splash?: number;
  slow?: number;
  chains?: number;
}

export interface TowerDef {
  kind: TowerKind;
  name: string;
  key: string;
  blurb: string;
  color: string;
  hitsAir: boolean;
  piercesArmor: boolean;
  levels: [TowerLevel, TowerLevel, TowerLevel];
}

export const TOWERS: Record<TowerKind, TowerDef> = {
  wick: {
    kind: 'wick',
    name: 'Wick Post',
    key: '1',
    blurb: 'Cheap, steady light bolts.',
    color: '#ffc861',
    hitsAir: true,
    piercesArmor: false,
    levels: [
      { cost: 50, damage: 12, range: 110, cooldown: 0.6 },
      { cost: 60, damage: 22, range: 122, cooldown: 0.5 },
      { cost: 100, damage: 40, range: 135, cooldown: 0.45 },
    ],
  },
  firefly: {
    kind: 'firefly',
    name: 'Firefly Jar',
    key: '2',
    blurb: 'Swarm of rapid sparks. Weak vs armor.',
    color: '#c8ff6a',
    hitsAir: true,
    piercesArmor: false,
    levels: [
      { cost: 70, damage: 4, range: 88, cooldown: 0.13 },
      { cost: 70, damage: 7, range: 92, cooldown: 0.11 },
      { cost: 120, damage: 11, range: 100, cooldown: 0.085 },
    ],
  },
  bell: {
    kind: 'bell',
    name: 'Hush Bell',
    key: '3',
    blurb: 'Chimes a pulse that slows everything near.',
    color: '#8fd8ff',
    hitsAir: true,
    piercesArmor: true,
    levels: [
      { cost: 80, damage: 4, range: 80, cooldown: 1.2, slow: 0.35 },
      { cost: 80, damage: 8, range: 90, cooldown: 1.1, slow: 0.45 },
      { cost: 130, damage: 14, range: 100, cooldown: 1.0, slow: 0.55 },
    ],
  },
  kite: {
    kind: 'kite',
    name: 'Ember Kite',
    key: '4',
    blurb: 'Lobs burning kites. Splash, ground only.',
    color: '#ff7a4d',
    hitsAir: false,
    piercesArmor: false,
    levels: [
      { cost: 110, damage: 30, range: 150, cooldown: 1.8, splash: 46 },
      { cost: 110, damage: 55, range: 160, cooldown: 1.7, splash: 54 },
      { cost: 180, damage: 95, range: 170, cooldown: 1.6, splash: 64 },
    ],
  },
  prism: {
    kind: 'prism',
    name: 'Glass Prism',
    key: '5',
    blurb: 'Beam that forks between foes. Ignores armor.',
    color: '#e49bff',
    hitsAir: true,
    piercesArmor: true,
    levels: [
      { cost: 140, damage: 18, range: 115, cooldown: 0.9, chains: 3 },
      { cost: 130, damage: 30, range: 122, cooldown: 0.85, chains: 4 },
      { cost: 200, damage: 50, range: 130, cooldown: 0.8, chains: 5 },
    ],
  },
  sunstone: {
    kind: 'sunstone',
    name: 'Sunstone Spire',
    key: '6',
    blurb: 'Long-range sunbeam. Huge hits, slow reload.',
    color: '#fff3a8',
    hitsAir: true,
    piercesArmor: true,
    levels: [
      { cost: 180, damage: 120, range: 220, cooldown: 2.6 },
      { cost: 160, damage: 220, range: 240, cooldown: 2.3 },
      { cost: 260, damage: 380, range: 260, cooldown: 2.0 },
    ],
  },
};

export const TOWER_ORDER: TowerKind[] = ['wick', 'firefly', 'bell', 'kite', 'prism', 'sunstone'];

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  armor: number;
  bounty: number;
  lives: number;
  radius: number;
  flying?: boolean;
  boss?: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  smudge: { kind: 'smudge', name: 'Smudge', hp: 30, speed: 40, armor: 0, bounty: 4, lives: 1, radius: 9 },
  skitter: { kind: 'skitter', name: 'Skitter', hp: 18, speed: 78, armor: 0, bounty: 3, lives: 1, radius: 7 },
  hulk: { kind: 'hulk', name: 'Inkhulk', hp: 150, speed: 26, armor: 5, bounty: 12, lives: 2, radius: 13 },
  moth: { kind: 'moth', name: 'Dusk Moth', hp: 34, speed: 58, armor: 0, bounty: 5, lives: 1, radius: 9, flying: true },
  blotch: { kind: 'blotch', name: 'Blotch', hp: 70, speed: 36, armor: 1, bounty: 5, lives: 2, radius: 11 },
  droplet: { kind: 'droplet', name: 'Droplet', hp: 20, speed: 66, armor: 0, bounty: 1, lives: 1, radius: 6 },
  warden: { kind: 'warden', name: 'Gloom Warden', hp: 1400, speed: 20, armor: 8, bounty: 120, lives: 6, radius: 20, boss: true },
  matron: { kind: 'matron', name: 'The Ink Matron', hp: 3600, speed: 17, armor: 10, bounty: 300, lives: 12, radius: 26, boss: true },
};

export interface SpawnGroup {
  kind: EnemyKind;
  count: number;
  gap: number;
  at: number;
}

const g = (kind: EnemyKind, count: number, gap: number, at = 0): SpawnGroup => ({ kind, count, gap, at });

/** Twenty hand-tuned waves; every map plays all of them with its own hp multiplier. */
export const WAVES: SpawnGroup[][] = [
  [g('smudge', 8, 1.1)],
  [g('smudge', 12, 0.85)],
  [g('smudge', 8, 1.0), g('skitter', 6, 0.7, 5)],
  [g('skitter', 14, 0.5), g('smudge', 6, 1.0, 4)],
  [g('hulk', 3, 3.0), g('smudge', 10, 0.8, 1.5)],
  [g('moth', 10, 0.8), g('smudge', 8, 0.9, 3)],
  [g('blotch', 6, 1.6), g('skitter', 10, 0.55, 2)],
  [g('hulk', 6, 2.2), g('smudge', 12, 0.7, 1)],
  [g('moth', 12, 0.65), g('blotch', 8, 1.4, 2)],
  [g('smudge', 10, 0.6), g('warden', 1, 1, 4), g('smudge', 8, 0.8, 9)],
  [g('skitter', 22, 0.32), g('hulk', 6, 2.0, 3)],
  [g('moth', 16, 0.55), g('blotch', 6, 1.5, 4)],
  [g('hulk', 10, 1.6), g('blotch', 10, 1.2, 2)],
  [g('smudge', 30, 0.35), g('moth', 10, 0.7, 5)],
  [g('hulk', 12, 1.3), g('skitter', 22, 0.35, 3)],
  [g('blotch', 14, 1.0), g('moth', 16, 0.5, 4)],
  [g('hulk', 16, 1.1), g('skitter', 26, 0.3, 4)],
  [g('moth', 20, 0.45), g('blotch', 14, 0.9, 3), g('hulk', 8, 1.6, 8)],
  [g('hulk', 22, 0.9), g('skitter', 30, 0.28, 5), g('warden', 1, 1, 14)],
  [g('smudge', 16, 0.5), g('warden', 2, 6, 5), g('matron', 1, 1, 14), g('moth', 16, 0.6, 18)],
];

export function waveHpScale(wave: number): number {
  const w = wave - 1;
  return 1 + 0.16 * w + 0.014 * w * w;
}

export type Cell = [col: number, row: number];

export interface MapDef {
  name: string;
  subtitle: string;
  /** Each lane is a list of cell waypoints joined by straight lines; the last point is the Great Lantern. */
  lanes: Cell[][];
  water: Cell[];
  rocks: Cell[];
  hpScale: number;
  startGold: number;
  grass: string;
  grassDark: string;
}

function rect(c0: number, r0: number, c1: number, r1: number): Cell[] {
  const out: Cell[] = [];
  for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) out.push([c, r]);
  return out;
}

export const MAPS: MapDef[] = [
  {
    name: 'Willow Lane',
    subtitle: 'A sleepy lane of paper lanterns. The Murk is just waking up.',
    lanes: [[[-1, 2], [15, 2], [15, 7], [3, 7], [3, 12], [16, 12]]],
    water: [...rect(17, 0, 18, 5), [16, 0], [18, 6]],
    rocks: [[8, 4], [11, 10], [0, 9], [18, 14], [7, 14]],
    hpScale: 1,
    startGold: 220,
    grass: '#24483f',
    grassDark: '#1e3e37',
  },
  {
    name: 'Moonwell Spiral',
    subtitle: 'The well lantern sits in a coil of road. Every bend is a chance.',
    lanes: [[[-1, 3], [15, 3], [15, 11], [4, 11], [4, 7], [10, 7]]],
    water: [...rect(11, 6, 13, 8), [12, 5], [12, 9], ...rect(0, 12, 2, 14), ...rect(17, 0, 18, 1)],
    rocks: [[7, 5], [7, 9], [9, 13], [17, 6], [2, 1], [18, 13], [13, 13]],
    hpScale: 1.3,
    startGold: 240,
    grass: '#333456',
    grassDark: '#2c2c4c',
  },
  {
    name: 'Twin Bridges',
    subtitle: 'The keep itself: two roads, one river, and the Murk on both.',
    lanes: [
      [[-1, 3], [5, 3], [5, 7], [13, 7], [13, 12], [16, 12]],
      [[-1, 11], [5, 11], [5, 7], [13, 7], [13, 12], [16, 12]],
    ],
    water: rect(9, 0, 9, 14).filter(([, r]) => r !== 7).concat(rect(10, 0, 10, 2), rect(8, 12, 8, 14)),
    rocks: [[2, 7], [16, 3], [17, 8], [3, 14], [15, 0]],
    hpScale: 1.12,
    startGold: 260,
    grass: '#2a3e52',
    grassDark: '#243548',
  },
];
