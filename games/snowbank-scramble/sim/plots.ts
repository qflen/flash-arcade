export const cols = 15, rows = 10;

export const worlds = [
  { name: 'First frost', blurb: 'The beds are still hard' },
  { name: 'Glass alley', blurb: 'Greenhouses and broken panes' },
  { name: 'Thistle run', blurb: 'The far end, where the cold gets in' },
];

type Plot = { name: string; world: number; par: number; map: string[] };

const authored: Plot[] = [
  {
    name: 'First frost', world: 0, par: 118,
    map: [
      '.......>.......',
      '..t..#...#..t..',
      '..#.......#....',
      '..s.#.....#.s..',
      '..s..#...#..s..',
      '..c........c...',
      '.##........##..',
      '...#w..#..w#...',
      '.1.....s.....2.',
      '...............',
    ],
  },
  {
    name: 'Hard ground', world: 0, par: 100,
    map: [
      '...b..##.......',
      '.sss...c...w...',
      '.#.t.bb#..ss#..',
      '...#...t..s....',
      '..##...#.....#.',
      '..w...sss...##.',
      '.>....x........',
      '.ss..b##.#..ss.',
      '.1...s....s..2.',
      '....#..t..#....',
    ],
  },
  {
    name: 'Long beds', world: 0, par: 128,
    map: [
      'a..#..b..#.....',
      '.t.s.##..s..tc.',
      '..bs....as.....',
      '.#.#..t..#..#..',
      '...#..#...#.s..',
      '.c..#...>...s..',
      '.b..s..t..##...',
      '..#.s..b.......',
      '.1..a.#..s...2.',
      '...w..a..s..b..',
    ],
  },
  {
    name: 'Two lanes', world: 0, par: 152,
    map: [
      '....b...a...b..',
      '.s.s.ssss.s.s..',
      '.1.s.a..a.s..2.',
      '.s.sss.sss.ss..',
      '...b...x...b...',
      '.sss.ssss.sss..',
      '..a...b.b...a..',
      '.s.##....##.s..',
      '...a..bb..a....',
      '..w....b....t..',
    ],
  },
  {
    name: 'Frozen puddles', world: 0, par: 144,
    map: [
      '..t..b..#......',
      '.ss.ss.s..s.ss.',
      '..b..a...c...b.',
      '.#.sss.##.sss..',
      '.>...b....a....',
      '.ss..#.b..#.ss.',
      '..a..s....s..a.',
      '.#..s..x..s..#.',
      '.1..a......a.2.',
      '.....b..a.b....',
    ],
  },
  {
    name: 'The north wall', world: 0, par: 136,
    map: [
      '###############',
      '.a.b.a.b.a.b.a.',
      '.s.s.s.s.s.s.s.',
      '..t..c..w..t...',
      '.1...........2.',
      '.s.sss.sss.ss..',
      '..b...a...b....',
      '.#.##..#.##.#..',
      '...a..bb..a....',
      '..x....>....c..',
    ],
  },
  {
    name: 'Sleet', world: 0, par: 152,
    map: [
      '..b..a..b..a...',
      '.ssss.ssss.ss..',
      '..#..b..a..#...',
      '.t...ss.....t..',
      '..a..b..c..a...',
      '.sssss.sssss...',
      '.1...b.a...>.2.',
      '..x...s...s....',
      '...a..b.a..b...',
      '..w....t....w..',
    ],
  },
  {
    name: 'Last of the crop', world: 0, par: 224,
    map: [
      '.a.b.c.a.b.c.a.',
      '.s.s.s.s.s.s.s.',
      '.##.##.##.##.##',
      '..b..a..b..a...',
      '.1...>....<..2.',
      '..ss..x..ss....',
      '..a..b..a..b...',
      '.##.##.##.##.##',
      '.s.s.s.s.s.s.s.',
      '..b.a..b.a..b..',
    ],
  },
  {
    name: 'Glasshouse', world: 1, par: 88,
    map: [
      'c..c.....c..c..',
      '.ss.ssss.ss.ss.',
      '..a...c...a....',
      '.##.ssss.ss.##.',
      '.1....b..g...2.',
      '..ss..a..ss....',
      '.c..##..#..c...',
      '..b..ss..b.....',
      '.##..a....##...',
      '...x....>......',
    ],
  },
  {
    name: 'Broken panes', world: 1, par: 190,
    map: [
      '..c...a...c....',
      '.ssss.ss.sss...',
      '.#..b..g..b..#.',
      '.s..ssss.ss...s',
      '..a..c..c..a...',
      '.1...ss..ss..2.',
      '..b..a..b......',
      '.#.sss#sss.##..',
      '...a..g..a.....',
      '..w....x....t..',
    ],
  },
  {
    name: 'Cold frame', world: 1, par: 230,
    map: [
      '.a..b..c..b..a.',
      '.s.s.ssss.s.s..',
      '...c..a..c.....',
      '.ss.##..##.ss..',
      '.1...g....b..2.',
      '..a..ssss..a...',
      '.b..x....x..b..',
      '..ss..cc..ss...',
      '...a..b..a.....',
      '.t....w....t...',
    ],
  },
  {
    name: 'Potting shed', world: 1, par: 188,
    map: [
      '..b.a..b..a.b..',
      '.#.##.#.##.#.#.',
      '..a..c..c..a...',
      '.s.ssssssss.s..',
      '.1..g....g...2.',
      '..b..ssss..b...',
      '.#.##.##.##.#..',
      '..a..b..a..a...',
      '.ss..x..x..ss..',
      '...t..w..t.....',
    ],
  },
  {
    name: 'Frost crack', world: 1, par: 146,
    map: [
      '.a.b..c..b..a..',
      '.s.s.ssss.s.s..',
      '..##..a..##....',
      '.1..g....g...2.',
      '..a..ssss..a...',
      '.#.##....##.#..',
      '..b..x..x..b...',
      '.s.s.ssss.s.s..',
      '...a..b..a.....',
      '..t....w....t..',
    ],
  },
  {
    name: 'Sweeping cold', world: 1, par: 142,
    map: [
      'c.b.a.b.a.b.a.c',
      '.s.s.s.s.s.s.s.',
      '..g...a...g....',
      '.#..#..#..#..#.',
      '.1..b....b...2.',
      '..ssss.ssss....',
      '..a..x..x..a...',
      '.#..#.##.#..#..',
      '...b..a..b.....',
      '.w....t....w...',
    ],
  },
  {
    name: 'Deep glass', world: 1, par: 130,
    map: [
      '..a..b..c..a..b',
      '.sss.sss.sss.s.',
      '.#..g...g...#..',
      '.1..sssssss..2.',
      '..b..a...a..b..',
      '.##.x.##.x.##..',
      '..a..b..a..b...',
      '.ss.sssss.ss...',
      '...c..a..c.....',
      '..w....t....w..',
    ],
  },
  {
    name: 'Night shift', world: 1, par: 116,
    map: [
      '.b.a.c.b.a.c.b.',
      '.s.s.s.s.s.s.s.',
      '..g..b..g...b..',
      '.1...x....x..2.',
      '..a..ssss..a...',
      '.#.##.##.##.#..',
      '..b..a..b..a...',
      '.sssss.sssss...',
      '...c..w..c.....',
      '..t....t....x..',
    ],
  },
  {
    name: 'Thistle gate', world: 2, par: 164,
    map: [
      '..b..a..b..a...',
      '.s.ss.ss.ss.s..',
      '..#..g..g..#...',
      '.1...ssss...2..',
      '..a..b..a..b...',
      '.sss.x..x.sss..',
      '..c..a..c..a...',
      '.#..ssssss..#..',
      '...b..a..b.....',
      '..w....t....w..',
    ],
  },
  {
    name: 'Wire and bone', world: 2, par: 170,
    map: [
      '.a..b..a..b..a.',
      '.s.s.ss.ss.s.s.',
      '..g..c..c..g...',
      '.#.##..##.##.#.',
      '.1..b....b...2.',
      '..sss.ssss.ss..',
      '..a..x..x..a...',
      '.###..##..###..',
      '...b..a..b.....',
      '..t....w....c..',
    ],
  },
  {
    name: 'Hollow rows', world: 2, par: 134,
    map: [
      '..c.b.a.b.c....',
      '.s.s.s.s.s.s.s.',
      '..g..a..g..a...',
      '.1..sssssss..2.',
      '..b..x..x..b...',
      '.#.##.##.##.#..',
      '..a..b..a..a...',
      '.ss.ssss.ss....',
      '...c..b..c.....',
      '..w....t....w..',
    ],
  },
  {
    name: 'Lantern row', world: 2, par: 172,
    map: [
      '.b.a.c.b.a.c.b.',
      '.s.s.s.s.s.s.s.',
      '..x..g.....x...',
      '..1.ssssss..2..',
      '..a..b..a..b...',
      '.sss.ssss.sss..',
      '.....x..x......',
      '.#.##.##.##.#..',
      '...b..a..b.....',
      '..w....t....c..',
    ],
  },
  {
    name: 'Cold store', world: 2, par: 122,
    map: [
      '..a..b..a..b..c',
      '.ss.sss.sss.ss.',
      '.#..g..x..g..#.',
      '.1..sssssss..2.',
      '..b..a..b..a...',
      '.###..##..###..',
      '..a..x..x..a...',
      '.ss.ssssss.ss..',
      '...c..b..c.....',
      '..t....w....t..',
    ],
  },
  {
    name: 'Frostbite', world: 2, par: 142,
    map: [
      'c.b.a.b.a.b.a.c',
      '.s.s.s.s.s.s.s.',
      '..g..x.....g...',
      '.1..sssssss..2.',
      '..a..b..a..b...',
      '.#.##.##.##.#..',
      '..x.....x......',
      '.ss.sssss.ss...',
      '...b..a..b.....',
      '..w....t....w..',
    ],
  },
  {
    name: 'The far beds', world: 2, par: 166,
    map: [
      '.a.b.a.b.a.b.a.',
      '.s.s.s.s.s.s.s.',
      '..g..x.....x...',
      '.1..sssssss..2.',
      '..b..a..b..a...',
      '.sss.ssss.sss..',
      '..x..g.....g...',
      '.#.##.##.##.#..',
      '...a..b..a.....',
      '..c....w....c..',
    ],
  },
  {
    name: 'Last light', world: 2, par: 246,
    map: [
      '.b.a.c.b.a.c.b.',
      '.s.s.s.s.s.s.s.',
      '..x..g.....g...',
      '..1.ssssss..2..',
      '..a..b..a..b...',
      '.#.##.##.##.#..',
      '..g..x.....g...',
      '.sss.ssss.sss..',
      '...c..a..c.....',
      '..w....t....w..',
    ],
  },
]

const open = (c: string) => !'#tcw'.includes(c);

function reachable(cells: string, from: number) {
  const seen = new Set<number>([from]);
  const queue = [from];
  while (queue.length) {
    const i = queue.pop()!;
    const x = i % cols, y = Math.floor(i / cols);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const j = nx + ny * cols;
      if (seen.has(j) || !open(cells[j])) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return seen;
}

function scatter(cells: string, spawns: number[], seed: number) {
  const walk = reachable(cells, spawns[0]);
  for (const s of spawns.slice(1)) if (!walk.has(s)) throw new Error('Unreachable spawn');
  const candidates = [...walk].filter(i => open(cells[i]) && !spawns.includes(i));
  let state = seed;
  const roll = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const washed = candidates.filter(i => {
    const x = i % cols, y = Math.floor(i / cols);
    return spawns.every(s => Math.abs((s % cols) - x) + Math.abs(Math.floor(s / cols) - y) > 2);
  });
  const pool = washed.length > 12 ? washed : candidates;
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

export const plots = authored.map(({ name, world, par, map }, index) => {
  const cells = map.join('');
  const spawns = [cells.indexOf('1'), cells.indexOf('2')];
  const pool = scatter(cells, spawns, 977 + index * 613);
  const count = 10 + Math.min(4, Math.floor(index / 6));
  const chosen = pool.slice(0, count);
  const mid = Math.ceil(count / 2);
  const waves = [chosen.slice(0, mid), chosen.slice(mid)];
  const pests = [...cells].flatMap((c, i) => ('<>xg'.includes(c) ? [{ kind: c, at: i }] : []));
  return { name, world, par, cells, waves, spawns, pests };
});
