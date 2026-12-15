import { launchFrom, type Game } from '../net/client/game';
import { loadGame, loadTiles, published, type GameTiles } from './catalog';
import { art, base, element, lastGame, mark, needsKeyboard } from './chrome';
import { counter, trackPresence } from './presence';

function controls({ players, up, move, down }: NonNullable<GameTiles['controls']>) {
  const diagram = element('div', 'diagram');
  diagram.setAttribute('aria-label', 'Controls');
  players.forEach((player, index) => {
    const keys = element('div', 'keys');
    for (const key of index ? '↑←↓→' : 'WASD') keys.append(element('kbd', '', key));
    diagram.append(element('b', '', player), keys);
  });
  diagram.append(element('span', 'acts', `↑ ${up}   ↔ ${move}   ↓ ${down}`));
  return diagram;
}

function modeLinks(game: Game) {
  const nav = element('nav', 'modes');
  nav.setAttribute('aria-label', 'Play modes');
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
    link.setAttribute('aria-label', `${label}: ${subtitle}`);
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

function present(stage: HTMLElement) {
  const screen = element('button', 'present');
  screen.setAttribute('aria-label', 'Flash Arcade presents. Skip introduction');
  const plate = element('span', 'ident');
  plate.append(mark(), element('span', 'presents', 'presents'));
  screen.append(plate, element('small', '', 'Skip »'));
  stage.replaceChildren(screen);
  return new Promise<void>(resolve => {
    const timer = window.setTimeout(skip, 1500);
    function skip() {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', skip, true);
      window.removeEventListener('click', skip);
      resolve();
    }
    window.addEventListener('keydown', skip, true);
    window.addEventListener('click', skip);
  });
}

export async function showGame(root: HTMLElement, game: Game) {
  const back = element('a', 'back', 'All games');
  back.href = base;
  if (needsKeyboard()) {
    if (published.includes(game)) trackPresence(game.slug);
    const pocket = element('div', 'pocket');
    pocket.append(mark(), element('h1', '', game.title));
    const note = element('div', 'note');
    note.append(element('p', '', 'This game needs a keyboard. Open it on a computer to play.'));
    pocket.append(note, back);
    root.append(pocket);
    return;
  }
  const launch = launchFrom(new URLSearchParams(location.search));
  const cabinet = element('div', 'cabinet');
  const rail = element('aside', 'rail');
  const stage = element('div', 'stage');
  const title = element('h1', '', game.title);
  const nav = modeLinks(game);
  const publicGame = published.includes(game);
  rail.setAttribute('aria-label', 'Game links and controls');
  rail.onkeydown = event => event.stopPropagation();
  rail.append(mark(), title);
  if (publicGame) {
    const online = element('div', 'online');
    online.append(counter(game.slug), 'online');
    rail.append(online);
  }
  cabinet.style.setProperty('--ratio', String(game.width / game.height));
  cabinet.style.setProperty('--native', `${game.width}px`);
  /* Period stages were shown scaled up in the frame: vector art smooth, pixel art on integer steps. */
  const fitStage = () => {
    const gutter = innerWidth < 1100 ? 214 : 400;
    const roomWidth = Math.max(240, innerWidth - gutter);
    const roomHeight = Math.max(200, innerHeight - 132);
    const room = Math.min(roomWidth / game.width, roomHeight / game.height);
    const scale = game.pixelArt ? (room >= 1 ? Math.floor(room) : room) : room;
    cabinet.style.setProperty('--stage-w', `${Math.round(game.width * scale)}px`);
    cabinet.style.setProperty('--stage-h', `${Math.round(game.height * scale)}px`);
    stage.dataset.scale = String(Number(scale.toFixed(3)));
  };
  fitStage();
  let refit = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(refit);
    refit = requestAnimationFrame(fitStage);
  });
  cabinet.append(stage, rail);
  root.append(cabinet);
  if (publicGame) trackPresence(game.slug);
  const module = await loadTiles(game.slug).catch(() => undefined);
  if (module?.controls) rail.append(controls(module.controls));

  async function play() {
    const intro = launch.mode === 'title' && import.meta.env.MODE !== 'e2e' ? present(stage) : undefined;
    const [mount] = await Promise.all([loadGame(game.slug), intro]);
    const canvas = element('canvas');
    canvas.width = game.width;
    canvas.height = game.height;
    if (game.pixelArt) canvas.style.imageRendering = 'pixelated';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', game.title);
    canvas.setAttribute('aria-description', 'Tab to reach the game links and controls.');
    document.body.addEventListener('keydown', event => {
      if (event.key === 'Tab') event.stopPropagation();
    });
    const focused = stage.contains(document.activeElement);
    stage.replaceChildren(canvas);
    restartNotice(stage, game);
    mount(canvas, game, launch);
    if (focused) canvas.focus({ preventScroll: true });
    if (publicGame) lastGame(game.slug);
  }

  if (launch.mode !== 'join') {
    rail.append(nav, back);
    await play();
    return;
  }

  const panel = element('div', 'panel');
  document.title = `Party invitation · ${game.title} · Flash Arcade`;
  panel.append(element('h2', '', 'Party invitation'));
  stage.append(module ? art(module, 'main') : game.title);
  if (/^[A-HJ-NP-Z2-9]{6}$/i.test(launch.room)) {
    launch.room = launch.room.toUpperCase();
    const join = element('button', 'press', 'Join party');
    join.onclick = () => {
      document.title = `${game.title} · Flash Arcade`;
      panel.remove();
      rail.append(nav, back);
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
  rail.append(back);
}
