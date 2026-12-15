import { captains, legs } from './content.ts';

export const recordKey = 'puffball-pitch:garden-league';

function fresh() {
  return {
    coached: false,
    games: 0,
    wins: 0,
    goals: 0,
    shutouts: 0,
    onlineWins: 0,
    pickups: 0,
    cups: 0,
    leg: 0,
    skipper: 0,
  };
}
export type Records = ReturnType<typeof fresh>;

export const awards: { name: string; task: string; earned: (r: Records) => boolean }[] = [
  { name: 'Off the mark', task: 'Score a goal', earned: (r) => r.goals > 0 },
  { name: 'Green fingers', task: 'Win a match', earned: (r) => r.wins > 0 },
  { name: 'Clean sheet', task: 'Win to nil', earned: (r) => r.shutouts > 0 },
  { name: 'Gatherer', task: 'Collect 5 boosts', earned: (r) => r.pickups >= 5 },
  { name: 'Away days', task: 'Win online', earned: (r) => r.onlineWins > 0 },
  { name: 'Golden can', task: 'Win Garden Cup', earned: (r) => r.cups > 0 },
];

export function loadRecords(): Records {
  const records = fresh();
  try {
    const raw = JSON.parse(localStorage.getItem(recordKey) ?? 'null');
    if (!raw || typeof raw !== 'object') return records;
    records.coached = raw.coached === true;
    for (const key of Object.keys(records) as (keyof Records)[]) {
      if (key !== 'coached' && Number.isSafeInteger(raw[key]) && raw[key] >= 0) records[key] = raw[key];
    }
    if (records.skipper >= captains.length || records.leg > legs.length) {
      records.skipper = 0;
      records.leg = 0;
    }
  } catch {
    return fresh();
  }
  return records;
}

export function saveRecords(records: Records) {
  try {
    localStorage.setItem(recordKey, JSON.stringify(records));
  } catch {
    return false;
  }
  return true;
}

export function recordMatch(
  r: Records,
  mode: 'solo' | 'cup' | 'online',
  won: boolean,
  goals: number,
  against: number,
  pickups: number,
  forfeit: boolean,
) {
  const previous = awards.filter((a) => !a.earned(r));
  r.games++;
  r.goals += goals;
  r.pickups += pickups;
  if (won) {
    r.wins++;
    if (mode === 'online') r.onlineWins++;
    if (!against && !forfeit) r.shutouts++;
    if (mode === 'cup' && r.leg < legs.length && ++r.leg === legs.length) r.cups++;
  }
  return previous.filter((a) => a.earned(r)).map((a) => a.name);
}

export const prefsKey = 'puffball-pitch:prefs';

export interface Prefs {
  sound: boolean;
  music: boolean;
  quality: number;
}

export function loadPrefs(): Prefs {
  const prefs: Prefs = { sound: true, music: true, quality: 2 };
  try {
    const raw = JSON.parse(localStorage.getItem(prefsKey) ?? 'null');
    if (!raw || typeof raw !== 'object') return prefs;
    if (typeof raw.sound === 'boolean') prefs.sound = raw.sound;
    if (typeof raw.music === 'boolean') prefs.music = raw.music;
    if (Number.isInteger(raw.quality) && raw.quality >= 0 && raw.quality <= 2) prefs.quality = raw.quality;
  } catch {
    return prefs;
  }
  return prefs;
}

export function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(prefsKey, JSON.stringify(prefs));
  } catch {
    return false;
  }
  return true;
}
