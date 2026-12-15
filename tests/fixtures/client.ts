import type { Mount } from '../../net/client/game.ts';
import { connect, type Phase, type Status } from '../../net/client/index.ts';
import type { Sim } from '../../net/protocol/game.ts';
import { duration, type Table } from './table.ts';

const steel = '#163143';
const ivory = '#fff9de';
const gold = '#ffbd27';
const red = '#ff584a';

function cabinet() {
  const art = document.createElement('canvas');
  art.width = 640;
  art.height = 400;
  const c = art.getContext('2d')!;
  c.fillStyle = steel;
  c.fillRect(0, 0, 640, 400);
  c.fillStyle = '#8faea4';
  c.fillRect(14, 47, 612, 306);
  c.fillStyle = ivory;
  c.fillRect(14, 47, 612, 4);
  c.fillStyle = '#0f6467';
  c.fillRect(28, 60, 584, 280);
  c.fillStyle = '#177779';
  for (let x = 35; x < 612; x += 10) {
    for (let y = 65; y < 340; y += 10) c.fillRect(x, y, 2, 2);
  }
  c.strokeStyle = '#4fa797';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(320, 200, 73, 0, 2 * Math.PI);
  c.stroke();
  c.fillStyle = c.strokeStyle;
  for (let y = 64; y < 340; y += 16) {
    if (Math.abs(y - 200) > 76) c.fillRect(318, y, 4, 9);
  }
  c.fill(new Path2D('M328 146 L281 209 H313 L299 255 L360 189 H328 L347 146 Z'));
  for (const side of [0, 1]) {
    c.save();
    if (side) { c.translate(640, 0); c.scale(-1, 1); }
    c.fillStyle = side ? red : gold;
    c.fillRect(28, 60, 5, 280);
    c.fill(new Path2D('M14 9 H140 L124 39 H14 Z'));
    for (let x = 132; x < 154; x += 8) {
      c.fill(new Path2D(`M${x} 39 l16 -30 h4 l-16 30 Z`));
    }
    c.fillStyle = steel;
    for (const y of [54, 346]) {
      for (const x of [21, 150, 275]) {
        c.beginPath();
        c.arc(x, y, 3, 0, 2 * Math.PI);
        c.fill();
      }
    }
    c.restore();
  }
  return art;
}

declare global {
  interface Window {
    rally: { status: Status; phases: Phase[]; frames: number; state: Table };
  }
}

export function tableClient(sim: Sim<Table>): Mount {
  return (canvas, game, launch) => {
    const c = canvas.getContext('2d')!;
    const board = cabinet();
    const view: Window['rally'] = {
      status: { phase: 'connecting' }, phases: [], frames: 0, state: sim.init(0),
    };
    window.rally = view;
    const session = launch.mode === 'solo' || launch.mode === 'title' ? null : connect({
      slug: game.slug, sim, launch,
      onStatus(status) {
        view.status = status;
        view.phases.push(status.phase);
      },
    });
    function text(label: string, x: number, y: number, size = 17, color = ivory) {
      c.textAlign = 'center';
      c.fillStyle = color;
      c.font = `italic bold ${size}px Arial, sans-serif`;
      c.fillText(label, x, y, 566);
    }
    function bat(x: number, y: number, color: string) {
      c.fillStyle = steel;
      c.fillRect(x - 12, y - 34, 24, 72);
      c.fillStyle = color;
      c.fillRect(x - 10, y - 32, 20, 64);
      c.fillStyle = ivory;
      for (const dy of [-26, -20, 16, 22]) c.fillRect(x - 10, y + dy, 20, 4);
    }
    function frame() {
      const { phase, seat, result, link, voted, forfeitedBy } = view.status;
      const s = view.state = session?.sample() ?? view.state;
      c.drawImage(board, 0, 0);
      text(`${seat === 0 ? 'You' : 'Gold'}   ${s.gold}`, 72, 31, 21, steel);
      text(`${s.red}   ${seat === 1 ? 'You' : 'Red'}`, 568, 31, 21, steel);
      text(`RIVET RALLY     ${Math.max(0, Math.ceil((duration - s.tick) / 60))}s`, 320, 33, 25);
      bat(46, s.left, gold);
      bat(594, s.right, red);
      c.fillStyle = steel;
      c.beginPath();
      c.arc(s.x, s.y + 3, 11, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ivory;
      c.beginPath();
      c.arc(s.x, s.y, 10, 0, Math.PI * 2);
      c.fill();
      if (phase === 'playing') {
        text('↑ ↓   Move bat                       F   Forfeit                       Esc   Leave', 320, 383);
        view.frames++;
        requestAnimationFrame(frame);
        return;
      }
      c.fillStyle = steel;
      c.fillRect(28, 148, 584, 104);
      const winner = result === 'p1' ? 'Gold wins' : result === 'p2' ? 'Red wins' : 'Draw';
      const outcome = forfeitedBy === undefined ? winner : `${forfeitedBy === 0 ? 'Gold' : 'Red'} forfeited`;
      text(!session ? game.title : phase === 'finished' ? outcome : phase, 320, 194, 32, gold);
      const next = voted ? 'Waiting for a rematch' : 'R   Rematch';
      text(!session ? 'P   Party                 Q   Quickplay' : link ?? (phase === 'finished' ? next : 'Esc   Leave'), 320, 228);
      if (session && phase !== 'closed') requestAnimationFrame(frame);
    }
    frame();
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      if (!session && e.code === 'KeyP') location.search = '?mode=party';
      if (!session && e.code === 'KeyQ') location.search = '?mode=quickplay';
      if (e.code === 'ArrowUp') session?.input(1);
      if (e.code === 'ArrowDown') session?.input(2);
      if (e.code === 'KeyR') session?.rematch();
      if (e.code === 'KeyF') session?.forfeit();
      if (e.code === 'Escape') session?.close();
    });
    window.addEventListener('keyup', e => {
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') session?.input(0);
    });
    window.addEventListener('blur', () => session?.input(0));
    window.addEventListener('pagehide', () => session?.close());
  };
}
