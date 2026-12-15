import { launchFrom } from '../net/client/game';
import { games, loadGame } from './catalog';

const base = import.meta.env.BASE_URL;
const root = document.querySelector('main')!;
const canvas = document.createElement('canvas');
root.append(canvas);
const path = location.pathname.replace(/\/index\.html$/, '/');
const game = games.find(({ slug }) => path === `${base}games/${slug}/`);

if (game) {
  document.title = `${game.title} · Flash Arcade`;
  canvas.width = game.width;
  canvas.height = game.height;
  canvas.setAttribute('aria-label', game.title);
  const mount = await loadGame(game.slug);
  mount(canvas, game, launchFrom(new URLSearchParams(location.search)));
} else {
  canvas.width = 420;
  canvas.height = 110;
  canvas.setAttribute('aria-label', document.title);
  const ctx = canvas.getContext('2d')!;
  ctx.translate(210, 72);
  ctx.rotate(-0.06);
  ctx.font = 'italic 1000 52px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#190d45';
  ctx.strokeText('Flash Arcade', 0, 5);
  for (const [i, color] of ['#ff7b22', '#ffda49', '#fff9ce'].entries()) {
    ctx.fillStyle = color;
    ctx.fillText('Flash Arcade', 0, 6 - 3 * i);
  }
  for (const { slug, title } of games) {
    const link = document.createElement('a');
    link.href = `${base}games/${slug}/`;
    link.textContent = title;
    root.append(link);
  }
}
