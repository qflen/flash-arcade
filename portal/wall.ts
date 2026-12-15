import type { Game } from '../net/client/game';
import { published, loadTiles, type GameTiles } from './catalog';
import { art, base, element, lastGame, mark, needsKeyboard, notice } from './chrome';
import { counter, trackPresence } from './presence';

/** A game's anchor is this many cells across, the base tile being one. */
const ANCHOR = 2;

/** Grid cells the logo plate covers in its corner; it is drawn over the wall, never over an icon. */
function plateCells(cols: number) {
  return cols < 9 ? 4 : 6;
}

export interface WallPlan {
  cell: number;
  cols: number;
  rows: number;
}

/**
 * Icon size and column count for `count` tiles in a `vw` x `vh` window.
 *
 * The wall is a fixed-width block of small equal icons packed edge to edge, so the cell shrinks
 * as tiles land and the block always fits the window instead of scrolling: the widest cell that
 * still fits both the width cap and the height budget wins.
 */
export function planWall(count: number, vw: number, vh: number): WallPlan {
  const narrow = vw < 700;
  const width = Math.min(vw - (narrow ? 12 : 32), vw >= 2400 ? 1520 : vw >= 1800 ? 1380 : 1160);
  const height = Math.max(narrow ? 260 : 300, vh - (narrow ? 132 : 168));
  const minCell = narrow ? 34 : 40;
  /* Period icons were small, but the wall ran down the page: take the tallest block of icons. */
  const maxCell = narrow ? 60 : 74;
  const minRows = narrow ? 4 : 4;
  let best: (WallPlan & { holes: number; height: number }) | undefined;
  let fewest: (WallPlan & { holes: number }) | undefined;
  for (let cell = maxCell; cell >= minCell; cell--) {
    const cols = Math.floor(width / cell);
    if (cols < 4) continue;
    const usable = count + plateCells(cols);
    const rows = Math.max(minRows, Math.ceil(usable / cols));
    if (rows * cell > height) continue;
    const holes = rows * cols - usable;
    if (!fewest || holes < fewest.holes) fewest = { cell, cols, rows, holes };
    if (holes > 4) continue;
    const tall = rows * cell;
    if (!best || tall > best.height || (tall === best.height && cell > best.cell)) {
      best = { cell, cols, rows, holes, height: tall };
    }
  }
  if (best) return { cell: best.cell, cols: best.cols, rows: best.rows };
  if (fewest) return { cell: fewest.cell, cols: fewest.cols, rows: fewest.rows };
  const cols = Math.max(4, Math.floor(width / minCell));
  return { cell: minCell, cols, rows: Math.max(minRows, Math.ceil((count + plateCells(cols)) / cols)) };
}

interface Group {
  game: Game;
  module?: GameTiles;
  tiles: readonly { id: string; label: string; params: Record<string, string> }[];
}

interface Entry {
  node: HTMLAnchorElement;
  group: Group;
  anchor: boolean;
  name: string;
  label: string;
}

/**
 * Seeds anchors across the wall at even intervals rather than at quadrant corners, so the grid
 * reads as one wall of icons with a few larger ones rather than four posters in four boxes.
 */
function anchorSeats(count: number, seats: number) {
  const out: number[] = [];
  for (let i = 0; i < seats; i++) out.push(Math.round((i * count) / seats) % count);
  return out;
}

function pack(entries: Entry[], plan: WallPlan, plate: { cols: number; rows: number }) {
  const { cols, rows } = plan;
  const total = cols * rows;
  const taken = new Uint8Array(total);
  const free = (row: number, col: number, size: number) => {
    if (row + size > rows || col + size > cols) return false;
    for (let dr = 0; dr < size; dr++) {
      for (let dc = 0; dc < size; dc++) if (taken[(row + dr) * cols + col + dc]) return false;
    }
    return true;
  };
  const take = (row: number, col: number, size: number) => {
    for (let dr = 0; dr < size; dr++) {
      for (let dc = 0; dc < size; dc++) taken[(row + dr) * cols + col + dc] = 1;
    }
  };
  const plateTop = rows - plate.rows;
  const plateLeft = cols - plate.cols;
  /* Nothing is drawn under the logo plate: those cells are the plate's, so the tip and the aria-hidden flags never disagree with what a player can see. */
  for (let row = plateTop; row < rows; row++) {
    for (let col = plateLeft; col < cols; col++) taken[row * cols + col] = 1;
  }
  /* Anchors never sit under the logo plate: the last-played ribbon and the counter must stay visible. */
  const underPlate = (row: number, col: number, size: number) => row + size > plateTop && col + size > plateLeft;
  const anchors = entries.filter((entry) => entry.anchor);
  const seatAt = anchorSeats(total, Math.max(1, anchors.length));
  const placed = new Map<Entry, { row: number; col: number; size: number }>();
  anchors.forEach((entry, index) => {
    const from = seatAt[index] ?? 0;
    let seat = -1;
    for (let pass = 0; pass < 2 && seat < 0; pass++) {
      for (let cell = pass ? 0 : from; cell < total; cell++) {
        if (underPlate(Math.floor(cell / cols), cell % cols, ANCHOR)) continue;
        if (free(Math.floor(cell / cols), cell % cols, ANCHOR)) {
          seat = cell;
          break;
        }
      }
    }
    if (seat < 0) return;
    const row = Math.floor(seat / cols);
    const col = seat % cols;
    take(row, col, ANCHOR);
    placed.set(entry, { row, col, size: ANCHOR });
  });
  for (const entry of entries) {
    if (entry.anchor && placed.has(entry)) continue;
    let seat = -1;
    for (let cell = 0; cell < total; cell++) {
      const row = Math.floor(cell / cols);
      const col = cell % cols;
      if (!taken[cell] && free(row, col, 1)) {
        seat = cell;
        break;
      }
    }
    if (seat < 0) break;
    taken[seat] = 1;
    placed.set(entry, { row: Math.floor(seat / cols), col: seat % cols, size: 1 });
  }
  return placed;
}

function initials(title: string) {
  return title
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function anchorOf(group: Group): Entry {
  const { game, module } = group;
  const anchor = element('a', 'tile key');
  anchor.setAttribute('aria-label', game.title);
  anchor.dataset.slug = game.slug;
  anchor.href = `${base}games/${game.slug}/`;
  if (module) anchor.append(art(module, 'main'));
  else anchor.append(element('span', 'initials', game.title));
  anchor.append(counter(game.slug));
  return { node: anchor, group, anchor: true, name: game.title, label: 'Anchor' };
}

function tileOf(group: Group, tile: { id: string; label: string; params: Record<string, string> }): Entry {
  const { game, module } = group;
  const anchor = element('a', 'tile');
  anchor.setAttribute('aria-label', `${game.title}: ${tile.label}`);
  anchor.dataset.slug = game.slug;
  const query = new URLSearchParams(tile.params);
  query.delete('mode');
  query.delete('room');
  anchor.href = `${base}games/${game.slug}/${query.size ? `?${query}` : ''}`;
  if (module) anchor.append(art(module, tile.id));
  else anchor.append(element('span', 'initials', initials(tile.label)));
  return { node: anchor, group, anchor: false, name: `${game.title}: ${tile.label}`, label: tile.label };
}

/**
 * Reading order for the wall: games take turns, one tile each, so neighbouring icons come from
 * different hands the way they do on a real portal; each game's anchor opens its quarter.
 */
function sequence(groups: Group[]) {
  const mixed: Entry[] = [];
  const longest = Math.max(0, ...groups.map((group) => group.tiles.length));
  for (let i = 0; i < longest; i++) {
    for (const group of groups) {
      const tile = group.tiles[i];
      if (tile) mixed.push(tileOf(group, tile));
    }
  }
  const per = Math.ceil(mixed.length / Math.max(1, groups.length));
  return groups.flatMap((group, index) => [anchorOf(group), ...mixed.slice(index * per, (index + 1) * per)]);
}

export async function showWall(root: HTMLElement) {
  if (!published.length) {
    root.append(element('p', '', 'No games available yet.'));
    trackPresence(null);
    return;
  }

  const groups: Group[] = await Promise.all(published.map(async (game) => {
    const module = await loadTiles(game.slug).catch(() => undefined);
    return { game, module, tiles: module?.tiles ?? [] };
  }));

  const entries = sequence(groups);
  const wall = element('div', 'wall');
  const hub = element('div', 'hub');
  hub.append(mark(), counter(), element('span', '', 'players online'));
  const tip = element('div', 'tip');
  tip.ariaHidden = 'true';
  wall.onkeydown = navigate;
  const footer = element('footer');
  const help = element('button', '', 'Keyboard help');
  help.onclick = () => notice('Keyboard help',
    'Use the arrow keys or Tab to move between games. Press Enter to open one. Home and End jump to the first and last.');
  footer.append(help);

  for (const entry of entries) {
    entry.node.onclick = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || !needsKeyboard()) return;
      event.preventDefault();
      notice(entry.name, 'This game needs a keyboard. Open it on a computer to play.');
    };
    const show = () => {
      tip.textContent = entry.name;
      const anchor = entry.node.getBoundingClientRect();
      const height = tip.offsetHeight;
      const top = anchor.bottom + height < innerHeight ? anchor.bottom + 2 : anchor.top - height - 2;
      const left = anchor.left + (anchor.width - tip.offsetWidth) / 2;
      tip.style.left = `${Math.max(2, Math.min(innerWidth - tip.offsetWidth - 2, left))}px`;
      tip.style.top = `${Math.max(0, top)}px`;
      tip.classList.add('visible');
    };
    entry.node.onmouseenter = show;
    entry.node.onfocus = show;
    entry.node.onmouseleave = () => tip.classList.remove('visible');
    entry.node.onblur = () => tip.classList.remove('visible');
  }

  wall.append(...entries.map((entry) => entry.node), hub);

  const layout = () => {
    const active = document.activeElement instanceof HTMLAnchorElement && wall.contains(document.activeElement)
      ? document.activeElement
      : null;
    const plan = planWall(entries.reduce((sum, entry) => sum + (entry.anchor ? ANCHOR * ANCHOR : 1), 0), innerWidth, innerHeight);
    const plate = plan.cols < 9 ? { cols: 2, rows: 2 } : { cols: 3, rows: 2 };
    wall.style.setProperty('--cell', `${plan.cell}px`);
    wall.style.setProperty('--cols', String(plan.cols));
    wall.style.setProperty('--plate-cols', String(plate.cols));
    wall.style.setProperty('--plate-rows', String(plate.rows));
    wall.dataset.cell = String(plan.cell);
    wall.dataset.cols = String(plan.cols);
    wall.style.setProperty('--rows', String(plan.rows));
    wall.dataset.rows = String(plan.rows);
    const seats = pack(entries, plan, plate);
    const ordered = [...entries].sort((a, b) => {
      const first = seats.get(a) ?? { row: 99, col: 99 };
      const second = seats.get(b) ?? { row: 99, col: 99 };
      return first.row - second.row || first.col - second.col;
    });
    for (const entry of ordered) {
      wall.append(entry.node);
      const seat = seats.get(entry);
      if (!seat) {
        entry.node.hidden = true;
        continue;
      }
      entry.node.hidden = false;
      entry.node.style.gridArea = `${seat.row + 1} / ${seat.col + 1}`
        + (seat.size > 1 ? ` / span ${seat.size} / span ${seat.size}` : '');
    }
    wall.append(hub);
    /* Reordering re-appends the links, which blurs the focused one: put focus back, or on the first reachable icon. */
    const plateRow = plan.rows - plate.rows;
    const plateCol = plan.cols - plate.cols;
    for (const entry of entries) {
      const seat = seats.get(entry);
      const covered = seat !== undefined
        && seat.row + seat.size > plateRow && seat.col + seat.size > plateCol;
      entry.node.tabIndex = covered ? -1 : 0;
      if (covered) entry.node.setAttribute('aria-hidden', 'true');
      else entry.node.removeAttribute('aria-hidden');
    }
    tip.classList.remove('visible');
    if (active) {
      const reachable = entries.some((entry) => entry.node === active && entry.node.tabIndex >= 0);
      const target = reachable ? active : entries.find((entry) => entry.node.tabIndex >= 0)?.node;
      if (target) {
        target.focus({ preventScroll: true });
        /* A pointer-focused icon comes back without its label; only keyboard focus keeps the tip. */
        if (!target.matches(':focus-visible')) tip.classList.remove('visible');
      }
    }
  };
  root.append(wall, tip, footer);

  layout();
  let frame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  });

  const updateRecent = () => {
    const recent = lastGame();
    for (const entry of entries) {
      if (!entry.anchor) continue;
      const fresh = entry.group.game.slug === recent;
      entry.node.classList.toggle('recent', fresh);
      if (fresh) entry.node.setAttribute('aria-description', 'Last played');
      else entry.node.removeAttribute('aria-description');
    }
  };
  updateRecent();
  window.addEventListener('pageshow', updateRecent);
  window.addEventListener('storage', updateRecent);

  trackPresence(null);
}

/** Arrow-key travel across the wall, one icon at a time, by nearest neighbour. */
export function navigate(event: KeyboardEvent) {
  const current = event.target;
  if (!(current instanceof HTMLAnchorElement) || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') {
    document.querySelector('.tip.visible')?.classList.remove('visible');
    return;
  }
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  event.preventDefault();
  const tiles = Array.from(document.querySelectorAll<HTMLAnchorElement>('.wall .tile:not([hidden])'))
    .filter((tile) => tile.tabIndex >= 0);
  if (event.key === 'Home' || event.key === 'End') {
    tiles[event.key === 'Home' ? 0 : tiles.length - 1]?.focus();
    return;
  }
  const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
  const from = current.getBoundingClientRect();
  let next: HTMLAnchorElement | undefined;
  let best = Infinity;
  for (const tile of tiles) {
    if (tile === current) continue;
    const to = tile.getBoundingClientRect();
    const distance = horizontal
      ? forward ? to.left - from.left : from.left - to.left
      : forward ? to.top - from.top : from.top - to.top;
    if (distance <= 0) continue;
    const offset = horizontal
      ? Math.abs(from.top + from.height / 2 - to.top - to.height / 2)
      : Math.abs(from.left + from.width / 2 - to.left - to.width / 2);
    if (distance + offset < best) {
      best = distance + offset;
      next = tile;
    }
  }
  next?.focus();
}
