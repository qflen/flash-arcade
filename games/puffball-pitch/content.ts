export const captains = [
  { name: 'Clod', skill: 'Power drive', hint: 'Clod drives harder with forward + kick.' },
  { name: 'Pip', skill: 'Sky lob', hint: 'Pip lobs higher with back + kick.' },
  { name: 'Sprig', skill: 'Quick feet', hint: 'Sprig has extra sprint speed.' },
  { name: 'Morel', skill: 'High jump', hint: 'Morel jumps higher for headers.' },
];
export const grounds = [
  { id: 'potting-end', name: 'Potting End', weather: 'Sunshine' },
  { id: 'glasshouse-lane', name: 'Glasshouse Lane', weather: 'Rain' },
  { id: 'beanpole-common', name: 'Beanpole Common', weather: 'Gusts' },
];
export const boosts = ['', 'Super boot', 'Speed', 'Spring heels'];
export const legs = ['Qualifier', 'Semi-final', 'Final'];
export const levels = ['Easy', 'Normal', 'Hard'];

export interface Lineup {
  left: number;
  right: number;
  arena: number;
}

export function lineup(query: URLSearchParams): Lineup {
  const left = Math.max(
    0,
    captains.findIndex(({ name }) => name.toLowerCase() === query.get('captain')),
  );
  const arena = Math.max(
    0,
    grounds.findIndex(({ id }) => id === query.get('arena')),
  );
  return { left, right: left === 1 ? 0 : 1, arena };
}

export function pick(team: Lineup, second: boolean, step: number) {
  const seat = second ? 'right' : 'left';
  const prior = team[seat];
  team[seat] = (prior + step + captains.length) % captains.length;
  if (team.left === team.right) team[second ? 'left' : 'right'] = prior;
}
