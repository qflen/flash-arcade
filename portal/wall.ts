import type { Game } from '../net/client/game';
import { published, loadTiles } from './catalog';
import { art, base, element, keyboardNotice, mark, needsKeyboard } from './chrome';
import { counter, trackPresence } from './presence';

async function group(game: Game) {
  const module = await loadTiles(game.slug).catch(() => undefined);
  const box = element('section', 'group');
  box.setAttribute('aria-label', game.title);
  const meter = counter(game.slug);
  const tip = element('span', 'tip');
  const title = element('span');
  tip.ariaHidden = 'true';
  const readout = counter(game.slug);
  tip.append(title, readout);

  function link(id: string, name: string, params: Record<string, string> = {}) {
    const anchor = element('a', id === 'main' ? 'tile key' : 'tile');
    anchor.setAttribute('aria-label', name);
    const query = new URLSearchParams(params);
    query.delete('mode');
    query.delete('room');
    anchor.href = `${base}games/${game.slug}/${query.size ? `?${query}` : ''}`;
    anchor.append(module ? art(module, id) : game.title);
    anchor.onclick = event => {
      if (!needsKeyboard() || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      keyboardNotice(name);
    };
    function show() {
      title.textContent = name;
      const rect = anchor.getBoundingClientRect();
      const left = rect.left + (rect.width - tip.offsetWidth) / 2;
      const top = rect.bottom + tip.offsetHeight < innerHeight ? rect.bottom : rect.top - tip.offsetHeight;
      tip.style.left = `${Math.max(2, Math.min(innerWidth - tip.offsetWidth - 2, left))}px`;
      tip.style.top = `${Math.max(0, top)}px`;
      tip.classList.add('visible');
    }
    function hide() {
      tip.classList.remove('visible');
    }
    anchor.onfocus = show;
    anchor.onblur = hide;
    anchor.onmouseenter = show;
    anchor.onmouseleave = hide;
    box.append(anchor);
    return anchor;
  }
  const key = link('main', game.title);
  key.append(meter);
  const links = (module?.tiles ?? []).map(tile => link(tile.id, `${game.title}: ${tile.label}`, tile.params));
  box.append(tip);
  return { box, key, links };
}

type Group = Awaited<ReturnType<typeof group>>;

function arrange(wall: HTMLElement, groups: Group[]) {
  const pairs = Math.ceil(groups.length / 2);
  const cols = Math.max(3, Math.round(wall.clientWidth / 128));
  const pitch = wall.clientWidth / (cols * 2);
  const visibleBands = Math.min(pairs, 2);
  const compact = cols < 6;
  const side = compact ? 5 : Math.max(4, Math.round(innerHeight / (visibleBands * pitch)));
  const maxLinks = Math.max(...groups.map(group => group.links.length));
  const outer = !compact && maxLinks > 2 ? 1 : 0;
  const reserve = pairs === 1 ? 3 : 1;
  const rows = compact ? Math.max(side, Math.ceil((maxLinks + reserve + (cols - 1) ** 2) / cols))
    : Math.max(side, Math.ceil((maxLinks + reserve) / cols) + 2);
  const cell = Math.max(compact ? pitch : innerHeight / visibleBands / rows, 61);
  wall.style.setProperty('--cols', String(cols));
  wall.style.setProperty('--rows', String(rows));
  wall.style.setProperty('--cell', `${cell}px`);
  wall.style.setProperty('--hub', `${cell * rows / (pairs === 1 ? 2 : 1)}px`);
  groups.forEach(({ key, links }, i) => {
    const right = i % 2 === 1;
    const bottom = i >= 2;
    function place(tile: HTMLElement, x: number, y: number, w = 1, h = 1) {
      const column = right ? cols - x - w : x;
      const row = bottom ? rows - y - h : y;
      tile.style.gridArea = `${row + 1}/${column + 1}/span ${h}/span ${w}`;
    }
    const width = cols - outer - 1;
    const available = Math.floor((rows * cols - links.length - reserve) / width);
    const height = Math.min(available, compact ? width : rows - Number(links.length > 0));
    const top = compact && pairs === 1 ? Math.floor((rows - height) / 2) : rows - height;
    place(key, outer, top, width, height);
    const cells: { x: number; y: number; rank: number }[] = [];
    const centre = pairs === 1 ? (rows - 1) / 2 : rows - 1;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (x >= outer && x < cols - 1 && y >= top && y < top + height) continue;
        const distance = Math.abs(y - centre);
        if (x === cols - 1 && distance < reserve / 2) continue;
        let rank = (cols - 2 - x) * 2 + (top - 1 - y) * cols;
        if (x === cols - 1) rank = distance;
        if (x < outer) rank = y % 2 ? 2 + y : rows * cols + y;
        if (compact) rank = distance;
        cells.push({ x, y, rank });
      }
    }
    cells.sort((a, b) => a.rank - b.rank);
    links.forEach((link, n) => place(link, cells[n].x, cells[n].y));
  });
}

export async function showWall(root: HTMLElement) {
  const hub = element('div', 'hub');
  hub.append(mark(), counter(), element('span', '', 'players online'));
  root.append(hub);
  if (!published.length) {
    root.append(element('p', '', 'No games available yet.'));
  } else {
    const groups = await Promise.all(published.map(group));
    const wall = element('div', 'wall');
    wall.append(...groups.map(group => group.box), hub);
    root.append(wall);
    const layout = () => arrange(wall, groups);
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('scroll', () => wall.querySelector('.visible')?.classList.remove('visible'));
  }
  trackPresence(null);
}
