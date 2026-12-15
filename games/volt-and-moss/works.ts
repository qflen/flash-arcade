import type { Art } from './art.ts';

let salt = 2051;
function r(n = 1) {
  salt = (Math.imul(salt, 1664525) + 1013904223) >>> 0;
  return (salt / 4294967296) * n;
}

function rotor(a: Art, x: number, y: number, s: number) {
  const rim = '#101f29';
  a.at(x, y, s);
  a.dot(0, 0, 162, '#2b414c', rim, 7);
  a.dot(0, 0, 141, '#1b2c36', '#0f2230', 5);
  for (let j = 0; j < 16; j++) {
    a.at(0, 0, 1, j * Math.PI / 8);
    a.P('M-12 47Q-16 105 22 137L-9 138Q-36 110 -23 45Z', '#38505c', '#132531', 2);
    a.P('M-10 59Q-11 118 21 136L7 134Q-16 101 -10 59', '#557881');
    a.dot(0, 150, 4, '#7f8f84', '#16232f', 2);
    a.end();
  }
  for (const r of [65, 101, 125]) a.dot(0, 0, r, null, rim, 2);
  a.dot(0, 0, 53, '#4e5f59', rim, 6);
  a.dot(0, 0, 53, '#7f8f84', null, 0);
  a.dot(0, 0, 36, null, rim, 3);
  a.bolt(0, 0, 1.7, rim, null);
  a.end();
}

function turbineHall(a: Art, id: number) {
  a.B(0, 0, 960, 616, '#121b22');
  const plates = ['#26333c', '#22303a', '#2a3740', '#1e2b33'];
  for (let y = -10; y < 616; y += 124) {
    for (let x = -30; x < 960; x += 164) {
      a.B(x, y, 160, 120, plates[Math.floor(Math.random() * 0) + ((x / 164 + y / 124) % 4 + 4) % 4]);
      a.L([x, y + 118, x + 160, y + 118], '#0b131a', 3);
      a.L([x, y + 1, x + 160, y + 1], '#33505c55', 1.5);
      for (const u of [x + 9, x + 150]) for (const v of [y + 9, y + 108]) a.dot(u, v, 1.8, '#5d7078');
    }
  }
  for (const x of [43, 481, 908]) {
    a.B(x - 17, 0, 34, 616, '#1a242b');
    a.L([x - 11, 0, x - 11, 616], '#2f424c', 3);
    a.L([x + 11, 0, x + 11, 616], '#0d151b', 3);
    for (let j = 0; j < 6; j++) a.iron(x - 21, 88 + j * 100, 42, 15);
  }
  rotor(a, 252, id % 2 ? 284 : 369, id % 2 ? 1.1 : 0.9);
  rotor(a, 700, id % 2 ? 386 : 241, id % 2 ? 0.84 : 1.23);
  for (let j = 0; j < 3; j++) {
    a.wire(`M-10 ${452 + j * 22}H225L295 ${382 + j * 22}H431L522 ${473 + j * 22}H971`, 10, '#2a3a42', '#5d7078', '#0a1218');
  }
  a.L([0, 40, 960, 40], '#1b272e', 12);
  a.B(0, 0, 960, 616, '#08101850');
  a.B(0, 0, 960, 616, a.V(0, 616, ['#050c1260', '#0b1a2220', '#050b1160']));
}

function nursery(a: Art, id: number) {
  a.B(0, 0, 960, 566, '#14302a');
  for (let y = -12; y < 566; y += 62) {
    for (let x = -40; x < 960; x += 96) {
      a.B(x, y, 92, 58, ['#1b4038', '#17382f', '#1f4740', '#152f28'][Math.floor(r(4))]);
      a.L([x, y + 56, x + 92, y + 56], '#0d211c', 2);
      a.L([x, y + 1, x + 92, y + 1], '#2f5f5055', 1);
    }
  }
  const sun = id % 2 ? 726 : 232;
  a.dot(sun, 196, 46, '#f6f6c8');
  for (let j = 0; j < 9; j++) {
    const x = -40 + j * 120;
    a.B(x, 0, 12, 566, '#123028');
    a.L([x + 3, 0, x + 3, 566], '#3d6b52', 2);
    for (let v = 30; v < 540; v += 92) a.B(x - 10, v, 32, 8, '#1a3d31');
  }
  for (const y of [150, 322, 502]) {
    a.B(0, y, 960, 10, '#16382e');
    a.L([0, y, 960, y], '#4a7355', 1.5);
    for (let x = 20; x < 940; x += 68) a.dot(x, y + 5, 2, '#2c5a44');
  }
  for (let j = 0; j < 16; j++) {
    const x = 30 + j * 58;
    a.L([x, 502, x + r(10) - 5, 468 - r(22)], '#1d4a36', 3);
    a.leaf(x + 3, 470 - r(14), 0.34 + r(0.2), r(3), ['#2f6b3a', '#4c9a3e', '#9cc85a'], null);
  }
  for (const [x, y] of [[162, 199], [548, 123], [847, 279], [365, 212]]) {
    a.L([x - 33, y, x, 0, x + 33, y], '#142e28', 3);
    a.pot(x, y, 0.3);
    for (let j = 0; j < 4; j++) a.fern(x, y, 0.32 + j * 0.04, -1.6 + j * 0.9);
  }
  a.B(0, 0, 960, 616, a.V(0, 616, ['#08171270', '#0f282258', '#06141088']));
  for (const x of [0, 960]) {
    for (let i = 0; i < 6; i++) a.fern(x, 25 + i * 96, 0.8, x ? -2.5 : 2.7, ['#0b231d', '#173529', '#3d512c'], '#14261e');
  }
}

function windingRoom(a: Art, id: number) {
  a.B(0, 0, 960, 616, '#241520');
  for (let y = -10; y < 616; y += 74) {
    for (let x = -40; x < 960; x += 132) {
      a.B(x, y, 128, 70, ['#5c2a1d', '#672f20', '#4e2418', '#713623'][Math.floor(r(4))]);
      a.L([x, y + 68, x + 128, y + 68], '#180d12', 2.5);
      a.L([x, y + 2, x + 128, y + 2], '#8a4a2e66', 1.5);
      for (const u of [x + 8, x + 118]) a.dot(u, y + 8, 1.8, '#2a161a');
    }
  }
  for (let j = 0; j < 5; j++) {
    const x = 86 + 198 * j, y = 136 + 62 * ((id + j) % 3);
    a.B(x - 58, 40, 116, 528, '#1a1018');
    a.coil(x, y, 0.58);
    a.coil(x, y + 128, 0.58);
    for (const u of [-50, 50]) {
      a.wire(`M${x + u} 0V${y + 42}`, 6, '#562421', '#a8543a', '#140b10');
      for (let i = 0; i < 5; i++) a.E(x + u, y - 49 + i * 11, 16, 5, '#8a5f42', '#331d22', 2.5);
    }
  }
  for (let j = 0; j < 4; j++) {
    const d = `M-15 ${345 + j * 26}H258L371 ${452 + j * 26}H602L714 ${346 + j * 26}H980`;
    a.wire(d, 11, '#7b3426', '#c47a4a', '#170c11');
  }
  a.B(0, 0, 960, 616, '#170c1a70');
  for (const x of [37, 923]) {
    for (let i = 0; i < 8; i++) {
      const y = 105 + 57 * i;
      a.B(x - 15, y, 30, 43, '#1a1018', '#6d392c', 2, 6);
      a.B(x - 8, y + 5, 16, 33, '#c2673a', null, 0, 4);
    }
  }
  if (id === 19) a.B(0, 0, 960, 616, '#ffbe4722');
}

function spool(a: Art, x: number, y: number, s: number) {
  a.at(x, y, s);
  a.E(0, -30, 25, 25, '#3a4450', '#121a24', 4);
  a.E(0, -30, 15, 15, '#755034', '#241a18', 3);
  for (let i = 0; i < 4; i++) a.E(0, -30, 20 - i * 3, 20 - i * 3, null, '#a5612f', 2);
  a.B(-24, -6, 48, 8, '#3a2a24', '#141019', 2, 2);
  a.end();
}

function ladder(a: Art, x: number, y: number, s: number, lean: number) {
  a.at(x, y, s, lean);
  for (const u of [-13, 13]) a.B(u - 3, -150, 6, 152, '#6c4a2f', '#1b1319', 2);
  for (let i = 0; i < 7; i++) a.B(-14, -142 + i * 21, 28, 4, '#8d6440', '#1b1319', 1.5);
  a.end();
}

function drum(a: Art, x: number, y: number, s: number) {
  a.at(x, y, s);
  a.B(-26, -54, 52, 54, '#4c5c5e', '#121820', 3);
  a.B(-26, -54, 22, 54, '#62716f');
  for (let i = 0; i < 3; i++) a.L([-24, -44 + i * 16, 24, -44 + i * 16], '#89958d', 2);
  a.E(0, -54, 26, 5, '#5b6c68', '#121820', 2);
  a.stamp('OIL', 0, -26, 10, '#e0b463', 24);
  a.end();
}

export function interior(a: Art, id: number) {
  if (id < 10) turbineHall(a, id);
  else if (id < 15) nursery(a, id);
  else windingRoom(a, id);
  for (const x of [291, 668]) a.lamp(x, 82, 0.73);
  const side = id % 2 ? 1 : -1;
  if (id >= 5 && id <= 9) {
    spool(a, side > 0 ? 915 : 60, 468, 1.05);
    if (id % 3 === 0) drum(a, side > 0 ? 60 : 905, 470, 1);
    ladder(a, side > 0 ? 24 : 930, 300, 0.9, side * 0.16);
  } else if (id >= 10 && id <= 14) {
    spool(a, side > 0 ? 40 : 922, 300, 0.8);
    ladder(a, side > 0 ? 928 : 30, 246, 0.8, -side * 0.2);
  } else {
    drum(a, side > 0 ? 26 : 934, 300, 0.92);
    if (id % 2) spool(a, 38, 148, 0.7);
  }
}

export function ledge(a: Art, chapter: number, x: number, y: number, w: number, h: number) {
  a.at(x, y);
  a.B(0, 2, w, h, '#0d141c', a.ink, 3);
  if (chapter === 1) {
    a.B(0, 3, w, h - 2, '#2c3941');
    for (let v = 6; v < h - 3; v += 15) {
      for (let i = -r(20); i < w; i += 34) {
        const left = Math.max(1, i + 1),
          right = Math.min(w - 1, i + 32);
        if (right - left < 7) continue;
        a.B(left, v, right - left, 12, ['#38474f', '#3f4e57', '#333f47'][Math.floor(r(3))]);
      }
      a.L([0, v + 13, w, v + 13], '#1a252b', 1.5);
    }
    a.B(-1, 0, w + 2, 9, '#8ea4a8', '#33454c', 1.5, 1);
    a.L([2, 1, w - 3, 1], '#d4e4e2', 1.5);
    for (let i = 14; i < w - 6; i += 30) a.dot(i, 5, 1.7, '#2c3d44');
    a.B(0, h - 4, w, 4, '#1b262c');
  } else if (chapter === 2) {
    for (let i = 1; i < w - 2; i += 46) {
      const width = Math.min(46, w - 1 - i);
      a.B(i, 6, width, h - 9, (i / 46) % 2 ? '#3f6b64' : '#356057', '#21191c', 2);
      if (width > 28) a.B(i + 4, 8, 9, h - 13, '#8fd8c038');
    }
    a.B(-1, -1, w + 2, 12, '#cd7f4a', a.ink, 2, 2);
    a.L([2, 1, w - 2, 1], '#ffd9a3', 2);
    for (let i = 26; i < w - 9; i += 54) {
      for (let j = 0; j < 3; j++) a.leaf(i, 1, 0.22 + j * 0.03, -1.3 + j * 0.86);
      if (i % 4) a.fungus(i, 1, 0.19, -0.2);
    }
    for (let i = 21; i < w - 9; i += 137) a.vine(`M${i + 3} 3Q${i - 4} ${h / 2} ${i} ${h}`, i, h, 0.31);
  } else {
    a.B(0, 1, w, h, '#3d1e29', a.ink, 2);
    for (let v = 5; v < h - 3; v += 9) a.B(0, v, w, 9, (v / 9) % 2 ? '#b8532c' : '#8e3f28', '#150d1d', 1);
    a.B(0, 0, w, 9, '#e2a45c', a.ink, 1.5, 2);
    a.L([2, 1, w - 2, 1], '#fff0bd', 2);
    for (let u = 15; u < w - 20; u += 53) {
      a.B(u, 4, 12, h - 3, '#6a453c', '#2b171d', 2);
      a.screw(u + 6, 10, 0.64);
    }
  }
  for (const u of [7, w - 7]) {
    a.B(u - 6, 1, 12, h - 2, a.V(0, h, a.steel), a.ink, 2, 2);
    a.screw(u, 7, 0.63);
    a.screw(u, h - 7, 0.63);
  }
  a.end();
}
