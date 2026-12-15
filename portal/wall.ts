import type { Game } from '../net/client/game';
import { published, loadTiles } from './catalog';
import { art, base, element, lastGame, mark, needsKeyboard, notice } from './chrome';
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
      notice(name, 'This game needs a keyboard.');
    };
    function show() {
      title.textContent = anchor.classList.contains('recent') ? `${name} · Last played` : name;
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
    anchor.onmouseleave = () => {
      if (!anchor.matches(':focus-visible')) hide();
    };
    box.append(anchor);
    return anchor;
  }
  const key = link('main', game.title);
  key.append(meter);
  const links = (module?.tiles ?? []).map(tile => link(tile.id, `${game.title}: ${tile.label}`, tile.params));
  box.append(tip);
  return { box, key, links, slug: game.slug };
}

type Group = Awaited<ReturnType<typeof group>>;

function navigate(event: KeyboardEvent) {
  const current = event.target;
  if (!(current instanceof HTMLAnchorElement) || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') {
    current.closest('.group')?.querySelector('.visible')?.classList.remove('visible');
    return;
  }
  const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (!keys.includes(event.key)) return;
  event.preventDefault();
  const tiles = document.querySelectorAll<HTMLAnchorElement>('.tile');
  if (event.key === 'Home' || event.key === 'End') {
    tiles[event.key === 'Home' ? 0 : tiles.length - 1].focus();
    return;
  }
  const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
  const from = current.getBoundingClientRect();
  let next: HTMLAnchorElement | undefined;
  let best = Infinity;
  for (const tile of tiles) {
    const to = tile.getBoundingClientRect();
    const dx = forward ? to.left - from.right : from.left - to.right;
    const dy = forward ? to.top - from.bottom : from.top - to.bottom;
    const distance = horizontal ? dx : dy;
    if (distance < 0) continue;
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

function arrange(wall: HTMLElement, groups: Group[]) {
  const pairs = Math.ceil(groups.length / 2);
  const viewport = document.documentElement.clientWidth;
  const cols = Math.min(8, Math.max(3, Math.floor(viewport / 128)));
  const large = viewport >= 2400 && innerHeight >= 1100;
  const cell = large ? 80 : Math.min(64, viewport / (2 * cols));
  const compact = cols < 6;
  const width = Math.min(5, cols - 1);
  const height = Math.min(4, width);
  const outer = cols - width - 1;
  const maxLinks = Math.max(...groups.map(group => group.links.length));
  const reserve = pairs === 1 ? 3 : 1;
  const rows = Math.max(pairs === 1 ? 6 : 5, Math.ceil((maxLinks + reserve + width * height) / cols));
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
    const top = pairs === 1 ? Math.floor((rows - height) / 2) : rows - height;
    place(key, outer, top, width, height);
    const cells: { x: number; y: number; rank: number }[] = [];
    const centre = pairs === 1 ? (rows - 1) / 2 : rows - 1;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (x >= outer && x < cols - 1 && y >= top && y < top + height) continue;
        const distance = Math.abs(y - centre);
        if (x === cols - 1 && distance < reserve / 2) continue;
        const edge = Math.min(Math.abs(top - 1 - y), Math.abs(top + height - y));
        let rank = (cols - 2 - x) * 2 + edge * cols;
        if (x === cols - 1) rank = distance - 1;
        if (x < outer) rank = (outer - x) / 5 + Math.abs(y - top - 1) * 3;
        if (compact) rank = distance + (cols - 1 - x) / cols;
        cells.push({ x, y, rank });
      }
    }
    const chosen = cells.sort((a, b) => a.rank - b.rank).slice(0, links.length);
    chosen.sort((a, b) => (bottom ? b.y - a.y : a.y - b.y) || (right ? b.x - a.x : a.x - b.x));
    links.forEach((link, n) => place(link, chosen[n].x, chosen[n].y));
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
    wall.onkeydown = navigate;
    wall.append(...groups.map(group => group.box), hub);
    root.append(wall);
    const footer = element('footer');
    const help = element('button', '', 'Keyboard help');
    help.onclick = () => notice('Keyboard help',
      'Use the arrow keys or Tab to move between tiles. Press Enter to open one. Home and End jump to the first and last tiles.');
    footer.append(help);
    root.append(footer);
    const updateRecent = () => {
      const recent = lastGame();
      for (const { key, slug } of groups) {
        key.classList.toggle('recent', slug === recent);
        if (slug === recent) key.setAttribute('aria-description', 'Last played');
        else key.removeAttribute('aria-description');
      }
    };
    updateRecent();
    window.addEventListener('pageshow', updateRecent);
    window.addEventListener('storage', updateRecent);
    const layout = () => arrange(wall, groups);
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('scroll', () => wall.querySelector('.visible')?.classList.remove('visible'));
  }
  trackPresence(null);
}
