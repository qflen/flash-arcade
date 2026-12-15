import type { GameTiles } from './catalog';

export const base = import.meta.env.BASE_URL;
export const needsKeyboard = () => matchMedia('(max-width: 640px), (hover: none) and (pointer: coarse)').matches;

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function mark() {
  const image = element('img', 'mark');
  image.src = `${base}logo.svg`;
  image.alt = 'Flash Arcade';
  return image;
}

export function art(module: GameTiles, id: string) {
  const canvas = element('canvas', 'art');
  canvas.ariaHidden = 'true';
  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    const size = Math.ceil(Math.max(width, height) * devicePixelRatio);
    if (!size || (canvas.width === size && canvas.height === size)) return;
    canvas.width = canvas.height = size;
    module.drawTile(canvas.getContext('2d')!, id, size);
  });
  observer.observe(canvas, {
    box: 'devicePixelContentBoxSize' in ResizeObserverEntry.prototype ? 'device-pixel-content-box' : 'content-box',
  });
  return canvas;
}

export function notice(title: string, message: string) {
  const dialog = element('dialog', 'panel');
  const back = element('button', 'press', 'Back to games');
  dialog.setAttribute('aria-label', title);
  dialog.append(element('h2', '', title), element('p', '', message), back);
  document.body.append(dialog);
  back.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}

const recentKey = 'flash-arcade:last-game';

export function lastGame(slug?: string) {
  try {
    if (slug) localStorage.setItem(recentKey, slug);
    return localStorage.getItem(recentKey);
  } catch {
    return null;
  }
}
