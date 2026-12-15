import { launchFrom, type Game } from '../net/client/game';
import { loadGame, loadTiles, published, type GameTiles } from './catalog';
import { art, base, element, mark, needsKeyboard } from './chrome';
import { counter, trackPresence } from './presence';

function controls({ players, up, move, down }: NonNullable<GameTiles['controls']>) {
  const diagram = element('div', 'diagram');
  players.forEach((player, index) => {
    const keys = element('div', 'keys');
    for (const key of index ? '↑←↓→' : 'WASD') keys.append(element('kbd', '', key));
    diagram.append(element('b', '', player), keys);
  });
  diagram.append(element('span', '', `↑ ${up}   ↔ ${move}`), element('span', '', `↓ ${down}`));
  return diagram;
}

function modeLinks(game: Game) {
  const nav = element('nav', 'modes');
  const modes = [
    ['party', 'Party', 'Invite a friend'],
    ['quickplay', 'Quickplay', 'Find a player'],
    ['solo', 'Solo', 'Play alone'],
  ];
  for (const [mode, label, subtitle] of modes) {
    const link = element('a');
    const query = new URLSearchParams(location.search);
    query.delete('room');
    query.set('mode', mode);
    link.href = `${base}games/${game.slug}/?${query}`;
    link.append(element('b', '', label), subtitle);
    nav.append(link);
  }
  return nav;
}

function restartNotice(stage: HTMLElement, game: Game) {
  const notice = element('div', 'restart');
  const label = element('strong');
  const lobby = element('a', '', 'Back to game menu');
  lobby.href = `${base}games/${game.slug}/`;
  notice.append(label, lobby);
  let timer: number | undefined;
  window.addEventListener('arcade-restart', event => {
    clearInterval(timer);
    const deadline = (event as CustomEvent<number>).detail;
    if (!deadline) return notice.remove();
    stage.append(notice);
    function render() {
      const left = Math.ceil((deadline - Date.now()) / 1000);
      label.textContent = left > 0
        ? `Server restarting in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
        : 'Server restarted';
      if (left <= 0) clearInterval(timer);
    }
    timer = window.setInterval(render, 1000);
    render();
  });
}

export async function showGame(root: HTMLElement, game: Game) {
  const back = element('a', 'back', 'All games');
  back.href = base;
  if (needsKeyboard()) {
    if (published.includes(game)) trackPresence(game.slug);
    root.append(mark(), element('h1', '', game.title), element('p', '', 'This game needs a keyboard.'), back);
    return;
  }
  const launch = launchFrom(new URLSearchParams(location.search));
  const cabinet = element('div', 'cabinet');
  const rail = element('aside', 'rail');
  const stage = element('div', 'stage');
  const title = element('h1', '', game.title);
  const nav = modeLinks(game);
  const publicGame = published.includes(game);
  rail.append(back, mark(), title);
  if (publicGame) {
    const online = element('div', 'online');
    online.append(counter(game.slug), 'online');
    rail.append(online);
  }
  cabinet.style.setProperty('--ratio', String(game.width / game.height));
  cabinet.style.setProperty('--native', `${game.width}px`);
  cabinet.append(stage, rail);
  root.append(cabinet);
  if (publicGame) trackPresence(game.slug);
  const module = await loadTiles(game.slug).catch(() => undefined);
  if (module?.controls) rail.append(controls(module.controls));

  async function play() {
    const mount = await loadGame(game.slug);
    const canvas = element('canvas');
    canvas.width = game.width;
    canvas.height = game.height;
    canvas.setAttribute('aria-label', game.title);
    stage.replaceChildren(canvas);
    restartNotice(stage, game);
    mount(canvas, game, launch);
  }

  if (launch.mode !== 'join') {
    rail.append(nav);
    await play();
    return;
  }

  const panel = element('div', 'panel');
  panel.append(element('h2', '', 'Party invitation'));
  stage.append(module ? art(module, 'main') : game.title);
  if (/^[A-HJ-NP-Z2-9]{6}$/i.test(launch.room)) {
    launch.room = launch.room.toUpperCase();
    const join = element('button', 'press', 'Join party');
    join.onclick = () => {
      panel.remove();
      rail.append(nav);
      void play();
    };
    panel.append(element('p', '', 'Join your friend?'), element('strong', '', launch.room), join);
  } else {
    panel.append(element('p', '', 'Invalid party link.'));
  }
  const decline = element('a', 'decline', 'No thanks');
  decline.href = `${base}games/${game.slug}/`;
  panel.append(decline);
  rail.insertBefore(panel, rail.querySelector('.diagram'));
}
