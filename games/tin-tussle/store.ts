export type Skin = 'tiger' | 'shark' | 'brass' | 'plum' | 'moss';

export type Profile = {
  skin: Skin;
  wins: number;
  losses: number;
  played: number;
  rounds: number;
};

const key = 'tin-tussle:profile';
const blank: Profile = { skin: 'tiger', wins: 0, losses: 0, played: 0, rounds: 0 };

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

/** The shelf label under each paint job. */
export const shelf: { skin: Skin; name: string; note: string }[] = [
  { skin: 'tiger', name: 'TIG', note: 'SUNSET ENAMEL' },
  { skin: 'shark', name: 'FIN', note: 'HARBOUR BLUE' },
  { skin: 'brass', name: 'BRASS', note: 'POLISHED BRASS' },
  { skin: 'plum', name: 'PLUM', note: 'PLUM DULSE' },
  { skin: 'moss', name: 'MOSS', note: 'GREENHOUSE' },
];
