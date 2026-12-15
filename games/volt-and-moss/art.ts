import { view } from './settings.ts';

type Paint = string | CanvasGradient | null;
type Style = [fill?: Paint, stroke?: Paint, width?: number];

export function workshop(c: CanvasRenderingContext2D) {
  const W = 960,
    H = 616;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const ink = '#1a1118',
    cream = '#fff3c5',
    steel = ['#b3bcae', '#66757a', '#3d4b50', '#222b31'],
    brass = ['#ffd873', '#c9812f', '#7d4520', '#4a2320'],
    copper = ['#ffcf62', '#e0821f', '#a63f1b', '#5e2419'];
  let seed = 4098;
  function r(n = 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296) * n;
  }
  const pick = (a: string[]) => a[Math.floor(r(a.length))];
  function at(x: number, y: number, s = 1, a = 0, t = s) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(s, t);
  }
  const end = () => c.restore();
  function wash(alpha: number) {
    c.save();
    c.globalAlpha *= alpha;
  }
  function paint(q: Path2D, f?: Paint, l?: Paint, w = 1) {
    if (f) {
      c.fillStyle = f;
      c.fill(q, 'evenodd');
    }
    if (l) {
      c.strokeStyle = l;
      c.lineWidth = w;
      c.stroke(q);
    }
    return q;
  }
  function P(d: string, ...o: Style) {
    return paint(new Path2D(d), ...o);
  }
  function path(a: number[]) {
    return 'M' + a.join(' ');
  }
  const poly = (a: number[], ...o: Style) => P(path(a) + 'Z', ...o);
  const L = (a: string | number[], l: Paint, w: number) => P(typeof a === 'string' ? a : path(a), null, l, w);
  function E(x: number, y: number, rx: number, ry: number, ...o: Style) {
    const q = new Path2D();
    q.ellipse(x, y, rx, ry, 0, 0, 7);
    return paint(q, ...o);
  }
  function dot(x: number, y: number, z: number, ...o: Style) {
    return E(x, y, z, z, ...o);
  }
  function B(x: number, y: number, w: number, h: number, f: Paint, l?: Paint, t?: number, u = 0) {
    const q = new Path2D();
    q.roundRect(x, y, w, h, u);
    return paint(q, f, l, t);
  }
  function stops(g: CanvasGradient, a: string[]) {
    a.forEach((k, i) => g.addColorStop(i / (a.length - 1), k));
    return g;
  }
  const V = (y: number, h: number, a: string[]) => stops(c.createLinearGradient(0, y, 0, y + h), a),
    X = (x: number, w: number, a: string[]) => stops(c.createLinearGradient(x, 0, x + w, 0), a);
  function clip(q: Path2D, draw: () => void) {
    c.save();
    c.clip(q);
    draw();
    c.restore();
  }
  function glow(x: number, y: number, z: number, h: string, a = 1) {
    if (view().quality === 'low') return;
    wash(a * 0.2);
    dot(x, y, z * 0.62, h);
    end();
    wash(a * 0.16);
    dot(x, y, z * 0.92, h);
    end();
  }
  function type(s: string, x: number, y: number, size: number, f = cream, weight = 700, font = 'Arial, sans-serif', w = 900) {
    c.font = `${weight} ${size}px ${font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = f;
    c.fillText(s, x, y, w);
  }
  function rag(x: number, y: number, w: number, h: number, n: number, a = 0.3) {
    wash(a * 0.5);
    for (let i = 0; i < n; i++) {
      const u = x + r(w),
        v = y + r(h),
        d = 0.5 + r(1.7);
      poly([u, v, u + d * 1.8, v - d * 0.4, u + d, v + d], pick([ink, cream]));
    }
    end();
  }
  function grain() {}
  function screw(x: number, y: number, s = 1) {
    at(x, y, s, r(4));
    dot(0, 0, 6, ink);
    dot(0, 0, 4.4, '#a89a7d');
    L([-3.4, 0, 3.4, 0], ink, 1.4);
    end();
  }
  function wire(d: string, z = 9, l = '#5d4b41', h = '#d6a664', edge: string = ink) {
    L(d, edge, z + 3);
    L(d, l, z);
    at(0, -z * 0.26);
    L(d, h, Math.max(1, z * 0.17));
    end();
  }
  function leaf(x: number, y: number, s: number, a: number, p = ['#2f7a2c', '#8fc93a', '#d8f06a'], edge: Paint = ink) {
    at(x, y, s, a);
    P('M0 0Q-20 -13 -8 -36L-7 -31Q-6 -45 7 -54Q3 -45 11 -30L7 -32C18 -14 9 -6 0 0', p[0], edge, 1.9);
    P('M0 -3Q-4 -25 5 -49Q1 -39 9 -30L5 -35Q14 -14 0 -3', p[1]);
    P('M0 -1Q-5 -26 6 -51Q-1 -26 0 -1', p[2]);
    end();
  }
  function fern(x: number, y: number, s: number, a: number, p?: string[], edge: Paint = ink) {
    const tones = p ?? ['#2b6b3c', '#4c9a3e', '#9cc85a'];
    at(x, y, s, a);
    L('M0 0Q15 -78 -29 -157', ink, 6);
    L('M0 0Q15 -78 -29 -157', tones[0], 3.4);
    for (let j = 0; j < 8; j++) {
      const t = j / 9;
      for (const side of [-1, 1])
        leaf(30 * t - 59 * t * t, -155 * t, (1 - t * 0.7) * (0.8 + r(0.3)), (1.25 - t * 0.7) * side - t * 0.42, tones, edge);
    }
    leaf(-24, -150, 0.5, -0.33, tones, edge);
    end();
  }
  function vine(d: string, x: number, y: number, s: number, dir = 1) {
    L(d, ink, 7 * s);
    L(d, '#4f7a33', 3 * s);
    at(x, y, s);
    for (let j = 0; j < 5; j++) leaf(j * 1.6 * dir, -j * 16, 0.5 + r(0.3), 3.3 + (j % 2 ? -1 : 1) * 1.1);
    end();
  }
  function glasshouse(play = false) {
    B(0, 0, W, H, '#0a1219');
    const mx = play ? 690 : 640,
      my = play ? 172 : 208;
    const pane = [['#122a33', '#162f38', '#0f242c'], ['#16333a', '#1a3a40', '#122a30'], ['#102630', '#142e36', '#0c1f27']];
    for (let j = 0; j < 3; j++) {
      const tones = pane[j];
      for (let x = -40; x < W + 40; x += 120) {
        const y = 92 + j * 104 + Math.round(r(12));
        const h = 116 + Math.round(r(24));
        B(x, y, 112, h, tones[1]);
        course(x, y, 112, h, tones, 30, 13);
        L([x, y, x + 112, y], '#0a141a', 2);
      }
    }
    clip(new Path2D(`M0 0H${W}V320H0Z`), () => {
      for (let j = 0; j < 300; j++) {
        const x = Math.round(r(W)),
          y = Math.round(r(316));
        L([x, y, x + 10 + r(16), y + r(3)], '#02070a', 2);
      }
    });
    dot(mx, my, 44, '#e8efc4');
    dot(mx, my, 44, null, '#c8d6a4', 1.5);
    for (let j = 0; j < 5; j++) {
      const x = 60 + j * 210;
      at(x, 0, 1, 0, 1);
      B(-7, 0, 14, 340, '#0d1a20');
      L([-6, 0, -6, 340], '#243c42', 2);
      for (let v = 26; v < 330; v += 46) B(-10, v, 20, 5, '#16262c');
      end();
    }
    for (let j = -3; j < 4; j++) {
      const x = j * 152 + 480;
      L(`M${x} 0Q${x + 46} 150 ${x + 68} 330`, '#14262e', 6);
      L(`M${x + 3} 0Q${x + 49} 150 ${x + 71} 330`, '#2f4b52', 1.5);
    }
    B(0, 330, W, 6, '#0e1c22');
    B(0, 330, W, 2, '#3a5a5e');
    for (let j = 0; j < 22; j++) {
      const u = r(W);
      L([u, 336, u + r(3), 336 + r(90)], '#0a161b', 2);
    }
    for (let j = 0; j < 16; j++) fern(r(W), 596, 0.4 + r(1.1), r(2) - 1, ['#0b1c15', '#112a1b', '#183722'], null);
    for (const x of [12, 940]) {
      B(x - 9, 0, 18, 616, '#101c22');
      L([x - 3, 0, x - 3, 616], '#2c464c', 2);
      for (let y = 40; y < 600; y += 76) B(x - 12, y, 24, 6, '#1b2c32');
    }
    if (play) {
      B(0, 0, W, H, '#08121c66');
      B(0, 0, W, H, V(0, 616, ['#050d1680', '#08131e26', '#050d1670']));
    }
    motes(play ? 6 : 12);
  }
  function motes(n: number) {
    for (let i = 0; i < n; i++) dot(r(960), r(600), r(1.4) + 0.5, '#fff9a6');
  }
  function bolt(x: number, y: number, s: number, f = cream, l: Paint = ink) {
    at(x, y, s);
    P('M-4 -15H9L1 -3H10L-10 17L-4 3H-12Z', f, l, 2);
    end();
  }
  function flash(d: string) {
    L(d, '#0a93c9', 8);
    L(d, '#31dcff', 5);
    L(d, '#f8ffff', 2);
  }
  function volt(x: number, y: number, s: number, a = 0, pose = 'idle') {
    at(x, y, s, a);
    const body = new Path2D('M-64 -60L-40 -78H54L68 -62V60L50 76H-50L-64 60Z');
    for (const side of [-1, 1]) {
      at(side * 30, 66, side, pose === 'jump' ? side * 0.7 : -0.05, 1);
      L([0, 0, 4, 34], '#4a2a17', 11);
      for (let j = 0; j < 3; j++) wire(`M${j * 1.5 - 8} ${j * 9 + 6}l19 4`, 4, '#a65429', '#ffbe6b');
      P('M-10 30Q-6 24 10 27L15 32Q32 30 31 46Q15 50 -12 45Z', steel[1], '#3c2a1c', 4);
      L([-8, 41, 28, 43], '#241a12', 2.5);
      end();
    }
    for (const side of [-1, 1]) {
      const d = side === 1 ? 'M52 14Q96 62 110 -2' : 'M-58 6Q-112 -6 -94 44';
      wire(d, 12, '#2b2531', '#7d6f66', '#3a2a22');
      at(side === 1 ? 110 : -94, side === 1 ? -4 : 45, side, side === 1 ? 0.26 : -0.28, side);
      B(-13, -4, 26, 13, copper[1], '#6d3414', 3, 3);
      P('M-11 -4Q-24 -22 -6 -32L-5 -18L5 -16L11 -29Q24 -14 9 -3Z', steel[1], '#4a341f', 3.5);
      end();
    }
    paint(body, '#ffc41f', '#8a4512', 4.5);
    clip(body, () => {
      P('M-70 34L74 10V60L50 80H-50L-70 60Z', '#e08a12');
      P('M-70 -66L-40 -84H54L74 -66V-30L-70 -8Z', '#ffe07a');
      P('M-20 22Q4 18 22 26Q4 34 -18 30Z', '#fff3c5');
    });
    L([-64, 24, 68, 8], '#c2740d', 2);
    P('M-70 -62L-44 -80H58L70 -62L-46 -52Z', copper[1], '#6d3414', 3.5);
    P('M-70 -62L-44 -80H58L70 -62L12 -58Z', copper[0]);
    at(-2, -76, 1, 0.02);
    B(-15, -18, 30, 18, X(-15, 30, [steel[2], steel[0], steel[3]]), '#3a2a22', 3.5);
    E(0, -18, 15, 5, '#dfa35f', '#5d3f28', 2.5);
    end();
    P('M-54 -34L-46 -46H46L54 -34V8L44 20H-44L-54 8Z', '#1b1426', '#241a26', 4);
    dot(14, -12, 25, '#0b5a70', '#2a1c24', 3.5);
    dot(14, -12, 21, '#2be8ff');
    P('M2 -26Q14 -31 26 -20Q14 -24 4 -20Z', '#e8ffff');
    dot(-30, -8, 11, '#0b5a70', '#2a1c24', 3);
    dot(-30, -8, 8, '#2be8ff');
    dot(-32, -10, 3, '#c9ffff');
    P('M-66 8L-22 0V22L-66 30Z', '#261d26');
    L([-62, 12, -26, 6], '#8b7a72', 2);
    bolt(16, 42, 1.1, '#4d2c22', null);
    if (Math.abs(s) > 0.34) {
      P('M66 20L54 20L42 30L54 26L58 28L62 44L68 50Z', '#7a3d1c');
      P('M-58 44L-28 52L34 48L46 40L60 40L66 54L52 66H-44Z', ink);
      P('M-50 50L-26 56L34 52L44 44L58 44L62 54L50 60H-42Z', '#241c22');
      for (let i = 0; i < 3; i++) L([-42 + i * 34, 52, -36 + i * 34, 58], '#6d5a52', 1.6);
      P('M-50 -48L-20 -52L-46 -42L-30 -46Z', '#ffe69c');
      L([-58, -2, -52, 4], '#d88c52', 3);
    }
    end();
  }
  function fungus(x: number, y: number, s: number, a: number) {
    at(x, y, s, a);
    P('M-12 3Q-2 -22 -7 -44H7Q18 -26 10 5Z', '#f0dba4', ink, 4);
    P('M-33 -42Q-30 -76 3 -78Q30 -77 36 -41Q3 -50 -33 -42Z', '#e4442b', ink, 4);
    E(0, -44, 33, 7, '#c22e22');
    E(-9, -62, 8, 6, cream);
    E(15, -54, 6, 4, cream);
    dot(-24, -52, 3, cream);
    end();
  }
  function moss(x: number, y: number, s: number, a = 0, pose = 'idle') {
    at(x, y, s, a, Math.abs(s));
    const body = new Path2D(
      'M-75 -19Q-68 -59 -36 -62L-50 -79Q-29 -81 -14 -71L-20 -92Q3 -85 9 -68Q25 -79 46 -69L36 -62Q75 -66 82 -30L71 -35Q94 -22 89 12L79 8Q91 24 82 48L75 36Q77 62 51 72L55 60Q43 84 21 80L22 70Q4 92 -13 81L-10 72Q-28 85 -51 71L-46 66Q-75 60 -78 39L-67 42Q-89 29 -78 0L-90 5Q-92 -13 -75 -19Z',
    );
    for (const side of [-1, 1]) {
      at(side * 26, 62, side, pose === 'jump' ? -side * 0.75 : 0, 1);
      P('M-11 0Q-2 24 -16 43Q-5 41 -4 38L-6 50Q8 49 16 43Q36 48 39 41Q6 37 11 0Z', '#8a5a2e', '#4a2f16', 4);
      L([8, 26, 10, 39], '#c98a45', 2);
      end();
    }
    if (pose !== 'portrait') {
      P('M-46 14Q-92 34 -108 -4L-112 -28L-118 -10L-134 -20L-122 -1L-132 3L-114 6Q-96 42 -46 32Z', '#9a6033', '#4a2f16', 3.5);
      leaf(-119, -10, 0.5, -0.27, ['#2f7a2c', '#8fc93a', '#d8f06a']);
    }
    P('M54 17Q96 34 98 51L108 63L97 60L91 69L89 56L78 57L87 47L51 34Z', '#9a6033', '#4a2f16', 3.5);
    leaf(46, -34, 1.3, 1.05);
    leaf(-18, -46, 1.25, -0.9);
    fungus(24, -60, 1, 0.34);
    paint(body, '#8ed13c', '#33581c', 4.5);
    clip(body, () => {
      dot(58, 34, 92, '#4f9c27');
      dot(-46, -54, 58, '#b6e750');
      poly([-92, 10, -70, -8, -46, -6, -60, 26], '#a8dd44');
    });
    P('M-70 8Q-84 -26 -42 -36Q-18 -46 18 -26Q54 -10 42 18Q32 50 -8 52Q-58 47 -70 8', '#2b1c34', '#241a2a', 3);
    for (const u of [-46, 2]) {
      E(u, 4, (u === 2 ? 11 : 9) + (Math.abs(s) < 0.3 ? 3 : 0), u === 2 ? 19 : 16, '#ffbe31', ink, 3);
      E(u - 2, 1, 6, 12, '#fff6b8');
    }
    P('M-34 25Q-26 31 -18 25Q-26 37 -34 25', ink);
    for (const [u, v, z] of [
      [52, 20, 1],
      [60, 9, 0.5],
      [-64, -36, 0.55],
    ]) {
      at(u, v, z);
      for (let j = 0; j < 4; j++) {
        c.rotate(1.57);
        E(0, 0, 4, 3.4, '#ffc02e', '#6b4322', 1.4);
      }
      dot(0, 0, 4, '#ffa21f', ink, 1.2);
      end();
    }
    end();
  }
  const face: Record<string, string> = {
    A: 'M0 8L1.2 0H4L5.2 8H3.35L3.15 6.3H2L1.8 8ZM2.15 4.8H3L2.55 1.55Z',
    B: 'M0 0H4L5 1V3L4 3.8L5 4.7V7L4 8H0ZM1.9 1.5V3.25H3.1V1.5ZM1.9 4.7V6.5H3.1V4.7Z',
    C: 'M1 0H4L5 1V3H3V1.55H2V6.4H3V5H5V7L4 8H1L0 7V1Z',
    D: 'M0 0H3.8L5 1.2V6.8L3.8 8H0ZM2 1.6V6.4H3V1.6Z',
    E: 'M0 0H5V1.7H2V3.1H4.5V4.7H2V6.3H5V8H0Z',
    F: 'M0 0H5V1.7H2V3.2H4.4V5H2V8H0Z',
    G: 'M1 0H4L5 1V2.6H3V1.6H2V6.5H3.2V5H2.6V3.6H5V8H3.8L3.5 7.5L3 8H1L0 7V1Z',
    H: 'M0 0H2V3H3V0H5V8H3V4.8H2V8H0Z',
    I: 'M1.45 0H3.55V8H1.45Z',
    J: 'M1 0H5V7L4 8H1L0 7V5H2V6.4H3V1.6H1Z',
    K: 'M0 0H2V3L3.2 0H5.2L3.6 3.7L5.3 8H3.1L2 4.8V8H0Z',
    L: 'M0 0H2V6.2H5V8H0Z',
    M: 'M0 0H1.8L2.55 3.6L3.3 0H5.1V8H3.5V4L2.55 7.3L1.6 4V8H0Z',
    N: 'M0 0H1.75L3.3 4V0H5V8H3.2L1.7 4V8H0Z',
    O: 'M1 0H4L5 1V7L4 8H1L0 7V1ZM2 1.6V6.4H3V1.6Z',
    P: 'M0 0H4L5 1V4L4 5H2V8H0ZM2 1.5V3.4H3.2V1.5Z',
    Q: 'M1 0H4L5 1V6.5L4.5 7L5.3 8H3.4L3.1 7.6H1L0 6.6V1ZM2 1.6V6H3V1.6Z',
    R: 'M0 0H4L5 1V4L4 4.8L5.3 8H3.2L2 5V8H0ZM2 1.5V3.4H3.2V1.5Z',
    S: 'M1 0H4L5 1V2.6H3V1.55H2V3L4 3.5L5 4.45V7L4 8H1L0 7V5.4H2V6.4H3V5L1 4.5L0 3.55V1Z',
    T: 'M0 0H5V1.7H3.5V8H1.5V1.7H0Z',
    U: 'M0 0H2V6.4H3V0H5V7L4 8H1L0 7Z',
    V: 'M0 0H2L2.6 5.5L3.2 0H5.2L4 8H1.2Z',
    W: 'M0 0H1.5L1.8 4.8L2.5 1L3.25 4.8L3.6 0H5.1L4.5 8H3L2.5 5L2 8H.5Z',
    X: 'M0 0H2L2.5 2.3L3.2 0H5L3.7 4L5 8H3L2.5 5.6L1.9 8H0L1.4 4Z',
    Y: 'M0 0H2L2.6 2.9L3.3 0H5.2L3.55 5V8H1.55V5Z',
    '0': 'M1 0H4L5 1V7L4 8H1L0 7V1ZM2 1.6V6.4H3V1.6Z',
    '1': 'M0.6 1.6L2.3 0H4V8H2V2.4Z',
    '2': 'M1 0H4L5 1V3.4L2 6.3H5V8H0V5.8L3 3.2V1.7H2V2.9H0V1Z',
    '3': 'M1 0H4L5 1V3L4 3.7L5 4.4V7L4 8H1L0 7V5.4H2V6.4H3V4.9H1V3.4H3V1.6H2V2.6H0V1Z',
    '4': 'M2.4 0H4.5V4.7H5.2V6.3H4.5V8H2.7V6.3H0V4.7ZM1.6 4.7H2.7V2.4Z',
    '5': 'M0 0H5V1.7H2L1.9 3.1H4L5 4V7L4 8H1L0 7V5.5H2V6.5H3V4.6H0Z',
    '6': 'M1 0H4V1.7H2V3L4 3.4L5 4.4V7L4 8H1L0 7V1ZM2 4.8V6.4H3V4.8Z',
    '7': 'M0 0H5V1.8L2.6 8H0.6L3 1.7H0Z',
    '8': 'M1 0H4L5 1V3L4 3.7L5 4.4V7L4 8H1L0 7V4.4L1 3.7L0 3V1ZM2 1.6V3.1H3V1.6ZM2 4.9V6.4H3V4.9Z',
    '9': 'M1 0H4L5 1V7L4 8H1V6.3H3V5L1 4.6L0 3.6V1ZM2 1.6V3.2H3V1.6Z',
    '?': 'M1 0H4L5 1V4L3.4 5V5.8H1.6V4L3 3.2V1.6H2V2.9H0V1ZM1.5 6.3H3.5V8H1.5Z',
  };
  function stamp(s: string, x: number, y: number, h: number, f: Paint = cream, w = 0, outline = 0) {
    const dx = (k: string) => (k === ' ' ? 3.55 : k === 'I' ? 3.2 : k === 'M' || k === 'W' ? 7.2 : k === '1' ? 4.6 : 6);
    const width = [...s].reduce((a, k) => a + dx(k), -1);
    at(x, y, (w || (width * h) / 8.8) / width, 0, h / 8);
    c.translate(-width / 2, -4);
    for (const k of s) {
      const d = dx(k);
      at((d - 6) / 2, 0, d > 6 ? 1.22 : 1, 0, 1);
      if (face[k]) {
        if (outline) {
          at(0, 1.6);
          P(face[k], ink);
          end();
          at(0, 0);
          P(face[k], null, ink, outline);
          end();
        }
        P(face[k], f);
      }
      end();
      c.translate(d, 0);
    }
    end();
  }
  function coil(x: number, y: number, s: number) {
    at(x, y, s);
    B(-113, 0, 226, 216, X(-105, 210, steel), ink, 5);
    clip(new Path2D('M-113 0H113V216H-113Z'), () => {
      B(-60, 0, 80, 216, '#4d5c60');
    });
    for (let j = 0; j < 8; j++) {
      E(0, 39 + j * 18, 127, 18, '#7a3a26', ink, 3);
      E(0, 39 + j * 18, 127, 18, null, '#d97c33', 6);
      E(0, 41 + j * 18, 127, 18, null, '#3f1d20', 3);
    }
    B(-135, 0, 270, 28, X(-135, 270, steel), ink, 4, 4);
    E(0, 0, 135, 18, V(-12, 30, steel), ink, 4);
    E(0, 0, 112, 12, '#2b2a30', '#a8a37c', 2);
    for (const u of [-112, 112]) screw(u, 16);
    P('M-30 124L0 74L30 124Z', '#c9922a', '#3a2214', 3);
    bolt(0, 108, 0.86, '#3a2214');
    end();
  }
  function pot(x: number, y: number, s: number) {
    at(x, y, s);
    P('M-114 0L-85 164L90 164L122 0Z', '#b2532c', ink, 6);
    P('M-96 0L-78 164L-24 164L-34 0Z', '#8f3d22');
    P('M-113 35L-104 58L112 47L119 24Z', '#6d2a1c');
    B(-134, -1, 268, 40, X(-134, 268, ['#8b3a24', '#cf6a33', '#9c4427']), ink, 5, 6);
    E(0, -1, 133, 17, '#7d3722', ink, 4);
    E(0, -1, 121, 11, '#33201f', '#e08a4a', 2);
    P('M-52 -3L-65 21L-50 35L-56 54L-32 70L-44 88L-26 144L-51 86L-42 71L-69 57L-62 38L-74 20L-64 -4Z', '#3a1f26');
    for (let i = 0; i < 5; i++) leaf(74 + r(40), 0, 0.7 + r(0.5), 1.4 + r(2));
    end();
  }
  function key(x: number, y: number, w: number, h: number, s: string, red = true, z = 0) {
    at(x, y);
    const d = [
      -w / 2 + 8,
      -h / 2,
      w / 2 - 9,
      -h / 2,
      w / 2,
      -h / 2 + 9,
      w / 2,
      h / 2 - 8,
      w / 2 - 9,
      h / 2,
      -w / 2 + 9,
      h / 2,
      -w / 2,
      h / 2 - 8,
      -w / 2,
      -h / 2 + 8,
    ];
    at(0, 7);
    poly(d, '#0c080e', null, 0);
    end();
    poly(d, red ? '#e0481c' : steel[1], ink, 4);
    at(0, -2, 0.94, 0, 0.72);
    poly(d, null, red ? '#ff9a48' : '#8b9a96', 2.5);
    end();
    L(d.slice(0, 6), red ? '#ffbe6b' : '#c3cec5', 3);
    at(0, -4);
    stamp(s, 0, 0, z || h * 0.44, cream, Math.min(w - 48, s.length * h * 0.36), 0.8);
    end();
    end();
  }
  function sign() {
    for (const [x, y] of [
      [139, 101],
      [819, 61],
    ]) {
      for (let j = y; j >= -13; j -= 17) {
        const z = (y - j) % 34 ? 5 : 9;
        E(x, j, z, 14, null, ink, 7);
        E(x, j, z, 14, null, '#8d8468', 2);
      }
    }
    at(480, 126, 1, -0.045);
    const plate = 'M-397 -75H395L414 -56V53L391 75H-391L-414 56V-56Z';
    at(1, 7);
    P(plate, '#0d0a10');
    end();
    P(plate, '#33474a', ink, 5);
    at(0, 0, 0.986, 0, 0.923);
    P(plate, null, '#cbb68a', 3.5);
    end();
    clip(new Path2D(plate), () => {
      P('M-414 -75H414V-18L-414 24Z', '#405659');
      for (const side of [-1, 1]) {
        for (let j = -75; j < 100; j += 33) poly([380 * side - 19, j, 380 * side + 20, j - 25, 380 * side + 20, j - 8, 380 * side - 19, j + 17], '#c89a35');
        for (let i = 0; i < 14; i++) {
          const u = r(762) - 381,
            v = (78 - r(9)) * side;
          poly([u, v, u + 7, v - 11 * side, u + 16, v - 3 * side, u + 38, v - 6 * side, u + 44, v + 4 * side, u - 4, v + 8 * side], pick(['#8f4326', '#6f3b28', '#3d2422']));
        }
      }
      for (let i = 0; i < 30; i++) {
        const u = r(800) - 400,
          v = r(150) - 75;
        L([u, v, u + 5, v - 2, u + 9, v + 1], '#22363a', 1.4);
      }
    });
    for (const u of [-341, 341]) {
      dot(u, -64, 9, ink);
      E(u, -71, 4, 10, null, '#7a6b52', 4);
    }
    for (const u of [-384, 384]) for (const v of [-44, 44]) screw(u, v, 1.6);
    const forms: Record<string, string> = {
      V: 'M0 0H23L35 70L48 0H71L49 100H20Z',
      O: 'M31 0V21H24V79H31V100H13L1 88V12L13 0ZM39 0H58L70 12V88L58 100H39V79H47V21H39Z',
      L: 'M1 0H26V78H64V100H1Z',
      T: 'M0 0H72V21H0ZM24 27H48V100H24Z',
      M: 'M0 100V0H20L35 47L50 0H70V100H50V52L39 83H31L20 52V100Z',
      S: 'M69 13V30H46V21H35V0H56ZM27 0V21H23V36L57 43L69 55V87L56 100H43V79H47V62L12 55L1 44V13L14 0ZM1 69H23V79H35V100H14L1 87Z',
    };
    for (let j = 0; j < 8; j++) {
      const x = (j < 4 ? -347 : 47) + (j % 4) * 76;
      const d = forms['VOLTMOSS'[j]],
        color = j < 4 ? '#ffd363' : '#c6de74';
      at(x, -43);
      P(d, '#0a1414');
      end();
      at(x, -50);
      P(d, color);
      for (let k = 0; k < 26; k++) dot(r(70), r(100), r(0.9), '#20363a');
      for (let k = 0; k < 4; k++) {
        const u = r(60),
          v = r(90);
        poly([u, v, u + 4, v - 3, u + 6, v, u - 5, v + 6], '#2b4548');
      }
      P(d, null, '#eef6d2', 1.4);
      clip(new Path2D(d), () => P('M-6 -8H90V44H-6Z', '#00000022'));
      end();
    }
    wire('M36 34Q-30 -8 -21 -35C-13 -57 21 -47 12 -26C6 -9 -40 -9 -34 24C-27 57 24 47 31 -4', 12, '#be4923', '#f8964b');
    at(31, -5, 1, 0.21);
    B(-10, -12, 20, 18, '#2f262b', ink, 2, 2);
    for (const j of [-5, 5]) B(j - 2, -22, 4, 12, '#e6c487', ink, 1);
    end();
    end();
  }
  function title() {
    glasshouse();
    B(0, 470, W, 146, '#1a0f10');
    course(-2, 470, W + 4, 90, ['#2a1512', '#6d3f2d', '#5e3730', '#7a4632', '#523028'], 42, 17);
    B(-2, 560, W + 4, 56, '#120c10');
    for (let j = 0; j < 22; j++) {
      const u = r(W),
        v = 566 + r(40);
      poly([u, v, u + 10 + r(10), v - 5 - r(6), u + 18 + r(12), v + 4], r(2) ? '#2a1815' : '#1c1113');
    }
    brick(-2, 466, W + 4, 22);
    for (let j = 0; j < 14; j++) {
      const u = r(W);
      leaf(u, 468, 0.5 + r(0.5), 3.1 + r(1.2), ['#2f6b3a', '#4c9a3e', '#9cc85a'], null);
    }
    for (const x of [40, 916]) {
      B(x - 10, 0, 20, 470, '#101c22');
      L([x - 4, 0, x - 4, 470], '#2c464c', 2);
    }
    for (let j = 0; j < 3; j++) wire(`M-20 ${132 + j * 26}Q240 ${196 + j * 20} 500 ${150 + j * 30}T980 ${118 + j * 24}`, 8, '#22343c', '#43626a', '#0c181d');
    pot(792, 462, 0.5);
    for (let i = 0; i < 4; i++) fern(838 + r(40), 470, 0.5 + r(0.3), r(1.2) - 0.4, ['#1e5233', '#2f7a3a', '#59a34c']);
    sign();
    volt(128, 470, 0.44, 0.06);
    moss(846, 474, 0.42, -0.05);
    for (const [x, y] of [[232, 300], [744, 296]]) {
      L([x, 0, x, y - 46], '#1a2a30', 3);
      dot(x, y - 40, 7, '#0e1a20', '#2c464c', 2);
      lamp(x, y - 32, 0.62);
    }
  }
  function icon(z: number) {
    c.scale(z / 256, z / 256);
    B(0, 0, 256, 256, V(0, 256, ['#123f5c', '#2ba9a4', '#f6d268']));
    dot(150, 88, 42, '#fff6c0');
    B(0, 176, 256, 80, '#15443b');
    volt(64, 150, 0.76, -0.2);
    moss(196, 192, 0.8, 0.14, 'portrait');
  }
  function segment(s: string, x: number, y: number, h = 24, f = '#ffc85a') {
    const w = h / 2;
    at(x - ((s.length * 1.34 - 0.96) * w) / 2, y - h / 2, w / 10);
    for (const k of s) {
      if (k === ':') {
        for (const v of [6, 14]) B(0, v, 2.5, 2.5, f);
        c.translate(6, 0);
        continue;
      }
      const glyphs: Record<string, string> = {
        '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg',
        '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g',
        A: 'abcefg', B: 'cdefg', C: 'adef', D: 'bcdeg', E: 'adefg', F: 'aefg', G: 'acdef', H: 'bcefg',
        J: 'bcde', L: 'def', N: 'ceg', P: 'abefg', R: 'aefg', S: 'acdfg', T: 'defg', U: 'bcdef',
        V: 'cdeg', Y: 'bcdfg', Z: 'abdeg',
      };
      const a = glyphs[k.toUpperCase()];
      if (!a) {
        c.translate(14, 0);
        continue;
      }
      for (const [u, v, b, id] of [
        [0, 0, 0, 'a'],
        [10, 0, 1, 'b'],
        [10, 10, 1, 'c'],
        [0, 20, 0, 'd'],
        [0, 10, 1, 'e'],
        [0, 0, 1, 'f'],
        [0, 10, 0, 'g'],
      ] as const) {
        at(u, v, 1, (b * Math.PI) / 2);
        poly([0.4, 0, 1.65, -1.1, 8.35, -1.1, 9.6, 0, 8.35, 1.1, 1.65, 1.1], a.includes(id) ? f : '#4a3227');
        end();
      }
      c.translate(14, 0);
    }
    end();
  }
  function brassleaf(x: number, y: number, s: number, f = cream) {
    at(x, y, s);
    P('M-10 12Q-20 -8 12 -15Q17 12 -7 12L6 -7Z', f);
    L([-12, 16, 4, -4], f, 2);
    end();
  }
  function gem(x: number, y: number, isV: boolean, s = 1, lit = true) {
    at(x, y, s);
    const a = isV
      ? ['#faffff', '#8cffff', '#13d5ff', '#2476d1']
      : ['#ffffd1', '#d2fc49', '#7ddb1a', '#2f7a1a'];
    if (lit) glow(0, 0, 26, a[2], 0.5);
    if (isV) {
      poly([-4, -13, 10, -13, 5, -1, 10, -1, -6, 14, -3, 4, -11, 4], a[3], ink, 2.4);
      poly([-4, -13, 10, -13, 2, -8, -10, 4], a[1]);
      poly([2, -8, 10, -13, 4, -2, -1, 0], a[2]);
      poly([-10, 4, 2, -8, 9, 0, -4, 4], a[0]);
    } else {
      P('M-7 11L-11 3L-9 -6L8 -15L11 1L6 9Z', a[3], ink, 2.4);
      poly([-7, 10, -10, 3, -8, -6, 8, -14], a[1]);
      poly([-7, 10, 7, -14, 5, 8], a[2]);
      poly([-10, 3, -8, -6, 8, -14, -6, -3], a[0]);
    }
    end();
  }
  function iron(x: number, y: number, w: number, h: number) {
    B(x, y, w, h, X(x, x + w, [steel[2], steel[1], steel[2]]), ink, 2);
    B(x, y + 1, w, 2, '#a9b7a6');
    for (let u = x + 7; u < x + w - 4; u += 36) screw(u, y + h / 2, 0.52);
  }
  function course(x: number, y: number, w: number, h: number, tones: string[], bw = 36, bh = 16) {
    B(x, y, w, h, tones[0]);
    clip(new Path2D(`M${x} ${y}H${x + w}V${y + h}H${x}Z`), () => {
      let row = 0;
      for (let v = y; v < y + h - 1; v += bh) {
        const off = row % 2 ? bw * 0.5 : 0;
        const tall = Math.min(bh - 2, y + h - v - 1);
        if (tall < 3) break;
        for (let u = x - off; u < x + w; u += bw) {
          const left = Math.max(x + 1, u + 1);
          const right = Math.min(x + w - 1, u + bw - 1);
          if (right - left < 5) continue;
          const tone = tones[1 + Math.floor(r(tones.length - 1))];
          B(left, v + 1, right - left, tall, tone);
          L([left, v + 1, right, v + 1], '#ffffff14', 1);
        }
        row++;
      }
    });
  }
  function brick(x: number, y: number, w: number, h: number) {
    course(x, y, w, h, ['#3b241d', '#9a5a3f', '#8d4f38', '#a06446', '#7f4834', '#93583f'], 38, 15);
    L([x, y + 1, x + w, y + 1], '#d1956a99', 1.2);
    L([x, y + h - 1, x + w, y + h - 1], '#1e100e', 2);
  }
  function skirt(x: number, y: number, w: number, h: number, tone: string, kind = 0) {
    const depth = h;
    const points = [x, y, x + w, y];
    let i = x + w;
    while (i > x + 10) {
      const step = 16 + r(26);
      points.push(Math.max(x, i - step), y + depth * (0.45 + r(0.75)));
      i -= step;
    }
    const shape = new Path2D(path(points) + 'Z');
    paint(shape, tone);
    clip(shape, () => {
      const mats = [
        ['#40261f', '#8d5138', '#7d4631', '#98603f', '#6f3e2d'],
        ['#1d2a31', '#455660', '#3e4e58', '#4d5f69', '#37454e'],
        ['#2e251c', '#6a5138', '#5f4830', '#755a3f', '#52412c'],
        ['#33191a', '#8b4429', '#7a3a22', '#9a4d2f', '#6b3221'],
      ][kind];
      if (kind === 1) {
        for (let v = y; v < y + depth; v += 22) {
          B(x, v, w, 20, mats[1 + Math.floor(r(3))]);
          L([x, v, x + w, v], '#0f171d', 1.5);
          for (let u = x + 10; u < x + w - 6; u += 34) dot(u, v + 5, 1.6, '#8fa0a4');
        }
      } else if (kind === 2) {
        for (let v = y; v < y + depth; v += 14) {
          B(x, v, w, 12, mats[1 + Math.floor(r(3))]);
          L([x, v, x + w, v], '#1b1611', 1.2);
        }
        for (let j = 0; j < w / 40; j++) {
          const u = x + r(w);
          L([u, y, u + r(4) - 2, y + depth], '#241c14', 1.2);
        }
      } else {
        course(x, y, w, depth, mats, 40, 15);
      }
    });
    paint(shape, null, kind === 1 ? '#0f1a22' : kind === 2 ? '#1d1712' : kind === 3 ? '#2a1214' : '#2a1512', 1.6);
    L([x + 1, y + 1, x + w - 1, y + 1], '#0b0a0c66', 2);
  }
  function frill(x: number, y: number, s = 1) {
    at(x, y, s);
    for (let i = 0; i < 9; i++) leaf(r(24) - 12, 3, 0.1 + r(0.2), r(3) - 1.5, ['#2c5a2a', '#5f8c30', '#b3c05a'], '#1c211f');
    end();
  }
  function catwalk(x: number, y: number, w: number, active: boolean) {
    at(x, y);
    if (active) {
      B(0, 0, w, 16, '#ffcd55', ink, 2);
      for (let u = 8; u < w - 18; u += 20) poly([u, 2, u + 9, 2, u + 20, 15, u + 11, 15], '#3a2f3a');
      L([5, 1, w - 5, 1], cream, 2);
      L([2, 16, w - 2, 16], ink, 3);
    } else {
      for (let u = 16; u < w - 8; u += 10) dot(u, 1, 1.7, '#d4a356aa');
    }
    for (const u of [6, w - 6]) {
      B(u - 6, 0, 12, 19, V(0, 19, steel), ink, 2, 2);
      lampEye(u, 8, active ? 3 : 0, 0.43);
    }
    end();
  }
  function spring(x: number, y: number, active: boolean) {
    at(x, y);
    B(-35, 0, 70, 15, copper[1], ink, 2.5, 3);
    L([-32, 3, 32, 3], copper[0], 2);
    for (const side of [-1, 1]) {
      at(0, 0, side, 0, 1);
      leaf(4, 2, 0.63, active ? 1.23 : 1.6, active ? ['#3c782e', '#9dcd29', '#eeff9c'] : ['#304524', '#586134', '#906b42']);
      leaf(19, 2, 0.43, 1.99);
      screw(29, 8, 0.67);
      end();
    }
    E(0, -1, active ? 24 : 13, active ? 7 : 5, active ? '#ffdf3a' : '#6c5a2d', ink, 2);
    if (active) for (let j = 0; j < 2; j++) poly([-11, -9 - j * 9, 0, -18 - j * 9, 11, -9 - j * 9, 11, -4 - j * 9, 0, -13 - j * 9, -11, -4 - j * 9], '#fff4ad', ink, 1.5);
    lampEye(0, 8, active ? 1 : 0, 0.55);
    end();
  }
  function bridge(x: number, y: number, w: number, h = 31, kind = 'brick') {
    at(x, y);
    B(-1, 0, w + 2, h + 3, '#08101a', ink, 2);
    if (kind === 'brick') brick(0, 6, w, h - 6);
    else {
      B(0, 4, w, h - 4, '#2c2a33');
      for (let u = 0; u + 32 <= w; u += 32)
        for (const d of [0, 1]) L([u, 6 + d * (h - 10), u + 32, h - 4 - d * (h - 10)], '#7c5a45', 4);
      iron(0, h - 6, w, 7);
    }
    let a = 0;
    while (a < w) {
      const b = w - a > 65 ? 34 + r(21) : w - a;
      poly([a, 0, a + b, 0, a + b, 9, a + b - 5, 12, a + 2, 11, a, 8], '#d9a457', ink, 1.8);
      L([a + 2, 1, a + b - 2, 1], '#ffdb94', 2);
      a += b;
    }
    for (const u of [7, w - 7]) {
      B(u - 6, 1, 12, Math.min(h, 27), V(0, 27, steel), ink, 1.4, 2);
      screw(u, 8, 0.67);
    }
    if (kind === 'brick') {
      for (let j = 0; j < w / 62; j++) frill(14 + r(w - 28), 0);
      for (let j = 0; j < w / 98; j++) {
        let u = r(w),
          v = 13;
        for (let k = 0; k < 2 + r(5); k++) {
          leaf(u, v, 0.15 + r(0.22), 3.15 + (k % 2 ? 1 : -1) * 0.72);
          u += r(8) - 4;
          v += 6;
        }
      }
    }
    end();
  }
  function lift(x: number, y: number) {
    for (const u of [x - 42, x + 42]) {
      for (let j = 65; j < y; j += 8) E(u, j, 3, 5, null, '#0b1119', 3), E(u, j, 2, 4, null, '#8d7a5f', 1);
      dot(u, 63, 13, '#7d4a2c', ink, 3);
      dot(u, 63, 8, '#3d3744', '#bd8038', 2);
      screw(u, 63);
    }
    iron(x - 57, 43, 114, 11);
    at(x, y);
    for (const u of [-41, 41]) {
      B(u - 4, -12, 8, 14, '#e09627', ink, 2);
      screw(u, -12, 0.96);
    }
    const mask = B(-59, 0, 118, 21, '#ffcd4d', ink, 3, 3);
    clip(mask, () => {
      for (let j = -74; j < 67; j += 20) poly([j, 1, j + 10, 1, j + 26, 21, j + 16, 21], '#2b2431');
    });
    L([-55, 1, 55, 1], cream, 2);
    B(-22, -2, 44, 25, V(-2, 25, steel), ink, 2, 3);
    for (const i of [-9, 9]) L([i - 6, 14, i, 6, i + 6, 14], '#fff063', 3);
    for (const u of [-51, 51]) screw(u, 11, 0.69);
    end();
  }
  function knife(x: number, y: number, on = false) {
    at(x, y, on ? -1 : 1, 0, 1);
    B(-24, -10, 48, 10, V(-10, 10, brass), ink, 2, 2);
    wire('M-1 -10L18 -39', 6);
    at(18, -39, 1, 0.52);
    B(-8, -13, 16, 20, '#e0421c', ink, 3, 5);
    L([-4, -8, -4, -1], '#ffb47a', 2);
    end();
    dot(0, -10, 10, '#6a4a3d', ink, 2);
    screw(0, -10, 0.9);
    end();
  }
  function plate(x: number, y: number, lit = true) {
    at(x, y);
    B(-33, -7, 66, 7, V(-7, 7, brass), ink, 2, 1);
    B(-28, lit ? -9 : -15, 56, lit ? 5 : 10, '#ffc34d', ink, 2);
    B(-18, -4, 36, 12, '#2e2223', ink, 2, 2);
    B(-13, 0, 26, 4, lit ? '#ffe94a' : '#8f4127');
    if (lit) glow(0, 1, 22, '#ffe624', 0.5);
    end();
  }
  function trench(x: number, y: number, w: number, v: boolean) {
    at(x, y);
    B(0, 0, w, 23, v ? '#0a5f8f' : '#4d1a58', ink, 3);
    if (v) {
      B(0, 1, w, 8, '#0f7fae');
      for (let u = 0; u < w; u += 32) E(u + 7, 8 + r(9), 3 + r(7), 1.2, '#8ae8ff');
      let a = [0, 0];
      for (let i = 9; i < w; i += 8) a.push(i, r(13) - 9);
      a.push(w, 0);
      L(a, '#20faff', 5);
      L(a, '#e5ffff', 2);
      for (const u of [25, w - 38]) L([u, -4, u - 7, -15, u + 4, -13, u, -26], '#8bffff', 2);
    } else {
      B(0, 1, w, 9, '#68207a');
      for (let u = 5; u < w - 20; u += 24) {
        const d = `M${u} 11q10 -${26 + r(18)} 28 0`;
        L(d, ink, 8);
        L(d, '#a634b8', 4);
        for (let k = 0; k < 2; k++) {
          const a = u + 3 + k * 13,
            h = 9 + r(13);
          poly([a - 4, 2, a + 1 + r(7), -h, a + 6, 1], '#d24be0', ink, 1.4);
        }
      }
    }
    for (const u of [1, w - 1]) B(u - 5, -3, 10, 24, V(0, 20, steel), ink, 2);
    end();
  }
  function door(x: number, y: number, v: boolean) {
    at(x, y);
    const col = v ? '#62ffff' : '#c8f04f';
    if (v) {
      B(-38, -83, 76, 83, X(-38, 76, steel), ink, 3, 4);
      B(-31, -74, 62, 73, V(-74, 73, ['#34505a', '#0e1a26']), ink, 3);
      for (const u of [-25, 25]) {
        for (let j = 0; j < 7; j++) B(u - 4, -48 + j * 5, 8, 4, copper[1], ink, 1);
        B(u - 2, -62, 4, 13, col, ink, 1);
      }
      B(-16, -61, 32, 49, '#0a2a36', '#3fd6ed', 1.6, 2);
      bolt(0, -38, 0.83, col);
      for (const i of [-29, 29]) screw(i, -78, 0.65);
      iron(-38, -7, 76, 7);
    } else {
      const d = 'M-33 0V-46C-33 -87 33 -94 33 -46V0Z';
      P(d, '#43392a', ink, 6);
      clip(new Path2D(d), () => {
        for (let i = -2; i <= 2; i++) L([i * 11, -70 + Math.abs(i) * 5, i * 11, -1], '#6d4a32', 7);
      });
      P('M-22 -4V-49C-22 -81 22 -78 22 -49V-4Z', '#1d3428', '#8fbf3a', 2);
      brassleaf(0, -37, 0.89, col);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 11;
        leaf(34 * Math.cos(a), -43 - 35 * Math.sin(a), 0.27 + r(0.16), 1.4 - a + r(1));
      }
      for (const u of [-32, 32]) for (let i = 0; i < 3; i++) leaf(u, -48 + i * 12, 0.31, 2.5 + r(1.6));
      B(-34, -6, 68, 6, '#b6763d', ink, 2);
    }
    end();
  }
  function lamp(x: number, y: number, s: number) {
    at(x, y, s);
    L([0, -100, 0, -7], '#101c22', 4);
    poly([-18, 0, -102, 167, 100, 167, 18, 0], '#ffd2591c');
    poly([-18, 0, -62, 167, 60, 167, 18, 0], '#ffe07a14');
    E(0, 150, 74, 16, '#ffd2591e');
    E(0, 2, 12, 7, '#ffeaa8');
    B(-7, -24, 14, 11, '#5d3422', '#2a1a12', 2);
    P('M-26 0Q-18 -18 -5 -17H5Q18 -18 26 0Z', V(-18, 18, steel), '#2c3a3e', 2);
    L([-23, 1, 23, 1], '#ffbc52', 2);
    end();
  }
  function crate(x: number, y: number) {
    at(x, y);
    B(-22, -44, 44, 44, '#b0743f', ink, 3);
    for (const u of [-13, -4, 5, 13]) L([u, -42, u, -3], '#7d4a29', 2);
    L([-18, -5, 18, -39], ink, 8);
    L([-18, -5, 18, -39], '#dda45c', 5);
    for (const u of [-41, -5]) {
      B(-22, u - 2, 44, 7, '#cb884c', ink, 1.7);
      for (const j of [-17, 17]) screw(j, u + 1, 0.47);
    }
    for (const i of [-1, 1]) L([i * 5, -18, i * 5, -27, i * 5 - 3, -23, i * 5, -27, i * 5 + 3, -23], cream, 2);
    end();
  }
  function lampEye(x: number, y: number, state = 1, s = 1) {
    at(x, y, s);
    dot(0, 0, 12, V(-12, 24, brass), ink, 2);
    const f = ['#5b3c33', '#e4ff39', '#ff5521', '#ffc62e'][state];
    dot(0, 0, 8, f, ink, 2);
    dot(0, 0, 8, V(-8, 16, ['#ffffff30', '#00000038']));
    if (state) dot(-2.5, -3, 3, '#fffdec');
    end();
  }
  function meter(angle: number) {
    at(480, 244);
    const d = 'M-123 54L-139 -44Q-142 -58 -128 -65Q0 -134 128 -65Q142 -58 139 -44L123 54L108 66H-108Z';
    P(d, V(-99, 160, steel), ink, 8);
    P(d, null, '#c3b486', 2);
    at(0, -2, 0.925, 0, 0.88);
    P(d, '#cdb37d', ink, 5);
    clip(new Path2D(d), () => {
      P('M-132 -93H132V-30L-132 -4Z', '#ead6a2');
      for (let i = 0; i < 40; i++) L([-130 + r(260), -90 + r(150), -120 + r(240), -86 + r(146)], '#b59a6e', 1.2);
    });
    at(0, 51);
    for (let j = 0; j < 41; j++) {
      at(0, 0, 1, (-20 + j) * 0.0415);
      const col = j < 7 ? '#ab2920' : j < 33 ? '#3a2a26' : '#4b7225';
      L([0, -138, 0, j % 5 ? -128 : -118], col, j % 5 ? 1.8 : 4);
      if (j % 10 === 0) type(String(j * 2.5), 0, -105, 12, col);
      end();
    }
    end();
    L('M-111 -47Q-3 -127 111 -47', '#412829', 2);
    bolt(-93, 11, 1.04, '#703121', null);
    brassleaf(90, 11, 1, '#526722');
    stamp('LINK', 0, -18, 15, '#6b4c35', 53);
    at(0, 46, 1, angle);
    P('M-3 0L0 -132L4 0Z', '#ba231f', '#57221b', 1.1);
    end();
    dot(0, 46, 18, '#31202a', ink, 3);
    screw(0, 46, 2);
    P('M-130 15L-95 -88L-36 -92L-110 45ZM-95 51L-24 -87L-10 -87L-85 51Z', '#fff9cb28');
    end();
    end();
  }
  function porthole(x: number, id: string, left: boolean, showVolt: boolean) {
    at(x, 242);
    const on = left || id === 'rematch',
      lost = !left && id === 'partner-left';
    dot(0, 0, 92, ink);
    dot(0, -4, 88, V(-92, 176, brass), ink, 3);
    dot(0, -4, 82, V(-92, 176, steel), ink, 2);
    for (let j = 0; j < 8; j++) {
      at(0, -4, 1, (j * Math.PI) / 4);
      screw(0, 76, 0.86);
      end();
    }
    at(0, -4);
    clip(dot(0, 0, 68, '#131a24', ink, 4), () => {
      if (on) {
        glow(0, 0, 78, showVolt ? '#18d4ee' : '#87e845', 0.9);
        if (showVolt) volt(-4, 11, 0.66, 0.14);
        else moss(11, 21, 0.6, -0.12);
      } else {
        wash(0.22);
        moss(9, 24, 0.6, -0.12);
        end();
        if (lost) {
          L([-24, -24, 24, 24], ink, 18);
          L([24, -24, -24, 24], ink, 18);
          L([-24, -24, 24, 24], '#ff5429', 10);
          L([24, -24, -24, 24], '#ff5429', 10);
        } else stamp('?', 0, 1, 58, '#ffe394', 37, 0.9);
      }
      P('M-60 -8Q-46 -70 34 -50L-24 -9L-44 2ZM-40 16L40 -46L44 -42L-34 22Z', '#ffffe41c');
    });
    end();
    at(0, 73, 1, left ? -0.045 : 0.045);
    B(-62, -15, 124, 30, V(-15, 30, ['#4c555b', '#1a252b']), ink, 3, 4);
    L([-59, -13, 58, -13], '#9d957b', 1.5);
    stamp(left ? 'YOU' : lost ? 'OFFLINE' : on ? (showVolt ? 'VOLT' : 'MOSS') : 'OPEN', 11, 0, 17, cream, left ? 41 : lost ? 73 : 51);
    lampEye(-44, 0, lost ? 2 : on ? 1 : 0, 0.79);
    end();
    end();
  }
  function housing(id: string) {
    const after = id === 'partner-left' || id === 'rematch';
    if (!after) {
      glasshouse();
      B(0, 0, W, H, '#04121f45');
    }
    for (let j = 0; j < 2; j++) {
      at(j ? 960 : 0, 0, j ? -1 : 1, 0, 1);
      if (!after) for (let i = 0; i < 6; i++) fern(r(150), 600, 1 + r(1.3), r(1.8) - 0.7, ['#123c2e', '#1f5c3a', '#3d8347']);
      wire('M-68 185Q177 148 209 -40', 22, '#46363c', '#8f6353');
      if (j === 1 && id === 'partner-left') {
        wire('M108 289Q52 275 58 352', 15, '#67241b', '#eb6443');
        B(42, 346, 33, 24, V(346, 24, steel), ink, 4, 5);
        for (const u of [50, 65]) B(u - 3, 369, 7, 15, '#d49240', ink, 2);
        flash('M49 384L35 393L47 397L28 410');
      } else wire('M-16 302Q74 359 144 285', 15, '#5d2824', '#dc6731');
      if (!after) {
        wire('M211 479Q14 626 -49 417', 22, '#282830', '#7c5f4b');
        if (j === 0) coil(97, 387, 0.55);
        else {
          for (let k = 0; k < 4; k++) leaf(90, 412, 1 + r(0.7), r(2) - 1);
          pot(80, 409, 0.55);
        }
      }
      at(123, 288);
      B(-35, -71, 43, 142, copper[1], ink, 3, 6);
      for (let i = -66; i < 67; i += 16) iron(-41, i, 52, 8);
      end();
      for (const x of [187, 227])
        for (let k = 0; k < 11; k++) {
          E(x, k * 13, k % 2 ? 3 : 8, 11, null, ink, 6);
          E(x, k * 13, k % 2 ? 3 : 8, 11, null, '#7d6c58', 2);
        }
      if (!after) for (let i = 0; i < 7; i++) leaf(101 + r(46), 602, 1.3 + r(1.5), r(3) - 1.8);
      end();
    }
    if (!after) motes(14);
    const d = 'M110 175L147 108H290L341 83H621L673 108H813L850 175V486L808 546H556L526 566H434L404 546H152L110 486Z';
    at(0, 17);
    P(d, ink, ink, 12);
    end();
    P(d, '#8a6f4e', ink, 8);
    P(d, null, '#c08b55', 3);
    at(480, 318, 0.976, 0, 0.96);
    c.translate(-480, -318);
    P(d, V(100, 443, ['#8d968e', '#4a5a5d', '#3a464c', '#28313a']), ink, 5);
    clip(new Path2D(d), () => {
      for (let i = 0; i < 30; i++) {
        const x = r(765) + 100,
          y = r(444) + 90;
        L([x, y, x + 7 + r(19), y - r(9)], '#8d7a66', 1);
      }
    });
    for (const u of [107, 800]) {
      B(u, 88, 54, 485, '#1d15222e');
      L([u + 24, 96, u + 24, 528], ink, 2);
    }
    end();
    for (const side of [-1, 1]) {
      at(480, 0, side, 0, 1);
      for (const [x, y] of [
        [305, 132],
        [342, 184],
        [343, 495],
        [296, 522],
        [56, 535],
        [350, 361],
      ])
        screw(x, y, 1.37);
      for (const y of [351, 490, 502, 514])
        for (let i = 0; i < 6; i++) {
          const x = 158 + i * 23;
          L([x, y, x + 15, y], '#8b8778', 4);
          L([x, y - 2, x + 15, y - 2], ink, 5);
        }
      end();
    }
    if (id !== 'partner-left') {
      for (let j = 0; j < 5; j++) leaf(817 + r(24), 142 + r(30), 0.67 + r(0.5), r(3) + 0.1);
      vine('M830 123Q790 49 743 62T684 91', 684, 91, 0.55);
    }
    for (let j = 0; j < 3; j++) leaf(130 + r(13), 419 + r(44), 0.8 + r(0.4), r(3) - 2.5);
  }
  function toggle(x: number, y: number, name: string, on = true) {
    at(x, y);
    B(-42, -15, 84, 30, V(-15, 30, steel), ink, 2, 3);
    B(9, -12, 27, 24, ink, null, 0, 3);
    stamp(name, -16, 0, 11, cream, 40);
    const v = on ? -1 : 1;
    B(11, v * 5 - 5, 23, 11, V(v * 5 - 5, 11, on ? brass : steel), ink, 1, 2);
    L([15, v * 5 - 3, 29, v * 5 - 3], cream, 1);
    end();
  }
  return {
    at,
    end,
    wash,
    P,
    L,
    B,
    E,
    V,
    X,
    poly,
    dot,
    clip,
    wire,
    type,
    glow,
    leaf,
    fern,
    flash,
    screw,
    rag,
    bolt,
    brassleaf,
    glasshouse,
    grain,
    stamp,
    volt,
    moss,
    gem,
    lampEye,
    lamp,
    segment,
    bridge,
    knife,
    lift,
    crate,
    trench,
    door,
    plate,
    iron,
    title,
    icon,
    key,
    meter,
    porthole,
    housing,
    cream,
    ink,
    steel,
    brass,
    toggle,
    catwalk,
    spring,
    coil,
    pot,
    fungus,
    vine,
    skirt,
  };
}
export type Art = ReturnType<typeof workshop>;
