import { ink, white, rand, resetSeed, at, G, oval, dot, box, path, clip, poly, text, FW } from './pen';

// Flat vector clouds: two tones, one hard shadow edge, no airbrush.
export function cloud(x: number, y: number, s: number) {
  at(x, y, s, () => {
    path(
      'M-162 8 Q-158 0 -136 2 Q-118 -14 -99 -9 Q-83 -45 -54 -30 Q-30 -81 13 -55 Q27 -48 31 -34 Q68 -46 77 -15 Q105 -23 114 1 Q149 -1 157 10 L83 13 L94 17 L-58 16 L-32 12Z',
      '#fdfef4',
    );
    path(
      'M-107 1 Q-92 -35 -58 -23 Q-46 -49 -20 -48 Q-48 -41 -41 -19 Q-61 -18 -62 -9 Q-86 -15 -107 1Z',
      '#ffffff',
    );
    path('M-120 14 Q-40 8 120 13 L120 17 Q-40 20 -120 18Z', '#c6e3ea');
  });
}

export function daisy(x: number, y: number, s: number, a = 0) {
  at(
    x,
    y,
    s,
    () => {
      path('M0 0 Q20 48 -18 139', null, '#4d7c3c', 5);
      path('M6 84 Q-33 75 -34 47 Q2 51 6 84 M9 59 Q11 27 49 21 Q36 53 9 59', '#79b239', '#4d7c3c', 1.5);
      for (let i = 0; i < 10; i++)
        at(0, 0, 1, () => oval(0, -22, 9, 21, '#fffdf0', '#a7ad91', 1.2), i * 0.628);
      dot(0, 0, 16, '#f9cf2c', '#c17c2a', 1.6);
      for (let j = 0; j < 8; j++) {
        let a = j * 2.4;
        dot(Math.cos(a) * j * 1.4, Math.sin(a) * j * 1.4, 1.5, '#e0a11f');
      }
    },
    a,
  );
}

// A three-tier terrace of flat dot spectators, the period way: bands of colour
// with rail bars across them, no per-fan drawing at this scale.
function terraces(top: number, bottom: number) {
  const tiers = 3,
    band = (bottom - top) / tiers,
    shirts = ['#c4564a', '#4d7f8f', '#d9a03f', '#7c6a9a', '#6d9a55', '#b96a85', '#3d5f7c', '#c9c0a0'];
  for (let t = 0; t < tiers; t++) {
    const y = top + t * band;
    box(0, y, FW, band, ['#4d5a66', '#55626d', '#5c6a74'][t]);
    box(0, y, FW, 2, '#464f5c');
    for (let row = 0; row < 4; row++)
      for (let x = (t + row) % 2 ? 3 : 8; x < FW; x += 9.4) {
        const cx = x + rand(2.4),
          cy = y + 7 + row * ((band - 9) / 4) + rand(2.4);
        dot(cx, cy, 3.1, shirts[Math.floor(rand(shirts.length))]);
        dot(cx, cy - 3.4, 2.3, rand() > 0.55 ? '#f0cfae' : '#e2b48f');
      }
    box(0, y + band - 7, FW, 7, '#3f4954');
    box(0, y + band - 7, FW, 1.6, '#8f9aa4');
  }
}

function pylons() {
  for (const i of [0, 1]) {
    at(i ? FW : 0, 0, i ? -1 : 1, () => {
      path('M6 250 L40 30 L54 30 L96 250Z', '#2b3b4a');
      path('M40 30 L54 30 L96 250 L88 250Z', '#1d2b37');
      box(30, 22, 34, 12, '#33465a', ink, 1.6);
      for (let j = 0; j < 3; j++) box(34 + j * 10, 25, 6, 6, '#fdf3ae');
      path('M12 250 L48 250 L82 60 L64 60Z', '#ffffff12');
    });
  }
}

const ads = [
  ['MULCHMORE', '#d8ecbd', '#2f6b3c'],
  ['GRUB UNITED', '#6d3449', '#ffe8b7'],
  ['PEA SHOOT!', '#f0ce60', '#2f5c33'],
  ['DORIS MARROWS', '#2f6473', '#fff0c2'],
  ['WORM FM', '#cd6440', '#fff1c5'],
  ['MULCHMORE', '#d8ecbd', '#2f6b3c'],
] as const;

function boards() {
  box(0, 358, FW, 37, '#3c5347');
  for (let i = 0; i < 6; i++)
    at(160 * i, 361, 1, () => {
      const [t, back, face] = ads[i];
      box(1, 0, 158, 29, back, '#243a3c', 1.4);
      box(2, 1, 156, 2.4, '#ffffff8c');
      text(t, 79, 15, 15, face, 138, face, 0.5, 0.1, i === 3 ? 'Georgia,serif' : undefined);
    });
  box(0, 390, FW, 4, '#20342a');
}

export function garden(menu = false) {
  resetSeed(9252);
  box(0, 0, FW, 396, G(0, 210, '#2b93d8', '#7fd0ef', '#c4ecf3', '#f6f3cf'));
  cloud(96, 78, 0.94);
  cloud(268, 120, 0.52);
  cloud(548, 168, 1.16);
  cloud(846, 76, 1.1);
  // Distant hedge, then the fete's bunting line, then the terracing.
  box(0, 196, FW, 22, '#7fb08f');
  for (let x = -30; x < FW + 40; x += 22)
    dot(x, 200 + rand(8), 12 + rand(8), ['#5f9a5c', '#4f8a55', '#78ad63'][Math.floor(rand(3))]);
  box(0, 218, FW, 22, '#c9b48a');
  for (let x = -30; x < FW + 40; x += 34)
    at(x, 220, 1, () => {
      box(-4, 0, 8, 22, '#b09468');
      box(4, 2, 30, 18, '#f0e3c2', '#a98d5e', 1.2);
    });
  terraces(242, 358);
  boards();
  if (menu) pylons();
}

export function grass(tone = '#7fb838', stripe = '#5da832') {
  box(0, 394, FW, 146, tone);
  for (let i = -6; i < 6; i += 2)
    poly([480 + i * 93, 394, 480 + (i + 1) * 93, 394, 480 + (i + 1) * 228, 540, 480 + i * 228, 540], stripe);
  box(0, 394, FW, 6, '#3f7a2d');
  for (let j = 0; j < 900; j++) {
    let x = rand(FW),
      y = rand(146) + 394;
    box(x, y, rand(5) + 1, rand(1.6) + 0.4, j % 2 ? '#a8d955' : '#4f8f34');
  }
  const chalk = '#f2fbd0';
  oval(480, 461, 132, 28, null, chalk, 3);
  box(478, 404, 4, 120, chalk);
  box(0, 404, FW, 2.4, chalk);
  dot(480, 461, 4.4, chalk);
  for (let inv of [0, 1])
    at(inv ? FW : 0, 0, inv ? -1 : 1, () => path('M-4 425 L168 425 L74 505', null, chalk, 3), 0, 1);
}

// The goals: taped stems for posts, a mesh drawn as straight lines and a pair of
// tulip cups on the crossbar. Flat fills, 2 px strokes.
export function goal(inv: number) {
  at(
    inv ? FW : 0,
    0,
    inv ? -1 : 1,
    () => {
      oval(45, 468, 72, 8, '#3f7a3566');
      const net = path('M-14 464 L6 314 L94 304 L94 464Z', '#d9f0ea55', '#2b3f4a', 2);
      clip(net, () => {
        for (let j = -22; j < 26; j++) {
          const y = 300 + j * 14;
          path(`M-12 ${y} l104 -112 M-12 ${y} l104 112`, null, '#ffffffb8', 1.2);
        }
      });
      path('M-10 462 L4 314 L94 304', null, ink, 10);
      path('M-9 461 L5 315 L93 305', null, white, 6);
      path('M-8 460 L6 316 L92 306', null, '#f2f7ef', 2);
      for (let y = 318; y < 452; y += 26) {
        box(92, y, 9, 12, inv ? '#ff5027' : '#0ddbcc', ink, 1.2);
        box(92, y + 12, 9, 12, white, ink, 1.2);
      }
      path('M8 312 Q-4 296 -2 288 Q14 294 14 308Z', '#7cb52c', ink, 2);
      path('M40 305 Q34 286 44 278 Q56 288 52 305Z', '#ffce24', ink, 2);
      path('M64 306 Q62 290 74 286 Q84 296 78 307Z', '#ff5027', ink, 2);
    },
    0,
    1,
  );
}
