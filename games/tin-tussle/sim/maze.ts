export interface Point {
  x: number;
  y: number;
}
export type Wall = [number, number, number, number];
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Maze {
  walls: Wall[];
  links: number[][];
  near: Box[][];
}

export const cols = 12, rows = 7, pitch = 72, left = 48, top = 72;
export const center = (n: number) => ({
  x: left + pitch * ((n % cols) + 0.5),
  y: top + pitch * (Math.floor(n / cols) + 0.5),
});
export const cell = (p: Point) => Math.floor((p.x - left) / pitch) + cols * Math.floor((p.y - top) / pitch);

/**
 * A seeded maze: a spanning tree of the cell grid, then walls thrown back in
 * as short cut-offs, with a permanent wall across the middle so neither toy
 * starts in the other's sights.
 */
export function maze(seed: number): Maze {
  const count = cols * rows;
  const links: number[][] = Array.from({ length: count }, () => []);
  const walls: Wall[] = [[0, 0, cols, 0], [0, rows, cols, rows], [0, 0, 0, rows], [cols, 0, cols, rows]];
  const sets = Array.from({ length: count }, (_, i) => i);
  const edges: { a: number; b: number; wall: Wall; weight: number }[] = [];
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const a = y * cols + x;
      if (x > 0) {
        const wall: Wall = [x, y, x, y + 1];
        if (y === 3 && x === 6) walls.push(wall);
        else edges.push({ a, b: a - 1, wall, weight: y === 3 && (x <= 3 || x >= 9) ? -1 : random() });
      }
      if (y > 0) edges.push({ a, b: a - cols, wall: [x, y, x + 1, y], weight: random() });
    }
  }
  for (const { a, b, wall } of edges.sort((one, two) => one.weight - two.weight)) {
    if (sets[a] === sets[b] && random() > 0.28) {
      walls.push(wall);
      continue;
    }
    links[a].push(b);
    links[b].push(a);
    const old = sets[b];
    if (old !== sets[a]) for (let i = 0; i < count; i++) if (sets[i] === old) sets[i] = sets[a];
  }
  dress(walls, links, seed);
  const near: Box[][] = Array.from({ length: count }, () => []);
  for (const [x, y, u, v] of walls) {
    const box = { left: left + x * pitch - 7, right: left + u * pitch + 7, top: top + y * pitch - 7, bottom: top + v * pitch + 7 };
    for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, v); j++) {
      for (let i = Math.max(0, x - 1); i <= Math.min(cols - 1, u); i++) near[j * cols + i].push(box);
    }
  }
  return { walls, links, near };
}

/** The two cells a wall stands between. */
function pair([x, y, u]: Wall): [number, number] {
  return x === u ? [y * cols + x - 1, y * cols + x] : [(y - 1) * cols + x, y * cols + x];
}

/** Is every cell still reachable with these walls? */
function joined(walls: Wall[], count: number) {
  const blocked = new Set<number>();
  for (const [x, y, u] of walls) {
    if (x === u) {
      if (x > 0 && x < cols && y < rows) blocked.add((y * cols + x - 1) * 2);
    } else if (y > 0 && y < rows && x < cols) {
      blocked.add(((y - 1) * cols + x) * 2 + 1);
    }
  }
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const at = queue.shift()!;
    const x = at % cols;
    const steps = [
      [x < cols - 1 ? at + 1 : -1, at * 2],
      [x > 0 ? at - 1 : -1, (at - 1) * 2],
      [at + cols < count ? at + cols : -1, at * 2 + 1],
      [at >= cols ? at - cols : -1, (at - cols) * 2 + 1],
    ];
    for (const [to, door] of steps) {
      if (to < 0 || seen.has(to) || blocked.has(door)) continue;
      seen.add(to);
      queue.push(to);
    }
  }
  return seen.size === count;
}

/**
 * Two hand-set plans mixed into the procedural boards: an open hall where the
 * corners matter less, and a tight board where the corridors double back. Both
 * are applied as wall edits and kept only if the board stays one piece.
 */
function dress(walls: Wall[], links: number[][], seed: number) {
  const plan = seed % 3;
  if (!plan) return;
  const loose = links.map((list) => list.length);
  const spare = walls.filter(([x, y, u]) => {
    if (!x || !y || u === cols) return false;
    const a = y * cols + (x === u ? x - 1 : x);
    const b = y * cols + (x === u ? x : x);
    return loose[a] > 1 && loose[b] > 1;
  });
  if (plan === 1) {
    for (let i = 0; i < Math.min(6, spare.length); i++) {
      const drop = spare[(i * 7 + seed) % spare.length];
      const at = walls.indexOf(drop);
      if (at < 0 || walls.indexOf(drop) !== walls.lastIndexOf(drop)) continue;
      walls.splice(at, 1);
      const [one, two] = pair(drop);
      if (!links[one].includes(two)) links[one].push(two);
      if (!links[two].includes(one)) links[two].push(one);
    }
    return;
  }
  for (let i = 0; i < 2; i++) {
    const x = 1 + ((seed >>> (i * 3)) % (cols - 2));
    const y = 1 + ((seed >>> (i * 2 + 1)) % (rows - 2));
    const wall: Wall = i % 2 ? [x, y, x, y + 1] : [x, y, x + 1, y];
    if (walls.some(([a, b, c, d]) => a === wall[0] && b === wall[1] && c === wall[2] && d === wall[3])) continue;
    const [one, two] = pair(wall);
    walls.push(wall);
    if (!joined(walls, cols * rows)) {
      walls.pop();
      continue;
    }
    links[one] = links[one].filter((cell) => cell !== two);
    links[two] = links[two].filter((cell) => cell !== one);
  }
}

/** Axis-separated move with a circle, optionally reflecting instead of stopping. */
export function move(m: Maze, p: Point, dx: number, dy: number, r: number, bounce = false) {
  const nearby = m.near[cell(p)];
  let hit = 0;
  let x = p.x + dx;
  for (const w of nearby) {
    if (p.y <= w.top - r || p.y >= w.bottom + r || x <= w.left - r || x >= w.right + r) continue;
    const edge = dx > 0 ? w.left - r : w.right + r;
    x = bounce ? 2 * edge - x : edge;
    hit |= 1;
  }
  let y = p.y + dy;
  for (const w of nearby) {
    if (x <= w.left - r || x >= w.right + r || y <= w.top - r || y >= w.bottom + r) continue;
    const edge = dy > 0 ? w.top - r : w.bottom + r;
    y = bounce ? 2 * edge - y : edge;
    hit |= 2;
  }
  p.x = x;
  p.y = y;
  return hit;
}
