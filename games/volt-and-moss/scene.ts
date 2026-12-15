import { workshop, type Art } from './art.ts';
import { inDoor, onPlate, seats, type State } from './sim/index.ts';
import type { Seat } from '../../net/protocol/game.ts';
import { levels, type Level } from './sim/levels.ts';
import { interior, ledge } from './works.ts';

export const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (ticks: number) => `${pad(Math.min(99, Math.floor(ticks / 3600)))}:${pad(Math.floor(ticks / 60) % 60)}`;
export const count = (mask: number) => mask.toString(2).split('1').length - 1;
export const names = ['Volt', 'Moss'];

function bake(w: number, h: number, paint: (art: Art) => void, opaque = false) {
  const buffer = document.createElement('canvas');
  buffer.width = w;
  buffer.height = h;
  const art = workshop(buffer.getContext('2d', { alpha: !opaque })!);
  paint(art);
  return buffer;
}

function pipes(a: Art, def: Level, power: number) {
  const targets: number[][] = [...def.exits, ...(def.springs ?? [])];
  if (def.lift) targets.push([def.lift[0], 60, def.lift[3]]);
  for (const [x, y, w, channel] of def.bridges ?? []) targets.push([x + w / 2, y, channel]);
  for (const [u, v, , , feed] of def.switches) if (feed) targets.push([u, v, feed]);
  for (const [x, y, bit] of [...def.switches, ...def.plates]) {
    for (const [u, v, mask] of targets) {
      if (!(mask & bit)) continue;
      const side = x < 480 ? -1 : 1;
      const elbow = u === x ? x - side * (bit === 1 ? 65 : 88) : Math.round((x + u) / 2) + 12 * Math.log2(bit);
      const out = y + 36, into = v === 60 ? v : v + 30;
      const lead = `M${x} ${y}V${out}H${elbow}V${into}H${u}V${v}`;
      const on = (power & bit) !== 0;
      a.wire(lead, targets.length > 5 ? 3 : 5, on ? '#e5931f' : '#673934', on ? '#fff189' : '#ab7957');
      a.screw(elbow, out, 0.73);
      a.screw(elbow, into, 0.73);
    }
  }
}

function garden(a: Art, id: number) {
  a.glasshouse(true);
  for (const x of [36, 124, 914, 495, 857]) {
    for (let i = 0; i < 5; i++) {
      a.fern(x + i * 12, 564, 0.5 + i * 0.14, i * 0.36 - 0.8, ['#10212b', '#19353b', '#29504a'], null);
    }
  }
  for (const x of [10, 932]) {
    a.B(x, 38, 19, 560, '#64352a', a.ink, 2);
    a.L([x + 6, 40, x + 6, 610], '#936445', 4);
    for (let y = 107; y < 596; y += 88) a.iron(x - 3, y, 25, 12);
  }
  a.lamp(270 + id * 14, 86, 0.78);
  a.lamp(716, 92, 0.82);
  a.lamp(125, id === 0 ? 340 : 247, 0.68);
  a.grain(12);
}

function foreground(a: Art, id: number) {
  const def = levels[id];
  for (const [x, y, w, h] of def.decks) {
    if (id < 5) a.bridge(x, y, w, h ?? 25, h ? 'brick' : 'girder');
    else ledge(a, Math.floor(id / 5), x, y, w, h ?? 25);
  }
  for (const [x, y, w, safe] of def.hazards) {
    if (safe !== -1) a.trench(x, y, w, safe === 0);
    else {
      a.B(x, y - 4, w, 26, a.V(y, 23, ['#745775', '#17101f', '#110e1d']), a.ink, 2);
      for (let j = 12; j < w; j += 31) a.E(x + j, y + 2, 7, 5, '#21152e', '#a48fa1', 1);
      a.stamp('TAR', x + w / 2, y + 10, 12, a.cream, 30, 1);
    }
  }
  def.exits.forEach(([x, y], seat) => a.door(x, y, !seat));
  a.iron(0, 0, 960, 39);
  for (const [x, w] of [[14, 235], [362, 144], [583, 175]]) a.B(x, 3, w, 33, '#131821', a.ink, 2, 3);
  a.type(pad(id + 1), 40, 21, 22, '#ffcf5e');
  a.stamp(def.name.toUpperCase(), 149, 20, 17, a.cream, Math.min(168, def.name.length * 13));
  for (const j of seats) a.gem(602 + j * 86, 20, !j, 0.8, false);
  a.toggle(810, 20, 'RETRY');
  a.toggle(905, 20, 'MENU');
}

export function scenery(ctx: CanvasRenderingContext2D) {
  const a = workshop(ctx);
  const heroes = seats.map(i => ['idle', 'jump'].map(pose => bake(80, 90, art => {
    art.glow(40, 48, 40, i ? '#c4ff52' : '#56dfff', 0.45);
    if (i) art.moss(40, 51, 0.222, -0.03, pose);
    else art.volt(40, 51, 0.223, 0.035, pose);
  })));
  const gems = seats.map(i => bake(54, 54, art => art.gem(27, 27, !i)));
  const lamps = seats.map(i => bake(32, 32, art => art.lampEye(16, 16, i, 0.57)));
  const plates = [false, true].map(on => bake(72, 30, art => art.plate(36, 18, on)));
  const switches = [false, true].map(on => bake(62, 64, art => art.knife(31, 61, on)));
  const arc = bake(14, 27, art => art.L([3, 24, 10, 12, 3, 15, 8, 3], '#a5ffff', 2));
  const markers = seats.map(i => bake(20, 12, art => {
    art.poly([3, 2, 17, 2, 10, 9], i ? '#dafa52' : '#79fafa', art.ink, 2);
  }));
  const shadow = bake(44, 10, art => art.E(22, 5, 19, 3, '#190d1baf'));
  const box = bake(50, 50, art => art.crate(25, 47));
  const lift = bake(126, 620, art => art.lift(63, 580));
  const bursts = seats.map(() => ({ x: 0, y: 0, start: -1000, pickup: false, landed: -1000 }));
  function impact(seat: Seat, now: number, x: number, y: number, pickup: boolean) {
    const fx = bursts[seat];
    if (!pickup) fx.landed = now;
    if (pickup || !fx.pickup || now - fx.start > 300) Object.assign(fx, { start: now, x, y, pickup });
  }
  let level = -1, power = -1;
  let back: HTMLCanvasElement, front: HTMLCanvasElement, room: HTMLCanvasElement;
  let hud: HTMLCanvasElement;
  let hudKey = '';
  let banner: HTMLCanvasElement | undefined;
  let reminder: HTMLCanvasElement | undefined;
  let previousHint = '', previousControls = '';
  function hints(text: string, controls: string) {
    if (text !== previousHint) {
      previousHint = text;
      banner = text ? bake(750, 33, art => {
        art.B(2, 2, 746, 29, '#15191ff2', '#907552', 1.5, 3);
        art.type(text, 375, 17, 17, art.cream, 700, 'Arial', 709);
      }) : undefined;
    }
    if (controls !== previousControls) {
      previousControls = controls;
      reminder = controls ? bake(394, 41, art => {
        art.B(2, 2, 390, 37, '#161821db', '#93774f', 1.5, 3);
        art.type(controls, 197, 21, 19);
      }) : undefined;
    }
    if (banner) ctx.drawImage(banner, 105, 579);
    if (reminder) ctx.drawImage(reminder, 283, 69);
  }
  function draw(s: State, now: number, controlled: number) {
    const def = levels[s.level];
    if (level !== s.level) {
      level = s.level;
      back = bake(960, 616, art => level < 5 ? garden(art, level) : interior(art, level), true);
      front = bake(960, 616, art => foreground(art, level));
      room = document.createElement('canvas');
      room.width = 960;
      room.height = 616;
      power = -1;
    }
    if (power !== s.power) {
      power = s.power;
      const buffer = room.getContext('2d', { alpha: false })!;
      buffer.drawImage(back, 0, 0);
      const art = workshop(buffer);
      pipes(art, def, power);
      buffer.drawImage(front, 0, 0);
      for (const [x, y, width, feed] of def.bridges ?? []) art.catwalk(x, y, width, (power & feed) === feed);
      for (const [x, y, feed] of def.springs ?? []) art.spring(x, y, (power & feed) === feed);
      for (const [x, y, mask] of def.exits) {
        buffer.drawImage(lamps[+((power & mask) === mask)], x - 16, y - 94);
      }
    }
    ctx.drawImage(room, 0, 0);
    if (def.lift) {
      const x = def.lift[0] - 63;
      ctx.drawImage(lift, 0, 40, 126, 39, x, 40, 126, 39);
      ctx.drawImage(lift, 0, 78, 126, s.lift - 92, x, 78, 126, s.lift - 92);
      ctx.drawImage(lift, 0, 566, 126, 44, x, s.lift - 14, 126, 44);
    }
    if (def.crate) ctx.drawImage(box, s.box - 25, def.crate[1] - 47);
    for (const [x, y, bit, owner, feed = 0] of def.switches) {
      const on = !!(s.latch & bit);
      if (def.bridges?.some(([u, v, width]) => v === y && x >= u && x <= u + width)) {
        a.B(x - 24, y - 51, 48, 53, '#211c28', '#797568', 2, 3);
      }
      ctx.drawImage(switches[+on], x - 31, y - 61);
      ctx.drawImage(lamps[+on], x - 16, y - 10);
      const markX = x + (on ? 14 : -14);
      a.dot(markX, y - 34, 11, '#1b1d29', '#c78b56', 1.5);
      if (owner) a.brassleaf(markX, y - 34, 0.46, '#bdff62');
      else a.bolt(markX, y - 34, 0.54, '#7cffff');
      if (!on && s.heroes.some(h => h.y === y && Math.abs(h.x - x) <= 38)) {
        const h = s.heroes[owner];
        const message = h.y !== y || Math.abs(h.x - x) > 38 ? names[owner].toUpperCase() :
          (s.power & feed) !== feed ? 'NO POWER' : 'DOWN';
        a.stamp(message, x, y - 73, 14, a.cream, 12 * message.length, 1);
      }
    }
    for (const [x, y] of def.plates) ctx.drawImage(plates[+onPlate(s, x, y)], x - 36, y - 18);
    for (const [x, y, w, safe] of def.hazards) {
      if (safe === 0) {
        const u = x + 16 + Math.floor(now / 85) * 37 % (w - 32);
        ctx.drawImage(arc, u - 3, y - 22);
      }
    }
    const key = `${clock(s.ticks)}:${s.heroes[0].gems}:${s.heroes[1].gems}:${level}`;
    if (hudKey !== key) {
      hudKey = key;
      hud = bake(403, 39, art => {
        art.segment(clock(s.ticks), 76, 19, 21);
        for (const i of seats) art.type(`${count(s.heroes[i].gems)}/${def.gems[i].length}`, 279 + i * 86, 21, 19);
      });
    }
    ctx.drawImage(hud, 358, 0);
    for (const i of seats) {
      const h = s.heroes[i];
      const [u, v] = def.exits[i];
      if (inDoor(s, i)) a.glow(u, v - 40, 60, i ? '#baff4b' : '#5ffaff', 0.75);
      def.gems[i].forEach(([x, y], j) => {
        if (!(h.gems & (1 << j))) ctx.drawImage(gems[i], x - 27, y - 27 + 3 * Math.sin(now / 240 + j));
      });
      const stride = h.grounded && h.vx ? Math.sin(now / 47) : 0;
      const gone = s.death === i + 1;
      if (h.grounded) ctx.drawImage(shadow, h.x - 22, h.y - 5);
      const fx = bursts[i];
      const settle = h.grounded ? Math.max(0, 1 - (now - fx.landed) / 130) * 0.15 : 0;
      const scale = gone ? s.hold / 45 : 1;
      const look = (i ? -1 : 1) * h.face;
      a.at(h.x, h.y - Math.abs(stride) * 3, look * scale * (1 + settle), gone ? s.hold / 5 : stride * 0.09, scale * (1 - settle));
      ctx.drawImage(heroes[i][h.grounded ? 0 : 1], -40, -77);
      a.end();
      const t = (now - fx.start) / (fx.pickup ? 390 : 210);
      if (t >= 0 && t < 1) {
        a.wash(1 - t);
        for (let j = 0; j < 8; j++) {
          const angle = (j + 0.5) * Math.PI / 4;
          const x = fx.x + Math.cos(angle) * (13 + t * (fx.pickup ? 42 : 18));
          const y = fx.y + (fx.pickup ? Math.sin(angle) * t * 30 - t * 30 : -Math.abs(Math.sin(angle)) * t * (1 - t) * 49);
          a.at(x, y, 1, angle + t * 3);
          if (i) a.E(0, 0, 4, 1.8, '#c6f547', '#436432', 0.8);
          else a.B(-3, -1, 6, 2.5, fx.pickup ? '#89ffff' : '#ffbe48');
          a.end();
        }
        a.end();
      }
      if (controlled === i && !gone) {
        const top = h.y - 66 + 2 * Math.sin(now / 150);
        ctx.drawImage(markers[i], h.x - 10, top - 2);
      }
    }
  }
  return { draw, hints, impact };
}
