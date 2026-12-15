import type { Launch, Mount } from '../../net/client/game.ts';
import { connect, type Session, type Status, type Phase } from '../../net/client/index.ts';
import type { Seat } from '../../net/protocol/game.ts';
import { workshop } from './art.ts';
import { attract, breakers, cabinet, code, instrument, invite, ranks, tutorial } from './menus.ts';
import { marks, progress } from './progress.ts';
import { clock, names, scenery } from './scene.ts';
import { view } from './settings.ts';
import { levels } from './sim/levels.ts';
import sim, { cancel, finish, inDoor, jump, left, next, ready, retry, right, seats, select, start, use, type State } from './sim/index.ts';
import { soundBox } from './sound.ts';

type Screen = 'boot' | 'splash' | 'title' | 'mode' | 'levels' | 'help' | 'play' | 'menu' | 'lobby' | 'results';
type Mode = 'solo' | 'local' | 'online';
interface Hit {
  label: string;
  level?: number;
  x: number;
  y: number;
  w: number;
  h: number;
  ax?: number;
  ay?: number;
  aw?: number;
  ah?: number;
  kind?: 'key' | 'level' | 'link';
  run: () => void;
}
const controls = [['KeyA', 'KeyD', 'KeyW', 'KeyS'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']];
const codes = new Set([...controls.flat(), 'Space', 'Enter', 'Escape', 'KeyP', 'KeyM', 'KeyR', 'Tab']);
const votes = new Map([[next, 'Next'], [retry, 'Retry'], [finish, 'Finish']]);
const STAGE_W = 640, STAGE_H = 480, K = STAGE_W / 960, TOP = (STAGE_H - 616 * K) / 2;
const BOTTOM = STAGE_H - TOP, FOOT = 9;

export const mount: Mount = (canvas, game, launch) => {
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const sctx = ctx;
  const menu = document.createElement('canvas');
  menu.width = 960;
  menu.height = 616;
  const titleArt = document.createElement('canvas');
  titleArt.width = 960;
  titleArt.height = 616;
  const ink = workshop(sctx);
  const front = workshop(sctx);
  const a = workshop(menu.getContext('2d', { willReadFrequently: true })!);
  const ch = workshop(sctx);
  const { draw: paint, impact, warm } = scenery(sctx);
  const sound = soundBox();
  const save = progress();
  const settings = view();
  const buttons: Hit[] = [];
  const chrome: Hit[] = [];
  const held = new Set<string>();
  const taps = new Map<string, number>();
  let mode: Mode = 'solo';
  let screen: Screen = 'boot';
  let active: Seat = 0;
  let focus = 0;
  let dirty = true;
  let copied = false;
  let graded = 0;
  let world = start();
  let session: Session<State> | undefined;
  let status: Status = { phase: 'closed' };
  let last = performance.now(), clockStart = last, entered = last, accumulator = 0;
  let command = 0;
  let seen = '';
  let observed = '';
  let frames = 0;
  let hintText = '';
  const history: Phase[] = [];
  if (import.meta.env.DEV || import.meta.env.MODE === 'e2e') Object.assign(window, {
    volt: {
      get status() { return status; }, phases: history,
      get frames() { return frames; }, get state() { return world; },
      get screen() { return screen; }, get active() { return active; },
      get def() { return levels[world.level]; }, get quality() { return settings.quality; },
    },
  });

  function point(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE_W,
      y: ((event.clientY - rect.top) / rect.height) * STAGE_H,
    };
  }
  function bake(w: number, h: number, draw: (art: ReturnType<typeof workshop>) => void) {
    const buffer = document.createElement('canvas');
    buffer.width = w;
    buffer.height = h;
    draw(workshop(buffer.getContext('2d')!));
    return buffer;
  }
  function inside(item: Hit, p: { x: number; y: number }) {
    return Math.abs(item.x - p.x) <= item.w / 2 && Math.abs(item.y - p.y) <= item.h / 2;
  }
  function pick(p: { x: number; y: number }) {
    for (const list of [buttons, chrome]) {
      const hit = list.findIndex(item => inside(item, p));
      if (hit >= 0) return { list, hit };
    }
    return undefined;
  }
  function clearKeys() {
    held.clear();
    taps.clear();
    session?.input(0);
  }
  function show(target: Screen) {
    clearKeys();
    screen = target;
    focus = 0;
    buttons.length = 0;
    chrome.length = 0;
    hintText = '';
    dirty = true;
    entered = performance.now();
    accumulator = 0;
    canvas.style.cursor = 'default';
  }
  function close() {
    const previous = session;
    session = undefined;
    previous?.close();
    mode = 'solo';
    copied = false;
    command = 0;
  }
  function home() {
    close();
    show('title');
  }
  function play(level: number) {
    active = 0;
    world = start(level);
    seen = observed = '';
    show('play');
  }
  function choose(level: number) {
    if (mode === 'online') {
      if (world.phase === 'choose' && active === world.host) command = select + level;
    } else play(level);
  }
  function vote(bits: number) {
    command = bits;
    if (screen === 'menu') show('play');
    dirty = true;
  }
  function pause() {
    if (screen === 'play') show('menu');
    else if (screen === 'menu') show('play');
  }
  function toggleSound() {
    sound.toggle();
    dirty = true;
  }
  function toggleMusic() {
    sound.music();
    dirty = true;
  }
  function cycleQuality() {
    settings.next();
    dirty = true;
  }
  function online(request: Launch) {
    close();
    mode = 'online';
    world = start();
    status = { phase: 'connecting' };
    history.length = 0;
    clockStart = performance.now();
    show('lobby');
    session = connect({
      slug: game.slug, sim, launch: request,
      onStatus(update) {
        if (update.phase === 'closed') return;
        history.push(update.phase);
        status = update;
        active = status.seat ?? 0;
        if (update.phase === 'playing') {
          mode = 'online';
          seen = observed = '';
          command = 0;
        }
        if (update.phase === 'finished') world = session?.sample() ?? world;
        if (mode === 'online') show('lobby');
        else if (update.phase === 'error') close();
      },
    });
  }
  async function copyLink() {
    const link = status.link;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      copied = true;
      sound.copy();
    } catch {
      window.prompt('Copy this invitation:', link);
    }
    dirty = true;
  }
  function button(label: string, x: number, y: number, w: number, h: number, run: () => void, red = true, size = 0) {
    buttons.push({ label, x: x * K, y: y * K + TOP, w: w * K, h: h * K, ax: x, ay: y, aw: w, ah: h, kind: 'key', run });
    a.key(x, y, w, h, label, red, size);
  }
  function link(label: string, x: number, y: number, run: () => void, size = 26) {
    a.type(label, x + 1.5, y + 2, size, '#0a0a0c', 700, 'Verdana, sans-serif');
    a.type(label, x, y, size, '#f2e6bf', 700, 'Verdana, sans-serif');
    buttons.push({ label, x: x * K, y: y * K + TOP, w: (label.length * size * 0.72 + 60) * K, h: (size + 20) * K, ax: x, ay: y, aw: label.length * size * 0.72 + 60, ah: size + 20, kind: 'link', run });
  }
  function back(label: string, run: () => void) {
    a.stamp(label, 480, 512, 17, a.cream, label.length * 12, 0.8);
    buttons.push({ label, x: 480 * K, y: 512 * K + TOP, w: 168 * K, h: 32 * K, ax: 480, ay: 512, aw: 168, ah: 32, kind: 'link', run });
  }
  function title() {
    a.P('M0 0H960V616H0Z', null);
    const surface = menu.getContext('2d')!;
    surface.drawImage(titleArt, 0, 0);
    button('PLAY', 480, 300, 296, 66, () => show('mode'), true, 36);
    link('LEVELS', 480, 388, () => show('levels'));
    link('HOW TO PLAY', 480, 428, () => show('help'));
    link('MORE GAMES', 480, 468, () => location.assign(import.meta.env.BASE_URL));
  }
  function lobby() {
    const phase = status.phase;
    const host = phase === 'hosting', search = phase === 'searching' || phase === 'still-searching';
    const left = phase === 'opponent-left' || phase === 'error';
    const finished = phase === 'finished';
    const reconnect = phase === 'reconnecting' || phase === 'opponent-disconnected';
    const id = left ? 'partner-left' : finished ? 'rematch' : host ? 'party' : 'quickplay';
    const heading = host ? 'PARTY' : search ? 'QUICKPLAY' : finished ? status.result === 'won' ?
      (world.level === levels.length - 1 ? 'POWER ON' : 'LEVEL CLEAR') : 'ROUND OVER' :
      left ? status.restarted ? 'SERVER RESTARTED' : phase === 'error' ? 'LINK FAILED' : 'PARTNER LEFT' :
        reconnect ? 'LINK LOST' : 'CONNECTING';
    instrument(a, id, active, heading, left ? -0.91 : finished ? 0.77 : host ? -0.51 : 0.28);
    if (host && status.link) {
      code(a, new URL(status.link).searchParams.get('room') ?? '------', 480, 316);
      invite(a, status.link, copied);
      button('COPY', 722, 441, 137, 54, copyLink, true, 25);
      back('LEAVE PARTY', home);
    } else if (search) {
      a.type('Searching for a partner…', 480, 385, 26);
      if (phase === 'still-searching') {
        button('PLAY SOLO WHILE WAITING', 480, 445, 462, 55, () => { mode = 'solo'; play(save.frontier()); }, true, 22);
      }
      back('CANCEL', home);
    } else if (left) {
      a.type(status.restarted ? 'Start a new match or play solo.' : phase === 'error' ? 'Could not connect. Check the invitation or try again.' :
        'Keep going solo or find a new partner.', 480, 384, 24);
      button('FIND PARTNER', 349, 444, 278, 54, () => online({ mode: 'quickplay' }), true, 23);
      button('GO SOLO', 630, 444, 214, 54, () => {
        close();
        if (world.phase === 'play' && phase === 'opponent-left') show('play');
        else play(save.frontier());
      }, false, 22);
      back('MAIN MENU', home);
    } else if (finished) {
      if (status.result === 'won') ranks(a, world, 335, performance.now() - graded);
      const text = status.restarted ? 'The server restarted. Start a new match.' : status.voted ? 'Waiting for your partner…' : status.opponentVoted ?
        `${names[1 - active]} wants a rematch!` : status.result === 'won' ? 'Play another round?' :
          `${status.forfeitedBy === active ? 'You' : 'Your partner'} ended the round.`;
      a.type(text, 480, 385, 25);
      if (!status.voted && !status.restartAt) button('REMATCH', 361, 445, 218, 53, () => session?.rematch());
      button('LEAVE', status.voted || status.restartAt ? 480 : 610, 445, 194, 53, home, false);
    } else {
      const waiting = world.phase === 'choose';
      a.type(reconnect ? 'Reconnecting…' : waiting ? 'Your partner is choosing a level…' : 'Joining the circuit…', 480, 387, 25);
      back('LEAVE', home);
    }
  }
  function results() {
    const last = world.level === levels.length - 1;
    cabinet(a, last ? 'POWER ON' : 'LEVEL CLEAR');
    if (last) {
      a.glow(480, 199, 295, '#ffbe4a', 0.24);
      a.volt(221, 245, 0.42, 0.16);
      a.moss(737, 255, 0.45, -0.13);
      a.stamp('DAYBREAK', 480, 182, 30, '#ffdd72', 0, 0.9);
      a.type('The greenhouse is humming again.', 480, 361, 18, a.cream, 400, 'Verdana, sans-serif');
      button('PLAY AGAIN', 289, 437, 172, 54, () => play(0), true, 20);
    } else a.stamp(levels[world.level].name.toUpperCase(), 480, 192, 25, a.cream, 0, 0.8);
    ranks(a, world, 251, performance.now() - entered);
    const saved = save.best[world.level]!;
    const best = marks(world.level, saved);
    a.type(`Best time: ${clock(saved.time)} (${best.time})      Gems: ${saved.gems}/${best.total} (${best.gems})`, 480, 310, 17, a.cream, 400, 'Verdana, sans-serif');
    const online = mode === 'online';
    if (online) {
      const picks = world.votes;
      a.type(`You: ${votes.get(picks[active]) ?? 'Choose'}     Partner: ${votes.get(picks[1 - active]) ?? 'Choosing…'}`, 480, 367, 17, '#ffda6f', 400, 'Verdana, sans-serif');
    } else if (!last) a.type(`Target time: ${levels[world.level].par} s`, 480, 365, 16, a.cream, 400, 'Verdana, sans-serif');
    if (!last) button('NEXT', 289, 437, 157, 54, () => online ? vote(next) : play(world.level + 1));
    button('RETRY', 480, 437, 157, 54, () => online ? vote(retry) : play(world.level), false);
    button(online ? 'FINISH' : 'LEVELS', 671, 437, 157, 54, () => online ? vote(finish) : show('levels'), false);
    back('MAIN MENU', home);
  }
  function footerButtons() {
    const y = BOTTOM + TOP / 2;
    const items: [string, string][] = [['QUALITY', settings.quality.toUpperCase()], ['SOUND', sound.enabled ? 'ON' : 'OFF'], ['MUSIC', sound.musicOn ? 'ON' : 'OFF']];
    let x = STAGE_W - 12;
    for (const [label, value] of items.reverse()) {
      const w = (label + value).length * 4.4 + 16;
      x -= w;
      const mid = x + w / 2;
      const run = label === 'QUALITY' ? cycleQuality : label === 'SOUND' ? toggleSound : toggleMusic;
      buttons.push({ label, x: mid, y, w, h: TOP - 6, kind: 'link', run });
      x -= 8;
    }
  }
  let footArt: HTMLCanvasElement | undefined, footKey = '';
  function footerDraw() {
    const y = BOTTOM + TOP / 2;
    const items: [string, string][] = [['QUALITY', settings.quality.toUpperCase()], ['SOUND', sound.enabled ? 'ON' : 'OFF'], ['MUSIC', sound.musicOn ? 'ON' : 'OFF']];
    const key = items.map(([, v]) => v).join(':') + hintText;
    if (key !== footKey) {
      footKey = key;
      footArt = bake(STAGE_W, Math.ceil(TOP), art => {
        const mid = 10;
        art.type('© 2011 BENT PIN & BUD', 96, mid + 1, FOOT, '#8d9a92', 400, 'Arial, sans-serif', 176);
        let x = STAGE_W - 12;
        for (const [label, value] of items.slice().reverse()) {
          const text = `${label} ${value}`;
          const w = text.length * 4.4 + 16;
          x -= w;
          const centre = x + w / 2;
          art.dot(x + 5, mid, 2.6, value === 'OFF' ? '#6b5a4a' : '#ffcb4f', art.ink, 1);
          art.type(text, centre + 4, mid + 1, FOOT, value === 'OFF' ? '#7f8a84' : '#d8dcc4', 700, 'Arial, sans-serif', w);
          x -= 8;
        }
      });
    }
    sctx.drawImage(footArt!, 0, BOTTOM);
    if (hintText) ch.type(hintText, STAGE_W / 2, BOTTOM + 25, FOOT + 0.5, '#e7e3cb', 700, 'Arial, sans-serif', 600);
    let x = STAGE_W - 12;
    for (const [label, value] of items.slice().reverse()) {
      const w = (label + value).length * 4.4 + 16;
      x -= w;
      const mid = x + w / 2;
      const run = label === 'QUALITY' ? cycleQuality : label === 'SOUND' ? toggleSound : toggleMusic;
      chrome.push({ label, x: mid, y, w, h: TOP - 6, run });
      x -= 8;
    }
  }
  function bands() {
    for (const y of [0, BOTTOM]) {
      ch.B(0, y, STAGE_W, TOP, '#1b2327');
      ch.B(0, y, STAGE_W, TOP, ch.V(y, TOP, ['#2b353a', '#171e22']));
      ch.B(0, y, STAGE_W, 1.5, '#4c5a5d');
      ch.B(0, y + TOP - 1.5, STAGE_W, 1.5, '#0a0e11');
    }
  }
  let hudArt: HTMLCanvasElement | undefined, hudKey = '';
  function hud() {
    const def = levels[world.level];
    const y = TOP / 2;
    const gems = seats.map(i => world.heroes[i].gems).join();
    const key = `${world.level}:${clock(world.ticks)}:${gems}`;
    if (key !== hudKey) {
      hudKey = key;
      hudArt = bake(STAGE_W, TOP, art => {
        art.B(9, 4, 30, TOP - 8, '#0c1114', art.ink, 2, 3);
        art.segment(String(world.level + 1).padStart(2, '0'), 24, y, 14, '#ffc85a');
        art.stamp(def.name.toUpperCase(), 104, y, 10, '#efe3c2', 118, 0.7);
        art.B(196, 4, 116, TOP - 8, '#0c1114', art.ink, 2, 3);
        art.segment(clock(world.ticks), 254, y, 17);
        for (const i of seats) {
          const x = 352 + i * 58;
          art.gem(x, y, !i, 0.7, false);
          art.type(`${world.heroes[i].gems ? String(world.heroes[i].gems.toString(2).split('1').length - 1) : 0}/${def.gems[i].length}`, x + 20, y + 1, 10, i ? '#d2f16a' : '#a8f2ff', 700, 'Arial, sans-serif', 30);
        }
        for (const [label, x, w] of [['RETRY', 496, 58], ['MENU', 570, 62]] as [string, number, number][]) {
          art.B(x - w / 2, TOP / 2 - 10, w, 21, '#3f4d52', art.ink, 2, 3);
          art.B(x - w / 2 + 2, TOP / 2 - 8, w - 4, 11, '#59696d', null, 0, 2);
          art.stamp(label, x, TOP / 2 - 1, 9, art.cream, w - 12, 0.6);
        }
      });
    }
    sctx.drawImage(hudArt!, 0, 0);
    for (const [label, x, w, run] of [['RETRY', 496, 58, restart], ['MENU', 570, 62, pause]] as [string, number, number, () => void][]) {
      chrome.push({ label, x, y, w, h: 26, run });
    }
  }
  function refresh() {
    buttons.length = 0;
    chrome.length = 0;
    const surface = menu.getContext('2d')!;
    surface.setTransform(1, 0, 0, 1, 0, 0);
    surface.clearRect(0, 0, 960, 616);
    if (screen === 'splash') stamp();
    else if (screen === 'title') title();
    else if (screen === 'mode') {
      cabinet(a, 'PLAY');
      button('SOLO', 480, 204, 307, 56, () => play(save.frontier()));
      button('SAME KEYBOARD', 480, 282, 307, 56, () => { mode = 'local'; show('levels'); }, false);
      button('PARTY', 480, 360, 307, 56, () => online({ mode: 'party' }), false);
      button('QUICKPLAY', 480, 438, 307, 56, () => online({ mode: 'quickplay' }), false);
      back('BACK', home);
    } else if (screen === 'help') {
      tutorial(a);
      back('BACK', home);
    } else if (screen === 'levels') {
      const limit = mode === 'online' ? Math.max(...world.reached) : save.frontier();
      breakers(a, save.best, limit, choose, buttons);
      for (const item of buttons) {
        item.ax = item.x, item.ay = item.y, item.aw = item.w, item.ah = item.h, item.kind = 'level';
        item.x *= K, item.y = item.y * K + TOP, item.w *= K, item.h *= K;
      }
      a.type(mode === 'online' ? 'Choose a level for both players.' : mode === 'solo' ? 'Solo   •   Space swaps heroes' : 'Two players   •   WASD and arrows', 480, 478, 16, '#e6d7ad', 400, 'Verdana, sans-serif');
      back(mode === 'online' ? 'LEAVE' : 'BACK', home);
    } else if (screen === 'lobby') lobby();
    else if (screen === 'results') results();
    else if (screen === 'menu') {
      cabinet(a, mode === 'online' ? 'ONLINE' : 'PAUSED');
      a.type(levels[world.level].hint, 480, 184, 17, a.cream, 400, 'Verdana, sans-serif', 700);
      button('RESUME', 480, 246, 240, 57, pause);
      button('RETRY', 480, 318, 240, 52, restart, false);
      if (mode === 'online') {
        button('FORFEIT', 480, 390, 240, 52, () => session?.forfeit(), false);
        a.type('The match keeps running.', 480, 450, 14, a.cream, 400, 'Verdana, sans-serif');
      } else button('LEVELS', 480, 390, 240, 52, () => show('levels'), false);
      back('MAIN MENU', home);
    }
    footerButtons();
    dirty = false;
    if (focus >= buttons.length) focus = 0;
    canvas.setAttribute('aria-label', `Volt & Moss: ${screen}. ${buttons[focus]?.label ?? ''}`);
  }
  function stamp() {
    a.B(0, 0, 960, 616, '#0a0c10');
    a.bolt(430, 236, 2.4, '#ffbf50');
    a.brassleaf(492, 236, 2.4, '#bbde57');
    a.stamp('BENT PIN', 480, 322, 40, '#ffe6a6', 0, 1);
    a.stamp('AND BUD', 480, 372, 22, '#bbde57', 0, 0.8);
    a.type('presents', 480, 424, 17, '#94a09a', 400, 'Arial, sans-serif');
  }
  function restart() {
    if (mode === 'online') vote(world.votes[active] === retry ? cancel : retry);
    else play(world.level);
  }
  function prepareMenu() {
    if (!dirty || screen === 'play') return;
    if (screen === 'mode' || screen === 'levels' || screen === 'help') ink.glasshouse();
    else if (screen === 'menu' || screen === 'results' ||
      (screen === 'lobby' && ['opponent-left', 'error', 'finished'].includes(status.phase))) paint(world, performance.now(), -1);
    refresh();
  }
  function handleFocus(index: number) {
    focus = index;
    canvas.setAttribute('aria-label', `Volt & Moss: ${screen}. ${buttons[focus]?.label ?? ''}`);
  }
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  canvas.addEventListener('pointermove', e => {
    const target = pick(point(e));
    canvas.style.cursor = target ? 'pointer' : 'default';
    if (target?.list === buttons && target.hit !== focus) handleFocus(target.hit);
  }, opts);
  canvas.addEventListener('click', e => {
    sound.unlock();
    const target = pick(point(e));
    if (target) sound.click();
    target?.list[target.hit].run();
  }, opts);
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || !codes.has(e.code) ||
      (e.target instanceof HTMLElement && e.target.matches('input,textarea,button,a,[contenteditable]'))) return;
    e.preventDefault();
    if (e.repeat) return;
    sound.unlock();
    const code = e.code;
    if (code === 'KeyM') return toggleSound();
    if (screen === 'boot') return;
    if (screen === 'splash') return show('title');
    if (code === 'Escape' || code === 'KeyP') {
      if (screen === 'play' || screen === 'menu') pause();
      else if (code === 'Escape') home();
      return;
    }
    if (!buttons.length) prepareMenu();
    if (screen === 'play') {
      if (code === 'KeyR') return restart();
      if ((code === 'Space' || code === 'Tab') && mode === 'solo') {
        active = active ? 0 : 1;
        sound.click();
        clearKeys();
        return;
      }
      if (code === 'Enter') return;
      held.add(code);
      taps.set(code, performance.now() + (mode === 'online' ? 84 : 30));
    } else if (buttons.length) {
      if (code === 'Enter' || code === 'Space') {
        sound.click();
        buttons[focus]?.run();
      } else if (code.startsWith('Arrow') || code === 'Tab') {
        const dir = code === 'ArrowLeft' || code === 'ArrowUp' || e.shiftKey ? -1 : 1;
        const row = code === 'ArrowDown' || code === 'ArrowUp';
        const adjacent = focus + dir * 5;
        if (row && buttons[focus]?.level !== undefined && buttons[adjacent]?.level !== undefined) handleFocus(adjacent);
        else handleFocus((focus + dir + buttons.length) % buttons.length);
      }
    }
  }, opts);
  window.addEventListener('keyup', e => held.delete(e.code), opts);
  window.addEventListener('blur', () => {
    clearKeys();
    if (mode !== 'online' && screen === 'play') pause();
  }, opts);
  function padInput(i: Seat, now: number) {
    const down = (k: number) => seats.some(seat => {
      const code = controls[seat][k];
      return (mode === 'local' ? seat === i : i === active) && (held.has(code) || (taps.get(code) ?? 0) > now);
    });
    return (down(0) === down(1) ? 0 : down(0) ? left : right) | (down(2) ? jump : 0) | (down(3) ? use : 0);
  }
  function network(now: number) {
    if (!session || mode !== 'online') return;
    if (status.phase === 'playing') {
      const sample = session.sample();
      if (!sample) return;
      if (sample.round !== world.round) command = 0;
      world = sample;
      if (world.phase === 'sync') command = ready + save.frontier();
      else if (world.phase === 'choose') {
        if (screen !== 'levels' && world.host === active) show('levels');
        if (command < select) command = 0;
      } else if (world.phase !== 'clear') {
        if (screen !== 'play' && screen !== 'menu') show('play');
        if (command !== retry && command !== cancel) command = 0;
        if (world.votes[active] === command || (command === cancel && !world.votes[active])) command = 0;
      }
      session.input(command || (screen === 'play' ? padInput(active, now) : 0));
    }
    const change = `${status.phase}:${world.round}:${world.phase}:${world.votes.join()}`;
    if (observed !== change) {
      if (status.phase === 'finished') graded = performance.now();
      observed = change;
      dirty = true;
    }
  }
  function coach() {
    if (world.level !== 0 || mode === 'online' && status.phase === 'finished') return '';
    const crossed = world.heroes[0].x > 470 && world.heroes[1].x > 470;
    if (!crossed) return 'Volt crosses wires. Moss jumps the thorns.';
    if (!world.heroes[0].gems || !world.heroes[1].gems) return 'Each collects only their own pickups.';
    return inDoor(world, 0) || inDoor(world, 1) ? '' : 'Stand in your own door at the same time.';
  }
  function updates() {
    const s = world;
    if (mode !== 'online' && screen !== 'play') return;
    if (s.phase === 'clear' && (mode !== 'online' || status.phase === 'playing' || status.phase === 'finished')) {
      const key = `${s.round}:${s.level}`;
      if (seen !== key) {
        command = 0;
        save.record(s);
        seen = key;
        sound.won();
        if (mode !== 'online' || (status.phase === 'playing' && !sim.result(s))) show('results');
      }
    }
  }
  const effects = seats.map(() => ({ grounded: true, mask: 0, y: 0 }));
  const heard = { level: -1, latch: 0, power: 0, lift: 0, doors: 0, death: 0, chain: 0, spark: 0 };
  function feedback(now: number) {
    const def = levels[world.level];
    if (heard.level !== world.level) {
      heard.level = world.level;
      heard.latch = world.latch;
      heard.power = world.power;
      heard.lift = world.lift;
      heard.doors = 0;
    }
    for (const i of seats) {
      const fx = effects[i], h = world.heroes[i];
      const launched = !!def.springs?.some(([x, y, feed]) => Math.abs(y - fx.y) <= 2 && Math.abs(x - h.x) <= 36 && (world.power & feed) === feed);
      if (fx.grounded && !h.grounded && h.vy < 0) {
        sound.spring(i, launched);
        if (launched) sound.bud();
      }
      if (!fx.grounded && h.grounded) {
        sound.land();
        impact(i, now, h.x, h.y, false);
      }
      if (h.gems > fx.mask) {
        sound.pickup(i);
        impact(i, now, h.x, h.y - 23, true);
      }
      fx.mask = h.gems;
      fx.grounded = !!h.grounded;
      fx.y = h.y;
    }
    const latch = world.latch & ~heard.latch;
    if (latch) for (const [, , bit] of def.switches) if (bit & latch) sound.lever(true);
    const plates = (world.power & ~world.latch) !== (heard.power & ~world.latch) ? 1 : 0;
    if (plates && world.phase === 'play') sound.plate((world.power & ~world.latch) !== 0);
    const lit = def.exits.filter(([, , mask]) => (world.power & mask) === mask).length;
    if (lit > heard.doors) sound.door();
    heard.doors = lit;
    if (Math.abs(world.lift - heard.lift) > 0.4) {
      if (now - heard.chain > 60) {
        sound.chain(Math.abs(world.lift - heard.lift));
        heard.chain = now;
      }
      heard.lift = world.lift;
    } else heard.lift = world.lift;
    if (def.hazards.some(([x, y, w, safe]) => safe === 0 && world.heroes[0].y === y && world.heroes[0].x > x && world.heroes[0].x < x + w)) {
      if (now - heard.spark > 240) {
        sound.spark();
        heard.spark = now;
      }
    }
    if (world.death && world.death !== heard.death) sound.lost();
    heard.death = world.death;
    heard.latch = world.latch;
    heard.power = world.power;
    sound.bed(Math.min(3, Math.floor(world.level / 5)));
  }
  const tasks: (() => void)[] = [
    () => sound.prepare(),
    () => warm(),
    () => { const art = workshop(titleArt.getContext('2d')!); art.title(); },
    () => {
      for (let i = 0; i < 20; i++) bake(64, 64, art => art.gem(32, 32, i % 2 === 0, 1.1, false));
    },
    () => sound.bed(0),
  ];
  let step = 0, booted = false, readyAt = 0;
  function boot(now: number) {
    if (step < tasks.length) {
      tasks[step++]();
      dirty = true;
    } else if (!booted) {
      booted = true;
      readyAt = now;
    } else if (now - readyAt > 420) {
      if (launch.mode === 'title' && requested < 0) show('splash');
      else begin();
    }
  }
  function compose(now: number) {
    chrome.length = 0;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.fillStyle = '#06090d';
    sctx.fillRect(0, 0, STAGE_W, STAGE_H);
    if (screen === 'boot') {
      const progress = Math.min(1, step / tasks.length);
      ch.bolt(STAGE_W / 2 - 26, 196, 1.5, '#ffbf50');
      ch.brassleaf(STAGE_W / 2 + 22, 196, 1.5, '#bbde57');
      ch.stamp('BENT PIN', STAGE_W / 2, 240, 20, '#ffe6a6', 0, 0.8);
      ch.B(190, 268, 260, 20, '#0d1216', ch.ink, 2, 3);
      ch.B(194, 272, 252 * progress, 12, '#ffc042', null, 0, 2);
      ch.B(194, 272, 252 * progress, 3, '#ffe08a', null, 0, 2);
      ch.type(`LOADING ${String(Math.round(progress * 100)).padStart(3, '0')}%`, STAGE_W / 2, 304, 11, '#cbd2c0', 700, 'Arial, sans-serif');
      ch.type(step < tasks.length ? 'WIRING THE SWITCHYARD' : 'PRESS ANY KEY', STAGE_W / 2, 322, 9, '#7d8a84', 400, 'Arial, sans-serif');
      return;
    }
    if (screen === 'splash') {
      sctx.fillStyle = '#0a0c10';
      sctx.fillRect(0, 0, STAGE_W, STAGE_H);
      sctx.setTransform(K, 0, 0, K, 0, TOP);
      sctx.drawImage(menu, 0, 0);
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      chrome.push({ label: 'Skip', x: STAGE_W / 2, y: STAGE_H / 2, w: STAGE_W, h: STAGE_H, run: () => show('title') });
      return;
    }
    bands();
    if (screen === 'play') {
      sctx.setTransform(K, 0, 0, K, 0, TOP);
      paint(world, now, mode === 'local' ? -1 : active);
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      hud();
    } else {
      sctx.setTransform(K, 0, 0, K, 0, TOP);
      sctx.drawImage(menu, 0, 0);
      if (screen === 'levels') {
        const index = buttons[focus]?.level ?? 0;
        const record = save.best[index];
        const detail = record ? `Best: ${clock(record.time)}    Gems: ${record.gems}/${marks(index, record).total}` :
          `${levels[index].par} s target`;
        ink.type(`${levels[index].name}    /    ${detail}`, 480, 448, 17, ink.cream, 400, 'Verdana, sans-serif');
      }
      for (const [i, item] of buttons.entries()) {
        if (item.ax === undefined) continue;
        if (item.kind === 'level') {
          if (i === focus) ink.B(item.ax - item.aw! / 2, item.ay! - item.ah! / 2, item.aw!, item.ah!, null, '#ffcc53', 3, 4);
        } else if (item.kind === 'key' && i === focus) ink.lampEye(item.ax - item.aw! / 2 + 11, item.ay!, 3, 0.6);
        else if (item.kind === 'link' && i === focus && screen === 'title') ink.lampEye(item.ax! - item.aw! / 2 - 4, item.ay!, 3, 0.7);
      }
      if (screen === 'title') attract(front, now);
      sctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    footerDraw();
    if (screen !== 'play') {
      ch.B(8, 5, 118, TOP - 10, '#141c20', '#5c6a63', 1, 2);
      ch.type('SPONSORED BY', 67, TOP / 2 - 5, 7.5, '#93a199', 700, 'Arial, sans-serif', 108);
      ch.type('CIRCUIT SAVERS', 67, TOP / 2 + 6, 10, '#ffd97a', 700, 'Arial, sans-serif', 108);
    }
    if (screen === 'title') sound.bed(0);
    if (screen === 'lobby' && (status.phase === 'searching' || status.phase === 'still-searching')) {
      ch.B(278, 243, 84, 24, '#10151d', ch.ink, 2.5, 3);
      ch.segment(clock(Math.max(0, now - clockStart) * 0.06), 320, 255, 13);
    }
  }
  function frame(now: number) {
    if (!canvas.isConnected) {
      close();
      abort.abort();
      sound.close();
      return;
    }
    if (screen === 'boot') boot(now);
    else if (screen === 'splash' && now - entered > 1600) show('title');
    network(now);
    if (screen === 'play' && mode !== 'online') {
      accumulator += Math.min(now - last, 100);
      while (accumulator >= 1000 / 60) {
        for (const seat of seats) sim.applyInput(world, seat, padInput(seat, now));
        sim.step(world);
        accumulator -= 1000 / 60;
      }
    }
    last = now;
    updates();
    if (screen === 'play') {
      frames++;
      feedback(now);
      const asking = world.votes.indexOf(retry);
      const text = asking === active ? 'Retry requested. Press R to cancel.' : asking >= 0 ?
        'Partner wants to retry. Press R to agree.' : mode === 'solo' && session ? 'Solo practice   •   Still searching…' :
          world.ticks < 420 ? levels[world.level].hint : '';
      const note = world.level !== 0 || world.ticks >= 365 ? '' : mode === 'solo' ? '← → Move    ↑ Jump    Space Swap' :
        mode === 'local' ? 'Volt: A W D     Moss: ← ↑ →' : `${names[active]}: ← → Move    ↑ Jump`;
      hintText = text || coach() || note;
      prepareMenu();
      compose(now);
    } else {
      if (screen === 'results' && now - entered < 900) dirty = true;
      if (screen === 'lobby' && status.phase === 'finished' && now - graded < 900) dirty = true;
      prepareMenu();
      compose(now);
    }
    canvas.style.imageRendering = settings.quality === 'low' ? 'pixelated' : 'auto';
    requestAnimationFrame(frame);
  }
  const query = new URLSearchParams(location.search);
  const requested = query.has('level') ?
    levels.findIndex((_, i) => query.get('level') === String(i + 1)) :
    levels.findIndex((_, i) => i % 5 === 0 && query.get('chapter') === String(i / 5 + 1));
  function begin() {
    if (launch.mode !== 'title' && launch.mode !== 'solo') online(launch);
    else if (requested >= 0) {
      if (requested <= save.frontier()) play(requested);
      else show('levels');
    } else if (launch.mode === 'solo') play(save.frontier());
    else show('title');
  }
  if (import.meta.env.MODE === 'e2e') {
    step = tasks.length;
    booted = true;
    for (const task of tasks) task();
    begin();
  } else entered = performance.now();
  requestAnimationFrame(frame);
};
