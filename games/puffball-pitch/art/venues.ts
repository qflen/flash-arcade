import { at, box, c, dot, G, ink, layer, path, rand, resetSeed, text, FW, FH } from './pen';
import { garden, goal, grass, cloud } from './stadium';

const fields: HTMLCanvasElement[] = [];

// Build the cached ground without a drawing context, then paint it into the
// current one. The preloader warms grounds while no frame is being drawn.
export function ground(arena: number) {
  fields[arena] ??= layer(FW, FH, () => drawGround(arena));
  return fields[arena];
}

export function venue(arena: number): void {
  c.drawImage(ground(arena), 0, 0);
}

export function drawGround(arena: number) {
  resetSeed(1846);
  if (!arena) garden();
  else {
    if (arena === 1) glasshouse();
    else common();
    terraces(arena === 1 ? '#5a6f79' : '#6b5f56');
    boards(arena === 1 ? '#3a5058' : '#4d4238');
  }
  if (arena === 1) grass('#5f9a6d', '#4b8258');
  else if (arena === 2) grass('#9a9a3c', '#7c8330');
  else grass();
  goal(0);
  goal(1);
}

// Flat terraces in whatever tone the ground wears.
function terraces(tint: string) {
  const shirts = ['#c4564a', '#4d7f8f', '#d9a03f', '#7c6a9a', '#6d9a55', '#b96a85', '#3d5f7c', '#c9c0a0'];
  for (let t = 0; t < 3; t++) {
    const y = 282 + t * 25.4;
    box(0, y, FW, 25.4, tint);
    box(0, y, FW, 2, ink + '55');
    for (let row = 0; row < 3; row++)
      for (let x = (t + row) % 2 ? 4 : 9; x < FW; x += 9) {
        const cx = x + rand(3),
          cy = y + 8 + row * 5 + rand(3);
        dot(cx, cy, 2.6, shirts[Math.floor(rand(shirts.length))]);
        dot(cx, cy - 3.2, 2, rand() > 0.55 ? '#f0cfae' : '#e2b48f');
      }
    box(0, y + 18.4, FW, 7, '#39434d');
    box(0, y + 18.4, FW, 1.6, '#8f9aa4');
  }
}

const adverts = [
  ['MULCHMORE', '#d8ecbd', '#2f6b3c'],
  ['GRUB UNITED', '#6d3449', '#ffe8b7'],
  ['PEA SHOOT!', '#f0ce60', '#2f5c33'],
  ['DORIS MARROWS', '#2f6473', '#fff0c2'],
  ['WORM FM', '#cd6440', '#fff1c5'],
  ['MULCHMORE', '#d8ecbd', '#2f6b3c'],
] as const;

function boards(back: string) {
  box(0, 358, FW, 37, back);
  for (let i = 0; i < 6; i++)
    at(160 * i, 361, 1, () => {
      const [t, b, f] = adverts[i];
      box(1, 0, 158, 29, b, '#243a3c', 1.4);
      box(2, 1, 156, 2.4, '#ffffff8c');
      text(t, 79, 15, 15, f, 138, f, 0.5, 0.1, i === 3 ? 'Georgia,serif' : undefined);
    });
  box(0, 390, FW, 4, '#20342a');
}

// Glasshouse Lane: panes of glass in flat steel frames, rain streaks as short
// straight dashes, hanging baskets as three-tone blobs.
function glasshouse() {
  box(0, 0, FW, 358, G(0, 300, '#8fb9c9', '#b8dae2', '#d6e8e0'));
  for (let x = -80; x < FW + 80; x += 120) {
    path(`M${x} 250 L${x + 40} -10 L${x + 118} -10 L${x + 74} 250Z`, '#cfe6ea44');
    box(x + 4, -10, 6, 262, '#5f7383');
  }
  box(0, 236, FW, 14, '#5f7383');
  box(0, 236, FW, 3, '#8fa4ae');
  for (let i = 0; i < 190; i++) {
    const x = rand(FW),
      y = rand(300);
    path(`M${x} ${y} l-3 ${9 + rand(9)}`, null, '#ffffff70', 1.3);
  }
  for (const x of [120, 620]) {
    path(`M${x} 60 l0 40`, null, '#3f4f5c', 2.4);
    path(`M${x - 26} 100 Q${x} 88 ${x + 26} 100 L${x + 20} 124 Q${x} 136 ${x - 20} 124Z`, '#b5714c', ink, 2);
    for (let i = 0; i < 5; i++)
      dot(x - 18 + i * 9, 96 + rand(6), 5, ['#5f9a3d', '#7cb52c', '#3e7a3a'][i % 3]);
    for (let i = 0; i < 3; i++) dot(x - 10 + i * 10, 110 + rand(5), 3.4, i === 1 ? '#ffce24' : '#ff7a3d');
  }
  box(0, 250, FW, 108, '#8fa9b055');
}

// Beanpole Common: amber evening, rows of bean poles, ribbons moving in gusts.
function common() {
  box(0, 0, FW, 358, G(0, 300, '#f2a24a', '#f8cd77', '#fbe6a8'));
  cloud(180, 96, 0.7);
  cloud(700, 70, 0.9);
  box(0, 244, FW, 40, '#b08a58');
  for (let x = -20; x < FW + 40; x += 34) {
    at(x, 250 + rand(10), 0.94 + rand(0.4), () => {
      path('M-2 96 L-2 -46 M-2 -46 L14 -70 M-2 -46 L-18 -70', null, '#8a6a44', 3);
      path('M-16 40 Q0 34 16 40 M-16 70 Q0 64 16 70', null, '#9c7a4e', 2);
      for (let i = 0; i < 4; i++) dot(-12 + rand(24), -8 + i * 16 + rand(8), 4.4, ['#6f9a3a', '#8ab63c'][i % 2]);
      for (let i = 0; i < 3; i++) dot(-10 + rand(20), 20 + i * 18, 3.2, '#4e7d34');
    });
  }
  box(0, 282, FW, 76, '#b98445');
}


const sheets: HTMLCanvasElement[] = [];

// Rain and gusts are cached as one tile and scrolled, the way a period Flash
// game did it: two blits a frame instead of forty paths.
function sheet(arena: number) {
  sheets[arena] ??= layer(FW, 200, () => {
    resetSeed(arena === 1 ? 99 : 77);
    if (arena === 1) {
      for (let i = 0; i < 90; i++)
        path(`M${rand(FW)} ${rand(200)} l-4 ${11 + rand(9)}`, null, '#dff3f8cc', 1.6);
    } else {
      for (let i = 0; i < 26; i++)
        path(`M${rand(FW)} ${rand(200)} q${10 + rand(16)} -9 ${26 + rand(22)} 2`, null, i % 2 ? '#fff0bdaa' : '#ffffff88', 2.4);
    }
  });
  return sheets[arena];
}

export function weather(arena: number, tick: number, wind: number): void {
  if (arena === 1) {
    const rain = sheet(1);
    const drop = ((tick * 9) % 200) - 200;
    c.drawImage(rain, 0, drop);
    c.drawImage(rain, 0, drop + 200);
    c.drawImage(rain, 0, drop + 400);
    box(0, 0, FW, 394, '#4f6f8a1f');
  } else if (arena === 2) {
    const gust = sheet(2);
    const drift = (wind > 0 ? 1 : -1) * ((tick * 3) % FW);
    c.drawImage(gust, drift, 60 + Math.sin(tick / 26) * 10);
    c.drawImage(gust, drift - Math.sign(drift) * FW, 60 + Math.sin(tick / 26) * 10);
    for (let i = 0; i < 5; i++) {
      const x = ((i * 173 + tick * 9 * (wind || 1)) % (FW + 40)) - 20;
      at(x, 80 + ((i * 61 + tick) % 240), 0.7, () => {
        path('M-4 0 Q-8 -8 0 -12 Q8 -6 5 2Z', '#f6d98f', '#b17f2c', 0.8);
      }, Math.sin(tick / 12 + i));
    }
  }
}
