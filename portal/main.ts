import { games } from './catalog';
import { base } from './chrome';

const root = document.querySelector('main')!;
const path = location.pathname.replace(/\/index\.html$/, '/');
const game = games.find(({ slug }) => path === `${base}games/${slug}/`);

if (game) {
  document.title = `${game.title} · Flash Arcade`;
  const { showGame } = await import('./frame');
  await showGame(root, game);
} else {
  const { showWall } = await import('./wall');
  await showWall(root);
}
