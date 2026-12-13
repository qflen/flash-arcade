import { CATEGORIES, type BuildLogEntry, type GameEntry } from '@shared/types';
import { CATEGORY_IDS, categoryFromId, loadData, type Category, type PortalData } from './data';
import { SORT_MODES, playCount, recordPlay, saveSort, savedSort, type SortMode } from './plays';
import { CATEGORY_COLORS, fallbackTile, iconSvg } from './tile';
import logoUrl from './logo.svg';
import './style.css';

const data: PortalData = loadData();
const app = document.getElementById('app')!;

type Route = { page: 'home'; category: Category | null } | { page: 'about' };

function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'about') return { page: 'about' };
  if (parts[0] === 'category' && parts[1]) return { page: 'home', category: categoryFromId(parts[1]) };
  return { page: 'home', category: null };
}

const signHtml = (cls = 'sign') => `<a class="${cls}" href="#/" aria-label="Flash Arcade home"><img src="${logoUrl}" alt="Flash Arcade" width="392" height="242" /></a>`;

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function gameHref(slug: string): string {
  return `./${encodeURIComponent(slug)}/`;
}

function thumbHtml(game: GameEntry): string {
  const hash = data.thumbs.get(game.slug);
  if (hash === undefined) return fallbackTile(game.slug, game.title, game.category);
  const src = `./assets/thumbs/${encodeURIComponent(game.slug)}.png${hash ? `?v=${encodeURIComponent(hash)}` : ''}`;
  return `<img class="thumb" src="${src}" alt="" width="320" height="320" loading="lazy" decoding="async" />`;
}

function sortGames(games: GameEntry[], sort: SortMode): GameEntry[] {
  const indexed = games.map((g, i) => ({ g, i, plays: playCount(g.slug) }));
  if (sort === 'most-played') indexed.sort((a, b) => b.plays - a.plays || a.i - b.i);
  if (sort === 'a-z') indexed.sort((a, b) => a.g.title.localeCompare(b.g.title, 'en', { sensitivity: 'base' }));
  return indexed.map((x) => x.g);
}

function cardHtml(game: GameEntry, rank: number, sort: SortMode): string {
  const plays = playCount(game.slug);
  const colors = CATEGORY_COLORS[game.category] ?? CATEGORY_COLORS.Action;
  const badge = sort === 'most-played' && plays > 0 && rank < 3 ? `<span class="rank rank-${rank + 1}" aria-label="Rank ${rank + 1}">#${rank + 1}</span>` : '';
  return `<li class="card-wrap">
  <a class="card" href="${gameHref(game.slug)}" data-slug="${esc(game.slug)}" data-plays="${plays}" style="--cat: ${colors.hi}; --cat-lo: ${colors.lo}">
    <span class="thumb-frame">${thumbHtml(game)}</span>${badge}
    <span class="caption"><span class="card-title">${esc(game.title)}</span></span>
  </a>
</li>`;
}

/**
 * Icon size and column cap for the wall, from the total number of games: a few games make a
 * centred block of big icons, and the wall gets denser (smaller icons, more columns) as games land.
 */
export function wallSize(count: number): { tile: string; cols: number } {
  if (count <= 8) return { tile: 'clamp(96px, 9.5vw, 184px)', cols: 4 };
  if (count <= 18) return { tile: 'clamp(80px, 7vw, 136px)', cols: 6 };
  if (count <= 40) return { tile: 'clamp(66px, 5.4vw, 104px)', cols: 10 };
  return { tile: 'clamp(52px, 3.9vw, 80px)', cols: 99 };
}

function renderHome(category: Category | null): void {
  const sort = savedSort();
  const counts = new Map<Category, number>(CATEGORIES.map((c) => [c, data.games.filter((g) => g.category === c).length]));
  const tabs = [
    `<a class="tab${category ? '' : ' active'}" href="#/" data-category="all"${category ? '' : ' aria-current="page"'}>${iconSvg('All', 'icon icon-sm')}<span>All games</span><span class="count">${data.games.length}</span></a>`,
    ...CATEGORIES.map((c) => {
      const active = c === category;
      return `<a class="tab${active ? ' active' : ''}" href="#/category/${CATEGORY_IDS[c]}" data-category="${CATEGORY_IDS[c]}" style="--cat: ${CATEGORY_COLORS[c].hi}; --cat-lo: ${CATEGORY_COLORS[c].lo}"${active ? ' aria-current="page"' : ''}>${iconSvg(c, 'icon icon-sm')}<span>${esc(c)}</span><span class="count">${counts.get(c)}</span></a>`;
    }),
  ].join('');
  const visible = sortGames(category ? data.games.filter((g) => g.category === category) : data.games, sort);

  let grid: string;
  if (data.games.length === 0) {
    grid = `<div class="empty" data-empty="all">
      <ul class="grid ghost-grid" aria-hidden="true">${'<li class="ghost"><span></span></li>'.repeat(8)}</ul>
      <p class="empty-title">No games yet.</p>
      <p>Each game appears here when it lands. The <a href="#/about">About page</a> shows how they are being built.</p>
    </div>`;
  } else if (visible.length === 0) {
    grid = `<div class="empty" data-empty="category"><p class="empty-title">No ${esc(category)} games yet.</p><p><a href="#/">Show all games</a></p></div>`;
  } else {
    grid = `<ul class="grid" id="game-grid">${visible.map((g, i) => cardHtml(g, i, sort)).join('')}</ul>`;
  }

  const wall = wallSize(data.games.length);
  app.innerHTML = `
  <div class="home" style="--tile: ${wall.tile}; --cols: ${wall.cols}">
    <div class="toolbar">
      <nav class="tabs" aria-label="Categories">${tabs}</nav>
      <label class="sort"><span>Sort</span>
        <select id="sort">${SORT_MODES.map((m) => `<option value="${m.id}"${m.id === sort ? ' selected' : ''}>${m.label}</option>`).join('')}</select>
      </label>
    </div>
    <section class="hero home-hero visually-hidden">
      <h1>${category ? `${esc(category)} games` : 'Free games'}</h1>
    </section>
    <div class="stage">
      ${grid}
      ${signHtml()}
    </div>
  </div>`;

  app.querySelector<HTMLSelectElement>('#sort')!.addEventListener('change', (e) => {
    saveSort((e.target as HTMLSelectElement).value as SortMode);
    renderHome(category);
    app.querySelector<HTMLSelectElement>('#sort')?.focus();
  });
}

function formatMinutes(min: number): string {
  if (!Number.isFinite(min) || min < 0) return 'n/a';
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

function prLabel(url: string): string {
  const n = /\/pull\/(\d+)$/.exec(url)?.[1];
  return n ? `flash-arcade#${n}` : 'Pull request';
}

function safeUrl(url: string): string | null {
  return /^https:\/\/github\.com\//.test(url) ? url : null;
}

function logEntryHtml(entry: BuildLogEntry): string {
  const game = data.games.find((g) => g.slug === entry.slug);
  const color = game ? CATEGORY_COLORS[game.category]?.hi : '#ffd23f';
  const pr = safeUrl(entry.prUrl);
  const title = game
    ? `<a href="${gameHref(game.slug)}">${esc(entry.title || game.title)}</a>`
    : esc(entry.title || entry.slug);
  return `<article class="log-entry" data-slug="${esc(entry.slug)}" style="--cat: ${color}">
    <header>
      <h3>${title}</h3>
      ${game ? `<span class="cat-chip">${iconSvg(game.category, 'icon icon-sm')}${esc(game.category)}</span>` : entry.slug === 'portal' ? '<span class="cat-chip">This portal</span>' : entry.slug === 'scaffold' ? '<span class="cat-chip">Scaffold</span>' : entry.slug.startsWith('art-round') ? '<span class="cat-chip">Art overhaul</span>' : ''}
    </header>
    <dl class="facts">
      <div><dt>Wall-clock</dt><dd data-field="wallClock">${formatMinutes(entry.wallClockMinutes)}</dd></div>
      <div><dt>Human interventions</dt><dd data-field="interventions">${Number.isInteger(entry.humanInterventions) ? entry.humanInterventions : 'n/a'}</dd></div>
      <div><dt>Model</dt><dd data-field="model"><code>${esc(entry.model)}</code></dd></div>
      <div><dt>Pull request</dt><dd data-field="pr">${pr ? `<a href="${esc(pr)}" rel="noopener">${esc(prLabel(pr))}</a>` : 'not opened yet'}</dd></div>
    </dl>
    <details class="prompt">
      <summary>Prompt</summary>
      <pre data-field="prompt">${esc(entry.prompt)}</pre>
    </details>
  </article>`;
}

function renderAbout(): void {
  const log = data.buildLog;
  const totalMinutes = log.reduce((s, e) => s + (Number.isFinite(e.wallClockMinutes) ? e.wallClockMinutes : 0), 0);
  const interventions = log.reduce((s, e) => s + (Number.isInteger(e.humanInterventions) ? e.humanInterventions : 0), 0);
  const models = [...new Set(log.map((e) => e.model).filter(Boolean))];
  const pending = data.games.filter((g) => !log.some((e) => e.slug === g.slug));

  app.innerHTML = `
  <div class="about">
  <div class="about-head">${signHtml()}</div>
  <div class="panel">
  <section class="hero about-hero">
    <h1>About Flash Arcade</h1>
    <p>
      A tribute to the free game portals of 2010, rebuilt with today's browser: every game is original, drawn in
      code with Canvas 2D and voiced with WebAudio, with no plugins and no external assets.
    </p>
    <p>
      Each game was built by its own AI agent thread working in parallel, from a single written prompt.
      Below is the build log for every piece: the exact prompt, how long the thread ran, how often a human had to
      step in, which model did the work, and the pull request where you can read every line it wrote.
    </p>
    <p>
      After launch, the art did not hold up: the person who commissioned the arcade called it AI slop, twice. The art and menus of
      every game and the front page were then redrawn over three more rounds. Those rounds are logged at the end,
      with the person's own words as their prompt; the games' rules and levels are still the ones that launched.
    </p>
  </section>
  <section class="stats" aria-label="Build totals">
    <div class="stat"><span class="stat-value" data-stat="entries">${log.length}</span><span class="stat-label">${log.length === 1 ? 'build logged' : 'builds logged'}</span></div>
    <div class="stat"><span class="stat-value" data-stat="minutes">${formatMinutes(totalMinutes)}</span><span class="stat-label">total logged wall-clock</span></div>
    <div class="stat"><span class="stat-value" data-stat="interventions">${interventions}</span><span class="stat-label">human interventions</span></div>
    <div class="stat"><span class="stat-value" data-stat="models">${models.length}</span><span class="stat-label">${models.length === 1 ? 'model' : 'models'}</span></div>
  </section>
  <section class="build-log" aria-label="Build log">
    <h2>Build log</h2>
    ${log.length
      ? `<div class="log-list" id="build-log">${log.map(logEntryHtml).join('')}</div>`
      : '<p class="empty" data-empty="log">No builds logged yet. Each game adds its entry to the log when its pull request lands, so check back soon.</p>'}
    ${pending.length
      ? `<p class="pending" data-pending>Build log pending for: ${pending.map((g) => `<a href="${gameHref(g.slug)}">${esc(g.title)}</a>`).join(', ')}.</p>`
      : ''}
  </section>
  <section class="fine-print">
    <h2>How the numbers are counted</h2>
    <ul>
      <li><strong>Wall-clock</strong>: for a launch build, minutes from the moment the thread was created to the moment its pull request was merged, so it includes review rounds, CI and rebases after sibling games merged. For an art-overhaul round, minutes from its first thread being created to its last pull request merging (round 2: to the moment it was stopped); round 3 includes about 17 hours of waiting overnight for approval. The launch threads ran in parallel, so the total above is summed time, not elapsed time.</li>
      <li><strong>Human interventions</strong>: for a launch build, messages a person sent into that thread; the coordinating agent does not count. For an art-overhaul round, the messages the person sent to the coordinating agent that started, redirected or approved the round. No person sent a message into any build thread.</li>
      <li><strong>Plays</strong> on the front page are counted in this browser's local storage only. Nothing is sent anywhere.</li>
    </ul>
  </section>
  </div>
  </div>`;
}

function render(): void {
  const route = parseRoute(location.hash);
  document.querySelectorAll<HTMLAnchorElement>('[data-nav]').forEach((a) => {
    const active = a.dataset.nav === route.page;
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (route.page === 'about') {
    document.title = 'About Flash Arcade';
    renderAbout();
  } else {
    document.title = route.category ? `${route.category} games, Flash Arcade` : 'Flash Arcade: free original browser games';
    renderHome(route.category);
  }
  document.body.dataset.page = route.page;
}

function onLaunch(e: MouseEvent): void {
  if (e.type === 'auxclick' && e.button !== 1) return;
  const card = (e.target as Element | null)?.closest<HTMLAnchorElement>('a.card[data-slug]');
  if (card?.dataset.slug) recordPlay(card.dataset.slug);
}

app.addEventListener('click', onLaunch);
app.addEventListener('auxclick', onLaunch);
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) render();
});
render();


