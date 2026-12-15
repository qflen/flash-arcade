import logo from './logo.svg';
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
  image.src = logo;
  image.alt = 'Flash Arcade';
  return image;
}

export function art(module: GameTiles, id: string) {
  const canvas = element('canvas', 'art');
  const size = id === 'main' ? 896 : 128;
  canvas.width = canvas.height = size;
  canvas.ariaHidden = 'true';
  module.drawTile(canvas.getContext('2d')!, id, size);
  return canvas;
}

export function keyboardNotice(title: string) {
  const dialog = element('dialog', 'panel');
  const back = element('button', 'press', 'Back to games');
  dialog.setAttribute('aria-label', title);
  dialog.append(element('h2', '', title), element('p', '', 'This game needs a keyboard.'), back);
  document.body.append(dialog);
  back.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
