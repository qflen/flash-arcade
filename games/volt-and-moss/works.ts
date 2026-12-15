import type { Art } from './art.ts';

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
  a.B(0, 0, 960, 616, '#1b2f3e');
  for (let x = -7; x < 960; x += 80) {
    for (let y = 0; y < 616; y += 48) {
      a.B(x, y, 78, 46, (x / 80 + y / 48) % 2 ? '#253c4830' : '#101d2b40', '#0e1a2766', 1, 3);
    }
  }
  for (const x of [43, 481, 908]) {
    a.B(x - 16, 0, 32, 616, '#22353f', '#0b1622', 3);
    a.L([x - 10, 0, x - 10, 616], '#3d5762', 3);
    for (let j = 0; j < 5; j++) a.iron(x - 20, 104 + j * 123, 40, 17);
    for (const side of [-1, 1]) {
      a.at(x, 49, side, 0, 1);
      a.P('M10 156V0H162Q60 19 10 156', '#26343f', '#101c2a', 4);
      for (let i = 0; i < 4; i++) a.dot(30 + i * 19, 18, 4, '#7f9094');
      a.end();
    }
  }
  rotor(a, 252, id % 2 ? 284 : 369, id % 2 ? 1.1 : 0.9);
  rotor(a, 700, id % 2 ? 386 : 241, id % 2 ? 0.84 : 1.23);
  for (let j = 0; j < 3; j++) {
    a.wire(`M-10 ${462 + j * 20}H225L295 ${392 + j * 20}H431L522 ${483 + j * 20}H971`, 11, '#2c4854', '#6f8b8c');
  }
  a.B(0, 0, 960, 616, '#0a182640');
  a.B(0, 0, 960, 616, a.V(0, 616, ['#0715227a', '#05213538', '#080f1c86']));
}

function nursery(a: Art, id: number) {
  a.B(0, 0, 960, 560, a.V(0, 560, ['#1d5249', '#4e8a63', '#8fae6a']));
  const sun = id % 2 ? 730 : 228;
  a.glow(sun, 217, 210, '#fff19c', 0.5);
  a.dot(sun, 217, 54, '#fff6bd');
  B: for (let j = 0; j < 22; j++) a.fern(j * 44, 592, 1.3 + 0.5 * Math.sin(j * 37), Math.sin(j * 4), ['#2f5134', '#4a7145', '#87a05a'], null);
  for (let x = -70; x < 960; x += 138) {
    a.at(x, 0);
    a.B(0, 0, 138, 569, '#bce9e216', '#1e4035', 6);
    a.P('M4 289L134 62V93L4 320ZM4 349L134 120V134L4 363Z', '#efffcc22');
    a.end();
  }
  for (const y of [153, 327, 509]) {
    a.L([0, y, 960, y], '#1d3b30', 7);
    a.L([0, y - 2, 960, y - 2], '#4c6f4a', 2);
  }
  for (const x of [72, 487, 888]) {
    a.L(`M${x} 18V580`, '#132c27', 13);
    a.L(`M${x - 168} 44Q${x} 51 ${x} 238Q${x} 51 ${x + 168} 44`, '#132c27', 12);
    a.L([x + 4, 40, x + 4, 560], '#4f6f48', 2);
  }
  for (const [x, y] of [[162, 199], [548, 123], [847, 279], [365, 212]]) {
    a.L([x - 33, y, x, 0, x + 33, y], '#142e28', 3);
    a.pot(x, y, 0.28);
    for (let j = 0; j < 4; j++) a.fern(x, y, 0.32 + j * 0.04, -1.6 + j * 0.9);
    a.vine(`M${x + 22} ${y}q-4 40 12 74`, x + 34, y + 74, 0.5);
  }
  a.B(0, 0, 960, 616, a.V(0, 616, ['#0d1e1f70', '#102c2958', '#091a2088']));
  for (const x of [0, 960]) {
    for (let i = 0; i < 6; i++) a.fern(x, 25 + i * 96, 0.8, x ? -2.5 : 2.7, ['#0b231d', '#173529', '#3d512c'], '#14261e');
  }
}

function windingRoom(a: Art, id: number) {
  a.B(0, 0, 960, 616, a.V(0, 616, ['#241729', '#4c2b31', '#241725']));
  for (let j = 0; j < 5; j++) {
    const x = 86 + 198 * j, y = 136 + 62 * ((id + j) % 3);
    a.B(x - 61, 40, 122, 528, '#1f1526', '#180d1b', 5);
    a.B(x - 46, 40, 92, 528, '#38202c');
    a.coil(x, y, 0.58);
    a.coil(x, y + 128, 0.58);
    for (const u of [-53, 53]) {
      a.wire(`M${x + u} 0V${y + 42}`, 7, '#562421');
      for (let i = 0; i < 5; i++) a.E(x + u, y - 49 + i * 11, 17, 6, '#ad8f70', '#3a2432', 3);
    }
  }
  for (let j = 0; j < 5; j++) {
    const d = `M-15 ${335 + j * 21}H258L371 ${448 + j * 21}H602L714 ${336 + j * 21}H980`;
    a.wire(d, 12, '#7b3426', '#d68a57');
  }
  a.B(0, 0, 960, 616, '#1b0e2288');
  for (const x of [37, 923]) {
    a.glow(x, 281, 170, '#e6541c', 0.22);
    for (let i = 0; i < 8; i++) {
      const y = 105 + 57 * i;
      a.B(x - 15, y, 30, 43, '#21111b', '#6d392c', 2, 6);
      a.B(x - 8, y + 5, 16, 33, '#c2673a', null, 0, 4);
    }
  }
  if (id === 19) a.glow(480, 125, 300, '#ffbe47', 0.28);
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
    a.B(0, 4, w, h - 6, '#2b3b4c');
    for (let i = 3; i < w - 36; i += 36) {
      a.L([i, h - 4, i + 17, 7, i + 35, h - 4], '#14202c', 8);
      a.L([i, h - 4, i + 17, 7, i + 35, h - 4], '#5d757e', 4);
    }
    a.B(-1, 0, w + 2, 11, '#8ea4a8', a.ink, 1.5, 2);
    a.B(1, h - 6, w - 2, 7, '#5f7780', a.ink, 1);
    a.L([2, 1, w - 3, 1], '#e4f6f2', 2);
    for (let i = 11; i < w; i += 36) a.screw(i, 6, 0.55);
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
