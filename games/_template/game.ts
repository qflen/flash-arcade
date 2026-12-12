import { Keyboard, SINGLE_PLAYER } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';

const SLUG = '_template';
const W = 480;
const H = 320;

type Scene = 'title' | 'playing';

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;

  const keys = new Keyboard();
  const p1 = keys.player(SINGLE_PLAYER);
  const sfx = new Synth();
  const save = createStore(SLUG, { best: 0 });

  let scene: Scene = 'title';
  let score = 0;
  let best = save.load().best;
  const dot = { x: W / 2, y: H / 2 };

  const loop: Loop = createLoop({
    update(dt) {
      if (scene === 'title') {
        if (p1.wasPressed('action')) {
          scene = 'playing';
          sfx.sequence([523, 784], 0.08, { type: 'triangle' });
        }
      } else {
        dot.x = Math.min(W - 10, Math.max(10, dot.x + p1.axisX() * 180 * dt));
        dot.y = Math.min(H - 10, Math.max(10, dot.y + p1.axisY() * 180 * dt));
        if (p1.wasPressed('action')) {
          score++;
          sfx.tone({ freq: 440 + score * 20, duration: 0.06 });
          if (score > best) {
            best = score;
            save.save({ best });
          }
        }
      }
      keys.endFrame();
    },
    render() {
      ctx.fillStyle = '#1b2433';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f5d76e';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      if (scene === 'title') {
        ctx.fillText('TEMPLATE GAME', W / 2, H / 2 - 10);
        ctx.font = '14px system-ui, sans-serif';
        ctx.fillText('Press Space to start', W / 2, H / 2 + 20);
      } else {
        ctx.fillText(`Score ${score}  ·  Best ${best}`, W / 2, 30);
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  });
  loop.start();

  const clearHooks = exposeTestHooks(SLUG, () => ({ state: scene, score, level: 1, ticks: loop.ticks }));

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
