import type { GameEntry } from '@shared/types';
import gamesJson from './games.json';

const games = gamesJson as GameEntry[];
const list = document.getElementById('games')!;

if (games.length === 0) {
  list.outerHTML = '<p id="games">No games yet.</p>';
} else {
  for (const game of games) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `./${game.slug}/`;
    link.textContent = game.title;
    item.append(link, ` (${game.category}) ${game.description}`);
    list.append(item);
  }
}
