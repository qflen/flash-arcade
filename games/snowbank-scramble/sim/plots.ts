export const cols = 15, rows = 10;

export const plots = [
  {
    name: 'First frost', par: 35,
    map: [
      '.......>.......',
      '..t..#...#..t..',
      '..#...b.b...#..',
      '..s.#.....#.s..',
      '..s..#b#b#..s..',
      '..c....#....c..',
      '.##...b.b...##.',
      '...#w..#..w#...',
      '.1aassa#assaa2.',
      '...............',
    ],
  },
  {
    name: 'Glass alley', par: 48,
    map: [
      '...b....b....a.',
      '.cc.#ss#.ss#...',
      '..a...a....a.#.',
      '.#.#.t..t.##.s.',
      '...b....b....s.',
      '.>...#..#....a.',
      '.s.w.#.b..cc...',
      '.s...s...#..b..',
      '.1.a.s.#.a...2.',
      '.....b.....<...',
    ],
  },
  {
    name: 'Bean poles', par: 62,
    map: [
      'a..#..b..#.a...',
      '.t.s.##..s..tc.',
      '..bs....as.....',
      '.#.#..t..#..#b.',
      '...a..#...b.s..',
      '.c..#...x...s..',
      '.b..s..t.####..',
      '..#.s..b....a..',
      '.1..a.#..s...2.',
      '...w..a..s..b..',
    ],
  },
  {
    name: 'Barrow bend', par: 78,
    map: [
      '...b..##....a..',
      '.sss...c.a..w..',
      '.#.x.bb#..ss#a.',
      '...#...t..s....',
      '.a.##.bab...#..',
      '..w...sss.b.#a.',
      '.>..a.........<',
      '.ss..b##.#..ss.',
      '.1a.#....#..a2.',
      '...b..a....b...',
    ],
  },
].map(({ name, par, map }) => {
  const cells = map.join('');
  const waves = ['a', 'b'].map(key => Array.from(cells, (c, i) => c === key ? i : -1).filter(i => i >= 0));
  return { name, par, cells, waves, spawns: [cells.indexOf('1'), cells.indexOf('2')] };
});
