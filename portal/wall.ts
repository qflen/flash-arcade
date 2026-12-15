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
  const viewport = document.documentElement.clientWidth;
  const wide = viewport >= 1000;
  const links = groups.reduce((sum, group) => sum + group.links.length, 0);
  const a = wide ? 5 : 3;
  const cols = 2 * a + 2;
  const rows = Math.max(2 * a + 2, Math.ceil((4 * a * a + 4 + links) / cols));
  const room = Math.floor((innerHeight - 70) / rows);
  const cell = Math.max(40, Math.min(wide && viewport >= 2400 && innerHeight >= 1100 ? 80 : 64,
    room, (viewport - 12) / cols));
  const hubX = (cols - 2) / 2;
  const hubY = Math.floor((rows - 2) / 2);
  wall.style.setProperty('--cols', String(cols));
  wall.style.setProperty('--rows', String(rows));
  wall.style.setProperty('--cell', `${cell}px`);
  wall.style.setProperty('--hub-w', `${cell * 2 - 6}px`);
  const hub = wall.querySelector<HTMLElement>('.hub');
  if (hub) hub.style.gridArea = `${hubY + 1}/${hubX + 1}/span 2/span 2`;

  const taken = new Set<string>();
  const keep = (x: number, y: number) => taken.add(`${x}:${y}`);
  const free = (x: number, y: number) => !taken.has(`${x}:${y}`);
  const corner = (i: number) => ({ x: i % 2 ? cols - a : 0, y: i >= 2 ? rows - a : 0 });

  groups.forEach(({ key }, i) => {
    const { x, y } = corner(i);
    key.style.gridArea = `${y + 1}/${x + 1}/span ${a}/span ${a}`;
    for (let dy = 0; dy < a; dy++) for (let dx = 0; dx < a; dx++) keep(x + dx, y + dy);
  });
  keep(hubX, hubY);
  keep(hubX + 1, hubY);
  keep(hubX, hubY + 1);
  keep(hubX + 1, hubY + 1);

  const pending = groups.map((group, i) => ({ i, cells: [...group.links], at: 0 }));
  for (;;) {
    let best: { x: number; y: number; group: number; cost: number } | undefined;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!free(x, y)) continue;
        for (const item of pending) {
          if (item.at >= item.cells.length) continue;
          const { x: ax, y: ay } = corner(item.i);
          const gap = Math.max(0, ax - x, x - ax - a + 1) + Math.max(0, ay - y, y - ay - a + 1);
          const cost = gap * 100 + item.i;
          if (!best || cost < best.cost) best = { x, y, group: item.i, cost };
        }
      }
    }
    if (!best) break;
    const item = pending[best.group];
    keep(best.x, best.y);
    (item.cells[item.at++] as HTMLElement).style.gridArea = `${best.y + 1}/${best.x + 1}`;
  }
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
