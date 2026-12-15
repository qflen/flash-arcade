import type { Art } from './art.ts';

function rotor(a: Art, x: number, y: number, s: number) {
  const rim = '#0d1e29';
  a.at(x, y, s);
  a.dot(0, 0, 162, '#263c47', rim, 8);
  a.dot(0, 0, 141, a.V(-145, 290, ['#192934', '#628188', '#223a44']), '#11252e', 6);
  for (let j = 0; j < 18; j++) {
    a.at(0, 0, 1, j * Math.PI / 9);
    a.dot(0, 152, 5, '#738278', '#182431', 2);
    a.P('M-12 47Q-16 105 22 137L-9 138Q-36 110 -23 45Z', '#223743', '#16222e', 2);
    a.P('M-10 59Q-11 118 21 136L7 134Q-16 101 -10 59', '#547079');
    a.end();
  }
  for (const r of [65, 101, 125]) a.dot(0, 0, r, null, rim, 2);
  a.dot(0, 0, 53, a.V(-50, 115, ['#6b756a', '#344c59', '#102131']), rim, 6);
  a.dot(0, 0, 36, null, rim, 3);
  a.bolt(0, 0, 1.7, rim, null);
  a.end();
}

function turbineHall(a: Art, id: number) {
  a.B(0, 0, 960, 616, a.V(0, 616, ['#112030', '#345362', '#0d1725']));
  for (let x = -7; x < 960; x += 80) {
    for (let y = 0; y < 616; y += 48) {
      a.B(x, y, 78, 46, a.V(y, 46, ['#8fa9af29', '#16233729']), '#101c2b73', 1, 3);
      a.L([x + 3, y + 1, x + 76, y + 1], '#97a9a938', 1.5);
    }
  }
  for (const x of [43, 481, 908]) {
    a.B(x - 16, 0, 32, 616, a.X(x - 16, 32, ['#122536', '#4c6466', '#1c2d39']), '#081323', 3);
    for (let j = 0; j < 5; j++) a.iron(x - 20, 104 + j * 123, 40, 17);
    for (const side of [-1, 1]) {
      a.at(x, 49, side, 0, 1);
      a.P('M10 156V0H162Q60 19 10 156', '#202c39', '#111c2a', 4);
      for (let i = 0; i < 4; i++) a.dot(30 + i * 19, 18, 4, '#75868a');
      a.end();
    }
  }
  rotor(a, 252, id % 2 ? 284 : 369, id % 2 ? 1.1 : 0.9);
  rotor(a, 700, id % 2 ? 386 : 241, id % 2 ? 0.84 : 1.23);
  for (let j = 0; j < 3; j++) {
    a.wire(`M-10 ${462 + j * 20}H225L295 ${392 + j * 20}H431L522 ${483 + j * 20}H971`, 12, '#284350', '#708788');
  }
  a.B(0, 0, 960, 616, a.V(0, 616, ['#081625ce', '#06213561', '#080e1cc6']));
}

function nursery(a: Art, id: number) {
  a.B(0, 0, 960, 616, a.V(0, 560, ['#174245', '#629467', '#c4985f', '#203d2f']));
  const sun = id % 2 ? 730 : 228;
  a.glow(sun, 217, 224, '#fff19c', 0.88);
  a.dot(sun, 217, 57, '#fff8bf');
  for (let j = 0; j < 32; j++) {
    a.fern(j * 32, 590, 1.5 + 0.6 * Math.sin(j * 37), Math.sin(j * 4), ['#345135', '#597848', '#9d9f5c'], null);
  }
  for (let x = -70; x < 960; x += 138) {
    a.at(x, 0);
    a.B(0, 0, 138, 569, '#bce9e224', '#1e4035', 7);
    a.P('M4 289L134 62V93L4 320ZM4 349L134 120V134L4 363Z', '#efffcc36');
    for (let j = 0; j < 17; j++) {
      const u = 12 + (j * 31 + x) % 118, v = 83 + (j * 109 + x) % 415;
      a.E(u, v, 3, 6, '#16372829', '#dbefca66', 0.8);
      a.dot(u + 0.5, v + 3, 1.1, '#f9ffee');
    }
    a.end();
  }
  for (const y of [153, 327, 509]) a.L([0, y, 960, y], '#253e33', 7);
  for (const x of [72, 487, 888]) {
    a.L(`M${x} 18V580M${x - 168} 44Q${x} 51 ${x} 238Q${x} 51 ${x + 168} 44`, '#132c27', 15);
    a.L([x + 5, 40, x + 5, 560], '#51704a', 2);
  }
  for (const [x, y] of [[162, 199], [548, 123], [847, 279], [365, 212]]) {
    a.L([x - 33, y, x, 0, x + 33, y], '#142e28', 3);
    a.pot(x, y, 0.28);
    for (let j = 0; j < 5; j++) a.fern(x, y, 0.32 + j * 0.033, -1.6 + j * 0.79);
    a.vine(`M${x + 22} ${y}q-4 40 12 74`, x + 34, y + 74, 0.55);
  }
  a.B(0, 0, 960, 616, a.V(0, 616, ['#102426b8', '#112c29a6', '#0a1c22da']));
  for (const x of [0, 960]) {
    for (let i = 0; i < 8; i++) a.fern(x, 25 + i * 77, 0.8, x ? -2.5 : 2.7,
      ['#0b231d', '#173529', '#3d512c'], '#14261e');
  }
}

function windingRoom(a: Art, id: number) {
  a.B(0, 0, 960, 616, a.V(0, 616, ['#25192c', '#6b3a37', '#281829']));
  for (let j = 0; j < 5; j++) {
    const x = 86 + 198 * j, y = 136 + 62 * ((id + j) % 3);
    a.B(x - 61, 40, 122, 528, a.X(x - 58, 116, ['#170f26', '#834634', '#1e1c28']), '#1a0d1b', 5);
    a.coil(x, y, 0.58);
    a.coil(x, y + 128, 0.58);
    for (const u of [-53, 53]) {
      a.wire(`M${x + u} 0V${y + 42}`, 7, '#562421');
      for (let i = 0; i < 5; i++) a.E(x + u, y - 49 + i * 11, 17, 6, '#ad8f70', '#3a2432', 3);
    }
  }
  for (let j = 0; j < 5; j++) {
    const d = `M-15 ${335 + j * 21}H258L371 ${448 + j * 21}H602L714 ${336 + j * 21}H980`;
    a.wire(d, 13, '#7b3426', '#d68a57');
  }
  a.B(0, 0, 960, 616, '#180d20a5');
  for (const x of [37, 923]) {
    a.glow(x, 281, 188, '#e6541c', 0.38);
    for (let i = 0; i < 8; i++) {
      const y = 105 + 57 * i;
      a.B(x - 15, y, 30, 43, '#21111b', '#6d392c', 2, 6);
      a.B(x - 8, y + 5, 16, 33, a.V(y + 5, 33, ['#542525', '#d27331', '#4c2028']), null, 0, 4);
    }
  }
  if (id === 19) a.glow(480, 125, 327, '#ffbe47', 0.36);
}

function spool(a: Art, x: number, y: number, s: number) {
  a.at(x, y, s);
  a.E(0, -30, 25, 25, '#2c3540', '#121a24', 4);
  a.E(0, -30, 15, 15, '#6d4a2c', '#241a18', 3);
  for (let i = 0; i < 5; i++) a.E(0, -30, 21 - i * 2, 21 - i * 2, null, '#a5612f', 2);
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
  a.B(-26, -54, 52, 54, a.V(-54, 54, ['#5a6b6b', '#27363c', '#141d24']), '#121820', 3);
  for (let i = 0; i < 3; i++) a.L([-24, -44 + i * 16, 24, -44 + i * 16], '#7b8a86', 2);
  a.E(0, -54, 26, 5, '#465a5a', '#121820', 2);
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
  a.grain(12);
}

export function ledge(a: Art, chapter: number, x: number, y: number, w: number, h: number) {
  a.at(x, y);
  a.B(0, 2, w, h, '#101820', a.ink, 3);
  if (chapter === 1) {
    const blue = ['#bfd3d7', '#718992', '#2f4854', '#212638'];
    a.B(0, 4, w, h - 6, a.V(4, h - 6, ['#192030', '#344959', '#20232d']));
    for (let i = 3; i < w - 36; i += 36) {
      a.L([i, h - 4, i + 17, 7, i + 35, h - 4], '#111922', 9);
      a.L([i, h - 4, i + 17, 7, i + 35, h - 4], '#697f87', 5);
      a.L([i + 1, h - 6, i + 17, 6], '#adc2b8', 1);
    }
    a.B(-1, 0, w + 2, 11, a.V(0, 11, blue), a.ink, 1.5);
    a.B(1, h - 6, w - 2, 7, a.V(h - 6, 7, blue), a.ink, 1);
    a.L([1, 1, w - 2, 1], '#e8ffff', 2);
    for (let i = 11; i < w; i += 36) a.screw(i, 6, 0.55);
  } else if (chapter === 2) {
    for (let i = 1; i < w - 2; i += 46) {
      const width = Math.min(46, w - 1 - i);
      a.B(i, 6, width, h - 9, a.V(6, h - 9, ['#516d4e', '#3c7c71', '#1c403d']), '#21191c', 2);
      if (width > 28) a.poly([i + 4, h - 4, i + 19, 8, i + 27, 8, i + 11, h - 4], '#c8ffeb51');
    }
    a.B(-1, -1, w + 2, 12, a.V(-1, 12, ['#ffd9a3', '#c16f46', '#7b3426']), a.ink, 2, 2);
    a.L([1, 1, w - 1, 1], '#ffe9b7', 2);
    for (let i = 26; i < w - 9; i += 54) {
      for (let j = 0; j < 4; j++) a.leaf(i, 1, 0.22 + j * 0.03, -1.3 + j * 0.86);
      if (i % 4) a.fungus(i, 1, 0.19, -0.2);
    }
    for (let i = 21; i < w - 9; i += 137) a.vine(`M${i + 3} 3Q${i - 4} ${h / 2} ${i} ${h}`, i, h, 0.31);
  } else {
    a.B(0, 1, w, h, '#351828', a.ink, 2);
    for (let v = 5; v < h - 3; v += 9) {
      a.B(0, v, w, 9, a.V(v, 9, ['#923f2e', '#e4853d', '#71301f', '#441926']), '#150d1d', 1);
    }
    a.B(0, 0, w, 9, a.V(0, 9, ['#fff0a9', '#ebac50', '#a34722']), a.ink, 1.5);
    a.L([2, 1, w - 2, 1], '#fff4bb', 2);
    for (let u = 15; u < w - 20; u += 53) {
      a.B(u, 4, 12, h - 3, a.X(u, 12, ['#65413a','#d9c99a','#69423e']), '#2b171d', 2);
      a.screw(u + 6, 10, 0.64);
    }
  }
  a.rag(1, 1, w - 2, h - 2, w / 2, 0.2);
  for (const u of [7, w - 7]) {
    a.B(u - 6, 1, 12, h - 2, a.V(0, h, a.steel), a.ink, 2, 2);
    a.screw(u, 7, 0.63);
    a.screw(u, h - 7, 0.63);
  }
  a.end();
}
