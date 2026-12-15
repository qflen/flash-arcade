import { at, box, c, dot, G, ink, layer, path, rand, resetSeed, text, FW, FH } from './pen';
import { garden, goal, grass, cloud, vignette } from './stadium';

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
  vignette(0, 396);
  goal(0);
  goal(1);
}

// Flat terraces in whatever tone the ground wears. The stand band is tall: the
// picture is mostly crowd from the roof line down to the ad boards.
function terraces(tint: string) {
  const shirts = ['#c4564a', '#4d7f8f', '#d9a03f', '#7c6a9a', '#6d9a55', '#b96a85', '#3d5f7c', '#c9c0a0'];
  for (let t = 0; t < 3; t++) {
    const y = 110 + t * 82,
      band = 82,
      rows = 5;
    box(0, y, FW, band, tint);
    box(0, y, FW, 2, ink + '55');
    for (let row = 0; row < rows; row++)
      for (let x = (t + row) % 2 ? 5 : 12; x < FW; x += 12) {
        const cx = x + rand(3),
          cy = y + 11 + row * ((band - 16) / rows) + rand(3);
        const r = rand();
        dot(cx, cy, 4.5, r > 0.45 ? shirts[Math.floor(rand(shirts.length))] : r > 0.2 ? '#c3ccd3' : '#d5dce1');
        dot(cx, cy - 4.7, 3.3, r > 0.2 ? '#f0cfae' : '#e2e5e6');
      }
    box(0, y + band - 6, FW, 6, '#39434d');
    box(0, y + band - 6, FW, 1.4, '#8f9aa4');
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
  box(0, 96, FW, 14, '#5f7383');
  box(0, 96, FW, 3, '#8fa4ae');
  for (let i = 0; i < 190; i++) {
    const x = rand(FW),
      y = rand(108);
    path(`M${x} ${y} l-3 ${9 + rand(9)}`, null, '#ffffff70', 1.3);
  }
  for (const x of [120, 620]) {
    path(`M${x} 30 l0 34`, null, '#3f4f5c', 2.4);
    path(`M${x - 24} 64 Q${x} 54 ${x + 24} 64 L${x + 18} 86 Q${x} 96 ${x - 18} 86Z`, '#b5714c', ink, 2);
    for (let i = 0; i < 5; i++)
      dot(x - 16 + i * 8, 62 + rand(5), 4.6, ['#5f9a3d', '#7cb52c', '#3e7a3a'][i % 3]);
    for (let i = 0; i < 3; i++) dot(x - 9 + i * 9, 74 + rand(4), 3.2, i === 1 ? '#ffce24' : '#ff7a3d');
  }
  box(0, 74, FW, 36, '#8fa9b055');
}

// Beanpole Common: amber evening, rows of bean poles, ribbons moving in gusts.
function common() {
  box(0, 0, FW, 150, G(0, 150, '#f2a24a', '#f8cd77', '#fbe6a8'));
  cloud(180, 34, 0.52);
  cloud(700, 26, 0.66);
  for (let x = -20; x < FW + 40; x += 34) {
    at(x, 116 + rand(6), 0.5 + rand(0.9) * 0.4, () => {
      path('M-2 0 L-2 -74 M-2 -74 L10 -92 M-2 -74 L-14 -92', null, '#8a6a44', 2.6);
      for (let i = 0; i < 3; i++) dot(-10 + rand(20), -66 + i * 20 + rand(8), 3.8, ['#6f9a3a', '#8ab63c'][i % 2]);
    });
  }
  box(0, 100, FW, 22, '#b08a58');
  box(0, 100, FW, 3, '#c9a670');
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
