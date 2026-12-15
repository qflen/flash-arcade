import type { Launch, Mount } from '../../net/client/game.ts';
import { connect, type Session, type Status, type Phase } from '../../net/client/index.ts';
import type { Seat } from '../../net/protocol/game.ts';
import { workshop } from './art.ts';
import { attract, breakers, cabinet, code, instrument, invite, ranks, tutorial, type Button } from './menus.ts';
import { marks, progress } from './progress.ts';
import { clock, names, scenery } from './scene.ts';
import { levels } from './sim/levels.ts';
import sim, { cancel, finish, inDoor, jump, left, next, ready, retry, right, seats, select, start, use, type State } from './sim/index.ts';
import { soundBox } from './sound.ts';

type Screen = 'splash' | 'title' | 'mode' | 'levels' | 'help' | 'play' | 'menu' | 'lobby' | 'results';
type Mode = 'solo' | 'local' | 'online';
const controls = [['KeyA', 'KeyD', 'KeyW', 'KeyS'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']];
const codes = new Set([...controls.flat(), 'Space', 'Enter', 'Escape', 'KeyP', 'KeyM', 'KeyR', 'Tab']);
const votes = new Map([[next, 'Next'], [retry, 'Retry'], [finish, 'Finish']]);

export const mount: Mount = (canvas, game, launch) => {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const menu = document.createElement('canvas');
  menu.width = canvas.width;
  menu.height = canvas.height;
  const ink = workshop(ctx);
  const front = workshop(ctx);
  const a = workshop(menu.getContext('2d', { willReadFrequently: true })!);
  const { draw: paint, hints, impact } = scenery(ctx);
  const sound = soundBox();
  const save = progress();
  const buttons: Button[] = [];
  const held = new Set<string>();
  const taps = new Map<string, number>();
  let mode: Mode = 'solo';
  let screen: Screen = 'splash';
  let active: Seat = 0;
  let focus = 0;
  let dirty = true;
  let highlight = true;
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
  const history: Phase[] = [];
  if (import.meta.env.MODE === 'e2e') Object.assign(window, {
    volt: {
      get status() { return status; }, phases: history,
      get frames() { return frames; }, get state() { return world; },
      get screen() { return screen; }, get active() { return active; },
      get def() { return levels[world.level]; },
    },
  });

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
  function toggle() {
    sound.toggle();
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
    buttons.push({ label, x, y, w, h, run });
    a.key(x, y, w, h, label, red, size);
  }
  function back(label: string, run: () => void) {
    a.stamp(label, 480, 512, 17, a.cream, label.length * 12, 0.8);
    buttons.push({ label, x: 480, y: 512, w: 168, h: 32, run });
  }
  function menuSound() {
    a.toggle(898, 580, 'SOUND', sound.enabled);
    buttons.push({ label: 'Sound', x: 898, y: 580, w: 92, h: 38, run: toggle });
  }
  function title() {
    a.title();
    button('PLAY', 480, 284, 192, 64, () => show('mode'), true, 36);
    button('LEVELS', 480, 360, 190, 46, () => show('levels'), false, 21);
    button('HOW TO PLAY', 480, 421, 205, 46, () => show('help'), false, 20);
    button('MORE GAMES', 480, 482, 202, 46, () => location.assign(import.meta.env.BASE_URL), false, 20);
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
      a.glow(480, 199, 295, '#ffbe4a', 0.28);
      a.volt(221, 239, 0.52, 0.16);
      a.moss(737, 249, 0.56, -0.13);
      a.stamp('DAYBREAK', 480, 185, 31, '#ffdd72');
      a.type('The greenhouse is humming again.', 480, 361, 21);
      button('PLAY AGAIN', 289, 437, 172, 54, () => play(0), true, 20);
    } else a.stamp(levels[world.level].name.toUpperCase(), 480, 192, 25);
    ranks(a, world, 251, performance.now() - entered);
    const saved = save.best[world.level]!;
    const best = marks(world.level, saved);
    a.type(`Best time: ${clock(saved.time)} (${best.time})      Gems: ${saved.gems}/${best.total} (${best.gems})`, 480, 310, 21);
    const online = mode === 'online';
    if (online) {
      const picks = world.votes;
      a.type(`You: ${votes.get(picks[active]) ?? 'Choose'}     Partner: ${votes.get(picks[1 - active]) ?? 'Choosing…'}`, 480, 367, 21, '#ffda6f');
    } else if (!last) a.type(`Target time: ${levels[world.level].par} s`, 480, 365, 20);
    if (!last) button('NEXT', 289, 437, 157, 54, () => online ? vote(next) : play(world.level + 1));
    button('RETRY', 480, 437, 157, 54, () => online ? vote(retry) : play(world.level), false);
    button(online ? 'FINISH' : 'LEVELS', 671, 437, 157, 54, () => online ? vote(finish) : show('levels'), false);
    back('MAIN MENU', home);
  }
  function refresh() {
    buttons.length = 0;
    const surface = menu.getContext('2d')!;
    surface.clearRect(0, 0, 960, 616);
    if (screen === 'splash') {
      a.B(0, 0, 960, 616, '#0e1116');
      a.bolt(453, 242, 2.3, '#ffbf50');
      a.brassleaf(508, 242, 2.4, '#bbde57');
      a.stamp('BENT PIN', 480, 326, 41);
      a.stamp('AND BUD', 480, 375, 24, '#bbde57');
      buttons.push({ label: 'Skip', x: 480, y: 308, w: 960, h: 616, run: () => show('title') });
    } else if (screen === 'title') title();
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
      a.type(mode === 'online' ? 'Choose a level for both players.' : mode === 'solo' ? 'Solo   •   Space swaps heroes' : 'Two players   •   WASD and arrows', 480, 480, 17, '#ffdc86');
      back(mode === 'online' ? 'LEAVE' : 'BACK', home);
    } else if (screen === 'lobby') lobby();
    else if (screen === 'results') results();
    else if (screen === 'menu') {
      cabinet(a, mode === 'online' ? 'ONLINE' : 'PAUSED');
      a.type(levels[world.level].hint, 480, 184, 21, a.cream, 700, 'Arial', 601);
      button('RESUME', 480, 246, 240, 57, pause);
      button('RETRY', 480, 318, 240, 52, restart, false);
      if (mode === 'online') {
        button('FORFEIT', 480, 390, 240, 52, () => session?.forfeit(), false);
        a.type('The match keeps running.', 480, 450, 18);
      } else button('LEVELS', 480, 390, 240, 52, () => show('levels'), false);
      back('MAIN MENU', home);
    }
    if (screen !== 'splash') menuSound();
    if (screen === 'title' || screen === 'lobby') a.grain();
    dirty = false;
    if (focus >= buttons.length) focus = 0;
    canvas.setAttribute('aria-label', `Volt & Moss: ${screen}. ${buttons[focus]?.label ?? ''}`);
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
    highlight = true;
  }
  function handleFocus(index: number) {
    focus = index;
    highlight = true;
    canvas.setAttribute('aria-label', `Volt & Moss: ${screen}. ${buttons[focus]?.label ?? ''}`);
  }
  function hit(event: MouseEvent) {
    if (!buttons.length) prepareMenu();
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 960, rect.height / 616);
    const x = (event.clientX - rect.left - rect.width / 2) / scale + 480;
    const y = (event.clientY - rect.top - rect.height / 2) / scale + 308;
    if (screen === 'play') return y < 40 && x > 764 ? x < 858 ? -2 : -3 : -1;
    return buttons.findIndex(b => Math.abs(b.x - x) <= b.w / 2 && Math.abs(b.y - y) <= b.h / 2);
  }
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  canvas.addEventListener('pointermove', e => {
    const hover = hit(e);
    canvas.style.cursor = hover !== -1 ? 'pointer' : 'default';
    if (hover >= 0 && hover !== focus) handleFocus(hover);
  }, opts);
  canvas.addEventListener('click', e => {
    sound.unlock();
    const target = hit(e);
    if (target !== -1) sound.click();
    if (target === -2) restart();
    else if (target === -3) pause();
    else buttons[target]?.run();
  }, opts);
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || !codes.has(e.code) ||
      (e.target instanceof HTMLElement && e.target.matches('input,textarea,button,a,[contenteditable]'))) return;
    e.preventDefault();
    if (e.repeat) return;
    sound.unlock();
    const code = e.code;
    if (code === 'KeyM') return toggle();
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
  function frame(now: number) {
    if (!canvas.isConnected) {
      close();
      abort.abort();
      sound.close();
      return;
    }
    if (screen === 'splash' && now - entered > 1150) show('title');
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
      paint(world, now, mode === 'local' ? -1 : active);
      frames++;
      feedback(now);
      const asking = world.votes.indexOf(retry);
      const text = asking === active ? 'Retry requested. Press R to cancel.' : asking >= 0 ?
        'Partner wants to retry. Press R to agree.' : mode === 'solo' && session ? 'Solo practice   •   Still searching…' :
          world.ticks < 420 ? levels[world.level].hint : '';
      const note = world.level !== 0 || world.ticks >= 365 ? '' : mode === 'solo' ? '← → Move    ↑ Jump    Space Swap' :
        mode === 'local' ? 'Volt: A W D     Moss: ← ↑ →' : `${names[active]}: ← → Move    ↑ Jump`;
      hints(text || coach(), note);
    } else {
      if (screen === 'results' && now - entered < 900) dirty = true;
      if (screen === 'lobby' && status.phase === 'finished' && now - graded < 900) dirty = true;
      prepareMenu();
      const blit = highlight || screen === 'title';
      highlight = false;
      if (blit) {
        ctx.drawImage(menu, 0, 0);
        if (screen === 'levels') {
          const index = buttons[focus]?.level ?? 0;
          const record = save.best[index];
          const detail = record ? `Best: ${clock(record.time)}    Gems: ${record.gems}/${marks(index, record).total}` :
            `${levels[index].par} s target`;
          ink.type(`${levels[index].name}    /    ${detail}`, 480, 451, 21);
        }
        if (screen !== 'splash') for (const [i, item] of buttons.entries()) {
          if (item.level !== undefined || item.label === 'Sound') {
            if (i === focus) ink.B(item.x - item.w / 2, item.y - item.h / 2, item.w, item.h, null, '#ffcc53', 3, 4);
          } else ink.lampEye(item.x - item.w / 2 + 11, item.y, i === focus ? 3 : 0, 0.6);
        }
      }
      if (screen === 'title') {
        attract(front, now);
        sound.bed(0);
      }
      if (screen === 'lobby' && (status.phase === 'searching' || status.phase === 'still-searching')) {
        ink.B(417, 313, 126, 34, '#10151d', ink.ink, 3, 4);
        ink.segment(clock(Math.max(0, now - clockStart) * 0.06), 480, 330, 19);
      }
    }
    requestAnimationFrame(frame);
  }
  const query = new URLSearchParams(location.search);
  const requested = query.has('level') ?
    levels.findIndex((_, i) => query.get('level') === String(i + 1)) :
    levels.findIndex((_, i) => i % 5 === 0 && query.get('chapter') === String(i / 5 + 1));
  if (launch.mode !== 'title' && launch.mode !== 'solo') online(launch);
  else if (requested >= 0) {
    if (requested <= save.frontier()) play(requested);
    else show('levels');
  } else if (launch.mode === 'solo') play(save.frontier());
  requestAnimationFrame(frame);
};
