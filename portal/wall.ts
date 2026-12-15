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
      tip.style.left = '0px';
      tip.style.top = '0px';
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
  const a = wide ? 4 : 2;
  const most = Math.max(0, ...groups.map(group => group.links.length));
  const half = Math.min(wide ? 6 : 4, Math.max(a + 1, Math.ceil(Math.sqrt(a * a + most))));
  const cols = half * 2;
  const rows = half * 2;
  const room = Math.floor((innerHeight - 70) / rows);
  const cell = Math.max(wide ? 40 : 34, Math.min(wide && viewport >= 2400 && innerHeight >= 1100 ? 80 : 64,
    room, (viewport - 12) / cols));
  const hubX = half - 1;
  const hubY = half - 1;
  wall.style.setProperty('--cols', String(cols));
  wall.style.setProperty('--rows', String(rows));
  wall.style.setProperty('--cell', `${cell}px`);
  wall.style.setProperty('--hub-w', `${cell * 2 - 6}px`);
  const hub = wall.querySelector<HTMLElement>('.hub');
  if (hub) hub.style.gridArea = `${hubY + 1}/${hubX + 1}/span 2/span 2`;

  groups.forEach(({ key, links }, i) => {
    const right = i % 2 === 1;
    const bottom = i >= 2;
    const x0 = right ? cols - half : 0;
    const y0 = bottom ? rows - half : 0;
    const size = Math.min(half - 1, links.length ? a : half - 1);
    const ax = right ? cols - size : 0;
    const ay = bottom ? rows - size : 0;
    key.style.gridArea = `${ay + 1}/${ax + 1}/span ${size}/span ${size}`;
    const slots: { x: number; y: number; gap: number }[] = [];
    for (let y = y0; y < y0 + half; y++) {
      for (let x = x0; x < x0 + half; x++) {
        if (x >= ax && x < ax + size && y >= ay && y < ay + size) continue;
        if (x >= hubX && x < hubX + 2 && y >= hubY && y < hubY + 2) continue;
        const dx = Math.max(0, ax - x, x - ax - size + 1);
        const dy = Math.max(0, ay - y, y - ay - size + 1);
        const cx = ax + (size - 1) / 2;
        const cy = ay + (size - 1) / 2;
        const turn = (Math.atan2(y - cy, x - cx) + Math.PI * 2.5) % (Math.PI * 2);
        slots.push({ x, y, gap: Math.max(dx, dy) * 10 + turn });
      }
    }
    slots.sort((p, q) => p.gap - q.gap || p.y - q.y || p.x - q.x);
    links.slice(0, slots.length).forEach((link, n) => {
      link.style.gridArea = `${slots[n].y + 1}/${slots[n].x + 1}`;
    });
    for (const extra of links.slice(slots.length)) extra.remove();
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
