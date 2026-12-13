/** Lightweight particle pool: gust swirls, dust, petals and sparkles. */

export type ParticleKind = 'dot' | 'swirl' | 'petal' | 'ring' | 'seed' | 'cloud' | 'confetti';

const INK = '#1d1726';

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  spin: number;
  angle: number;
  gravity: number;
}

const MAX_PARTICLES = 400;

export class Particles {
  readonly list: Particle[] = [];

  add(p: Partial<Particle> & Pick<Particle, 'x' | 'y'>): void {
    if (this.list.length >= MAX_PARTICLES) this.list.shift();
    const life = p.life ?? 0.6;
    this.list.push({
      kind: 'dot', vx: 0, vy: 0, size: 4, color: '#fff', spin: 0, angle: Math.random() * 6.28, gravity: 0,
      ...p, life, max: life,
    });
  }

  burst(x: number, y: number, n: number, opts: Partial<Particle> & { speed?: number; spread?: number; dir?: number } = {}): void {
    const speed = opts.speed ?? 200;
    const spread = opts.spread ?? Math.PI * 2;
    const dir = opts.dir ?? 0;
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.add({ ...opts, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: (opts.life ?? 0.6) * (0.6 + Math.random() * 0.6) });
    }
  }

  update(dt: number): void {
    const list = this.list;
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      const drag = p.kind === 'swirl' ? 1 - 3 * dt : p.kind === 'petal' ? 1 - 1.2 * dt : 1 - 0.8 * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      list[w++] = p;
    }
    list.length = w;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const p of this.list) {
      const t = p.life / p.max;
      ctx.globalAlpha = Math.min(1, t * 2.5);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = INK;
      switch (p.kind) {
        case 'dot': {
          const r = p.size * (0.4 + 0.6 * t);
          ctx.fillStyle = 'rgba(230,240,200,0.85)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'swirl': {
          // A wind curl: a white comma of air with a soft blue edge.
          const r = p.size * (1.6 - t);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, p.angle, p.angle + Math.PI * 1.2);
          ctx.strokeStyle = 'rgba(110,170,230,0.55)';
          ctx.lineWidth = 2.5 * t + 3;
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2 * t + 0.8;
          ctx.stroke();
          break;
        }
        case 'cloud': {
          // A gust streak: a tapered speed line along the direction of travel.
          const sp = Math.hypot(p.vx, p.vy) || 1;
          const len = p.size * 4 * (0.6 + t);
          const ux = p.vx / sp, uy = p.vy / sp;
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = p.size * 0.5 * t + 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - ux * len, p.y - uy * len);
          ctx.stroke();
          break;
        }
        case 'ring':
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.8 - t), 0, Math.PI * 2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 7 * t;
          ctx.stroke();
          break;
        case 'petal':
        case 'confetti':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.scale(1, Math.abs(Math.sin(p.angle * 1.7)) * 0.7 + 0.3);
          ctx.beginPath();
          if (p.kind === 'petal') {
            ctx.moveTo(-p.size, 0);
            ctx.quadraticCurveTo(0, -p.size * 0.9, p.size, 0);
            ctx.quadraticCurveTo(0, p.size * 0.5, -p.size, 0);
            ctx.lineWidth = 1;
            ctx.fill();
            ctx.globalAlpha *= 0.6;
            ctx.stroke();
          } else {
            ctx.rect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
            ctx.fill();
          }
          ctx.restore();
          break;
        case 'seed': {
          // A dandelion seed: thin stalk with a feathery parachute.
          const ax = Math.cos(p.angle), ay = Math.sin(p.angle);
          const hx = p.x + ax * p.size, hy = p.y + ay * p.size;
          ctx.strokeStyle = 'rgba(120,100,70,0.9)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(hx, hy);
          ctx.stroke();
          ctx.fillStyle = '#8a6a3a';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.95)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          for (let i = -3; i <= 3; i++) {
            const a = p.angle + i * 0.32;
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx + Math.cos(a) * p.size * 0.55, hy + Math.sin(a) * p.size * 0.55);
          }
          ctx.stroke();
          break;
        }
      }
    }
    ctx.restore();
  }

  clear(): void {
    this.list.length = 0;
  }
}
