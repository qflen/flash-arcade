export type Skin = 'tiger' | 'shark' | 'brass' | 'plum' | 'moss';
export type Quality = 0 | 1 | 2;

const GRADE_KEY = 'tin-tussle:quality';

/** The picture setting, remembered between visits. */
export function quality(): Quality {
  try {
    const raw = localStorage.getItem(GRADE_KEY);
    if (raw === null) return 2;
    const stored = Number(raw);
    return stored === 0 || stored === 1 || stored === 2 ? stored : 2;
  } catch {
    return 2;
  }
}

export function setQuality(level: Quality) {
  try {
    localStorage.setItem(GRADE_KEY, String(level));
  } catch {
    /* storage may be unavailable; the setting still applies this visit */
  }
}

/** The two characters: the paint they ship in and the head that belongs to them. */
export const TOYS = {
  tig: { paint: 'tiger', rival: false },
  fin: { paint: 'shark', rival: true },
} as const;

export type Profile = {
  skin: Skin;
  wins: number;
  losses: number;
  played: number;
  rounds: number;
  seen: string[];
};

const key = 'tin-tussle:profile';
const blank: Profile = { skin: 'tiger', wins: 0, losses: 0, played: 0, rounds: 0, seen: [] };

export function load(): Profile {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...blank };
    const saved = JSON.parse(raw) as Partial<Profile>;
    return {
      skin: (['tiger', 'shark', 'brass', 'plum', 'moss'] as Skin[]).includes(saved.skin as Skin) ? (saved.skin as Skin) : blank.skin,
      wins: Math.max(0, Math.floor(Number(saved.wins) || 0)),
      losses: Math.max(0, Math.floor(Number(saved.losses) || 0)),
      played: Math.max(0, Math.floor(Number(saved.played) || 0)),
      rounds: Math.max(0, Math.floor(Number(saved.rounds) || 0)),
      seen: Array.isArray(saved.seen) ? saved.seen.filter((k) => typeof k === 'string').slice(-40) : [],
    };
  } catch {
    return { ...blank };
  }
}

export function save(profile: Profile) {
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {
    /* storage may be unavailable; the game plays on */
  }
}

export type Shelf = { skin: Skin; name: string; note: string; need: string; won: number; rounds: number };

/** The shelf: two paints in the box, three earned behind a printed padlock. */
export const shelf: Shelf[] = [
  { skin: 'tiger', name: 'TIG', note: 'SUNSET ENAMEL', need: '', won: 0, rounds: 0 },
  { skin: 'shark', name: 'FIN', note: 'HARBOUR BLUE', need: '', won: 0, rounds: 0 },
  { skin: 'brass', name: 'BRASS', note: 'POLISHED BRASS', need: 'WIN 3 MATCHES', won: 3, rounds: 0 },
  { skin: 'plum', name: 'PLUM', note: 'PLUM DULSE', need: 'PLAY 10 ROUNDS', won: 0, rounds: 10 },
  { skin: 'moss', name: 'PICKLE', note: 'GARDEN GREEN', need: 'WIN 6 MATCHES', won: 6, rounds: 0 },
];

/** Counts one match once, however many times the server replays its result. */
export function tally(profile: Profile, id: string, won: boolean, rounds: number): Profile {
  if (profile.seen.includes(id)) return profile;
  return {
    ...profile,
    wins: profile.wins + (won ? 1 : 0),
    losses: profile.losses + (won ? 0 : 1),
    played: profile.played + 1,
    rounds: profile.rounds + Math.max(0, rounds),
    seen: [...profile.seen, id].slice(-40),
  };
}

export function owned(profile: Profile, row: Shelf) {
  return profile.wins >= row.won && profile.rounds >= row.rounds;
}
