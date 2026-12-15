import { element } from './chrome';

interface Counts {
  total: number;
  games: Record<string, number>;
}

type Watch = (slug: string | null, callback: (counts: Counts) => void) => () => void;
const [watchPresence] = Object.values(import.meta.glob<Watch>('../net/client/index.ts', {
  eager: true, import: 'watchPresence',
}));

const digits = [
  '0e11111111110e', '040c040404040e', '0e11010204081f', '1e01010e01011e', '02060a121f0202',
  '1f10101e01011e', '0e10101e11110e', '1f010204080808', '0e11110e11110e', '0e11110f01010e',
  '0000000e000000',
].map(hex => hex.match(/../g)!.map(row => parseInt(row, 16)));

export function counter(slug?: string) {
  const canvas = element('canvas', 'counter');
  canvas.dataset.slug = slug ?? '';
  canvas.height = 12;
  paint(canvas);
  return canvas;
}

function paint(canvas: HTMLCanvasElement, count?: number) {
  const places = canvas.dataset.slug ? 3 : 5;
  const value = count === undefined ? '-'.repeat(places) : String(count).padStart(places, '0');
  if (canvas.dataset.value === value) return;
  canvas.dataset.value = value;
  canvas.setAttribute('aria-label', count === undefined ? 'Online count unavailable' : `${count} players online`);
  canvas.width = 16 + value.length * 8;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#100c17';
  ctx.fillRect(0, 0, canvas.width, 12);
  ctx.fillStyle = '#aaff48';
  ctx.fillRect(3, 1, 4, 4);
  ctx.fillRect(2, 7, 6, 4);
  ctx.fillRect(3, 6, 4, 1);
  ctx.fillStyle = '#71d33c';
  ctx.fillRect(10, 3, 3, 3);
  ctx.fillRect(9, 8, 5, 3);
  ctx.fillRect(10, 7, 3, 1);
  for (const [i, digit] of [...value].entries()) {
    const left = 16 + 8 * i;
    ctx.fillStyle = '#1b2c1b';
    ctx.fillRect(left, 1, 7, 10);
    ctx.fillStyle = '#acff4c';
    digits[digit === '-' ? 10 : Number(digit)].forEach((row, y) => {
      for (let x = 0; x < 5; x++) {
        if (row & (16 >> x)) ctx.fillRect(left + x + 1, y + 2, 1, 1);
      }
    });
  }
}

export function trackPresence(slug: string | null) {
  const start = () => watchPresence?.(slug, counts => {
    for (const meter of document.querySelectorAll<HTMLCanvasElement>('canvas.counter')) {
      const game = meter.dataset.slug;
      paint(meter, game ? counts.games[game] : counts.total);
    }
  });
  let stop = start();
  window.addEventListener('pagehide', () => stop?.());
  window.addEventListener('pageshow', event => {
    if (event.persisted) stop = start();
  });
}
