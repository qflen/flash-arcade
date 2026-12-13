/** Cached painted layers for the menus: the title diorama, the HUD plate and the playfield frame. */
import {
  INK, PAL, brush, cable, chain, lerpc, makeCanvas, noise1, painted, plate, rgba, rivet, rng, speckle, stamp, stencil, type Ctx,
} from './art';
import { pylon } from './render';

export const W = 960;
export const H = 616;
export const HUD = 40;
/** Top of the title's brick wall. */
export const WALL_Y = 516;

function layer(dpr: number, w = W, h = H): [HTMLCanvasElement, Ctx] {
  const [c, g] = makeCanvas(w * dpr, h * dpr);
  g.scale(dpr, dpr);
  return [c, g];
}

export interface TitleLayers {
  back: HTMLCanvasElement;
  sign: HTMLCanvasElement;
  /** Sign pivot (between the chains) in stage coordinates, and its offset inside the sign canvas. */
  signPivot: { x: number; y: number; ox: number; oy: number; w: number; h: number };
  front: HTMLCanvasElement;
  over: HTMLCanvasElement;
}

/** The night-shift substation diorama behind the title. */
export function buildTitle(dpr: number): TitleLayers {
  const R = rng(5);
  const [back, g] = layer(dpr);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#132a38');
  sky.addColorStop(0.42, '#2c4860');
  sky.addColorStop(0.7, '#584c76');
  sky.addColorStop(0.88, '#a26e7a');
  sky.addColorStop(1, '#d49a6c');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) brush(g, R() * W, 150 + R() * 300, 120 + R() * 160, 10 + R() * 18, R() < 0.5 ? '#8a6f90' : '#3e5470', 0.22 + R() * 0.2, 100 + i, 5);
  for (let i = 0; i < 10; i++) brush(g, R() * W, 380 + R() * 120, 160 + R() * 140, 8 + R() * 10, '#e8a070', 0.18, 200 + i, 6);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = rgba('#e8f0ff', 0.3 + R() * 0.5);
    g.fillRect(R() * W, R() * 230, 1.2, 1.2);
  }
  // far pylons and the lines between them
  pylon(g, 120, 470, 340, 'rgba(40,40,70,0.75)', 2);
  pylon(g, 905, 440, 210, 'rgba(60,55,90,0.6)', 1.5);
  g.strokeStyle = 'rgba(30,30,50,0.6)';
  g.lineWidth = 1.2;
  for (const dy of [0, 14, 28]) {
    g.beginPath();
    g.moveTo(208, 222 + dy);
    g.quadraticCurveTo(520, 320 + dy, 960, 300 + dy);
    g.stroke();
  }
  // greenhouse glass behind, catching the last light
  {
    const gx = 470, gy = 250, gw = 470, gh = 280;
    g.save();
    const glass = new Path2D();
    glass.moveTo(gx, gy + gh);
    glass.lineTo(gx, gy + 80);
    glass.quadraticCurveTo(gx + gw / 2, gy - 40, gx + gw, gy + 80);
    glass.lineTo(gx + gw, gy + gh);
    glass.closePath();
    painted(g, glass, 'rgba(170,210,220,0.22)', 'rgba(90,120,150,0.14)', gx, gy, gx + gw, gy + gh);
    g.save();
    g.clip(glass);
    for (let i = 0; i < 4; i++) brush(g, gx + 60 + i * 110, gy + gh - 40, 60, 60, '#20382a', 0.55, 900 + i, 4);
    g.restore();
    g.strokeStyle = 'rgba(200,220,225,0.55)';
    g.lineWidth = 3;
    g.stroke(glass);
    g.lineWidth = 2;
    for (let i = 1; i < 8; i++) {
      const x = gx + (i * gw) / 8;
      g.beginPath();
      g.moveTo(x, gy + gh);
      g.lineTo(x, gy + 80 - Math.sin((i / 8) * Math.PI) * 58);
      g.stroke();
    }
    for (const yy of [gy + 140, gy + 200]) {
      g.beginPath();
      g.moveTo(gx, yy);
      g.lineTo(gx + gw, yy);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 6;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(gx + 40 + i * 110, gy + gh - 20);
      g.lineTo(gx + 80 + i * 110, gy + 100);
      g.stroke();
    }
    g.fillStyle = 'rgba(30,40,60,0.5)';
    g.beginPath();
    g.moveTo(gx + gw * 0.5, gy + 140);
    g.lineTo(gx + gw * 0.5 + 40, gy + 150);
    g.lineTo(gx + gw * 0.5 + 22, gy + 176);
    g.lineTo(gx + gw * 0.5 + 52, gy + 200);
    g.lineTo(gx + gw * 0.5, gy + 200);
    g.fill();
    for (let i = 0; i < 70; i++) {
      const t = R();
      const x = gx + R() * gw * 0.55;
      const y = gy + gh - R() * 200 * (1 - t * 0.5);
      g.fillStyle = rgba(R() < 0.5 ? '#2f5a3a' : '#4a7a3a', 0.75);
      g.beginPath();
      g.ellipse(x, y, 4, 2.4, R() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  // a transformer on the left, insulators on its lid and a warning plate
  {
    const tx = 24, ty = 352, tw = 180, th = 170;
    const p = new Path2D();
    p.rect(tx, ty, tw, th);
    painted(g, p, '#3a4a58', '#1c2430', tx, ty, tx + tw, ty + th);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = 'rgba(10,14,20,0.5)';
      g.fillRect(tx + 14 + i * 23, ty + 20, 9, 126);
      g.fillStyle = 'rgba(140,160,170,0.18)';
      g.fillRect(tx + 14 + i * 23, ty + 20, 2, 126);
    }
    g.strokeStyle = 'rgba(10,12,16,0.9)';
    g.lineWidth = 2;
    g.stroke(p);
    for (const ix of [tx + 32, tx + 90, tx + 148]) {
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? '#c8c0b0' : '#e8e0d0';
        g.beginPath();
        g.ellipse(ix, ty - 6 - k * 8, 10 - k * 0.5, 3.2, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(20,20,20,0.6)';
        g.lineWidth = 1;
        g.stroke();
      }
    }
    plate(g, tx + 62, ty + 58, 58, 42, { base: '#e8dcc0', seed: 7, line: 1.2, m: 5 });
    g.fillStyle = PAL.enamelRed;
    g.beginPath();
    g.moveTo(tx + 91, ty + 66);
    g.lineTo(tx + 106, ty + 93);
    g.lineTo(tx + 76, ty + 93);
    g.closePath();
    g.fill();
    g.fillStyle = PAL.spark;
    g.beginPath();
    g.moveTo(tx + 93, ty + 71);
    g.lineTo(tx + 87, ty + 82);
    g.lineTo(tx + 92, ty + 82);
    g.lineTo(tx + 88, ty + 90);
    g.lineTo(tx + 97, ty + 79);
    g.lineTo(tx + 92, ty + 79);
    g.closePath();
    g.fill();
  }
  // the girder across the top that everything hangs from
  {
    const gy = 10;
    const gp = new Path2D();
    gp.rect(-10, gy, W + 20, 26);
    painted(g, gp, '#6a747c', '#2e363c', 0, gy, 0, gy + 26);
    speckle(g, gp, 0, gy, W, 26, '#2a2018', 500, 31, 1.4, 0.3);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.stroke(gp);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(-10, gy + 26, W + 20, 5);
    for (let x = 12; x < W; x += 36) {
      rivet(g, x, gy + 6, 2.4);
      rivet(g, x, gy + 20, 2.4);
    }
    for (let i = 0; i < 7; i++) {
      const rx = 40 + R() * 880;
      const rg = g.createLinearGradient(rx, gy, rx, gy + 70);
      rg.addColorStop(0, 'rgba(138,75,42,0.6)');
      rg.addColorStop(1, 'rgba(138,75,42,0)');
      g.fillStyle = rg;
      g.fillRect(rx, gy + 18, 3, 40 + R() * 50);
    }
    stamp(g, 'SUBSTATION 7', 930, gy + 13, { size: 9, align: 'right', color: 'rgba(239,230,207,0.6)', track: 2 });
  }
  // the lamp bracket on the right, the shade and its warm cone
  {
    const lx = 790;
    const ly = 214;
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(930, 36);
    g.lineTo(930, ly - 50);
    g.quadraticCurveTo(930, ly - 72, lx + 24, ly - 64);
    g.lineTo(lx, ly - 64);
    g.stroke();
    g.strokeStyle = '#4a5258';
    g.lineWidth = 2.4;
    g.stroke();
    g.save();
    g.globalCompositeOperation = 'lighter';
    const cone = new Path2D();
    cone.moveTo(lx - 16, ly - 38);
    cone.lineTo(lx + 16, ly - 38);
    cone.lineTo(lx + 150, H);
    cone.lineTo(lx - 150, H);
    cone.closePath();
    const cg = g.createLinearGradient(lx, ly, lx, H);
    cg.addColorStop(0, 'rgba(255,198,90,0.3)');
    cg.addColorStop(1, 'rgba(255,198,90,0.03)');
    g.fillStyle = cg;
    g.fill(cone);
    g.restore();
    const shade = new Path2D();
    shade.moveTo(lx - 24, ly - 36);
    shade.lineTo(lx - 10, ly - 62);
    shade.lineTo(lx + 10, ly - 62);
    shade.lineTo(lx + 24, ly - 36);
    shade.closePath();
    painted(g, shade, '#5a6a5a', '#263026', lx - 24, ly - 62, lx + 24, ly - 36);
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.stroke(shade);
    g.fillStyle = '#fff0b0';
    g.beginPath();
    g.ellipse(lx, ly - 35, 12, 4, 0, 0, Math.PI * 2);
    g.fill();
  }

  // ------ the enamel sign, hung crooked on two chains
  const SW = 540, SH = 178;
  const pad = 24;
  const [sign, s] = layer(dpr, SW + pad * 2, SH + pad * 2);
  s.translate(pad, pad);
  {
    s.fillStyle = 'rgba(0,0,0,0.4)';
    s.beginPath();
    s.roundRect(8, 10, SW, SH, 14);
    s.fill();
    const sp = new Path2D();
    sp.roundRect(0, 0, SW, SH, 14);
    painted(s, sp, '#f6eed8', '#d8c8a4', 0, 0, SW * 0.3, SH);
    speckle(s, sp, 0, 0, SW, SH, '#7a6a50', 900, 3, 1.4, 0.22);
    s.save();
    s.clip(sp);
    s.lineWidth = 14;
    s.strokeStyle = PAL.enamelRed;
    s.beginPath();
    s.roundRect(13, 13, SW - 26, SH - 26, 8);
    s.stroke();
    s.lineWidth = 2;
    s.strokeStyle = 'rgba(255,255,255,0.35)';
    s.beginPath();
    s.roundRect(7, 7, SW - 14, SH - 14, 10);
    s.stroke();
    const gg = s.createLinearGradient(0, SH * 0.45, 0, SH);
    gg.addColorStop(0, 'rgba(80,60,30,0)');
    gg.addColorStop(1, 'rgba(80,60,30,0.35)');
    s.fillStyle = gg;
    s.fillRect(0, 0, SW, SH);
    // rust weeping from the bottom screws
    for (const rx of [22, SW - 22]) {
      const rg = s.createLinearGradient(0, SH - 22, 0, SH);
      rg.addColorStop(0, 'rgba(138,75,42,0.7)');
      rg.addColorStop(1, 'rgba(138,75,42,0.1)');
      s.fillStyle = rg;
      s.fillRect(rx - 2, SH - 22, 4, 22);
    }
    const r = rng(17);
    for (let i = 0; i < 12; i++) {
      const edge = r();
      const cx = edge < 0.5 ? (r() < 0.5 ? r() * 30 : SW - r() * 30) : r() * SW;
      const cy = edge < 0.5 ? r() * SH : r() < 0.5 ? r() * 26 : SH - r() * 26;
      const n = noise1(300 + i);
      const rad = 3 + r() * 9;
      const cp = new Path2D();
      for (let k = 0; k <= 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        cp.lineTo(cx + Math.cos(a) * rad * (1 + 0.4 * n(k)), cy + Math.sin(a) * rad * (1 + 0.4 * n(k + 5)));
      }
      cp.closePath();
      s.fillStyle = PAL.rust;
      s.fill(cp);
      s.save();
      s.clip(cp);
      s.fillStyle = '#2e2a28';
      s.beginPath();
      s.arc(cx + 1, cy + 1, rad * 0.6, 0, Math.PI * 2);
      s.fill();
      s.restore();
      s.strokeStyle = 'rgba(30,20,10,0.8)';
      s.lineWidth = 1;
      s.stroke(cp);
    }
    s.restore();
    s.strokeStyle = INK;
    s.lineWidth = 2.6;
    s.stroke(sp);
    for (const [x, y] of [[22, 22], [SW - 22, 22], [22, SH - 22], [SW - 22, SH - 22]]) rivet(s, x, y, 5, true, x + y);
    stencil(s, 'VOLT', 74, 118, { size: 80, weight: 22, track: 3, seed: 4, color: '#1f2a30', chips: 34, bridge: 5 });
    // the ampersand is a cable that loops and ends in a plug
    {
      s.save();
      s.lineCap = 'round';
      s.lineJoin = 'round';
      const P: [number, number][] = [[262, 112], [288, 72], [296, 48], [283, 38], [270, 50], [279, 76], [306, 108], [316, 90]];
      const draw = (wd: number, c: string) => {
        s.strokeStyle = c;
        s.lineWidth = wd;
        s.beginPath();
        s.moveTo(P[0][0], P[0][1]);
        for (let i = 1; i < P.length - 1; i++) {
          const mx = (P[i][0] + P[i + 1][0]) / 2;
          const my = (P[i][1] + P[i + 1][1]) / 2;
          s.quadraticCurveTo(P[i][0], P[i][1], mx, my);
        }
        s.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
        s.stroke();
      };
      draw(12, INK);
      draw(7, PAL.enamelRed);
      draw(1.8, 'rgba(255,200,190,0.6)');
      const pl = new Path2D();
      pl.roundRect(311, 74, 17, 15, 3);
      s.fillStyle = '#2a2a2a';
      s.fill(pl);
      s.strokeStyle = INK;
      s.lineWidth = 1.4;
      s.stroke(pl);
      s.fillStyle = PAL.brass;
      s.fillRect(315, 67, 2.6, 8);
      s.fillRect(321, 67, 2.6, 8);
      s.restore();
    }
    stencil(s, 'MOSS', 322, 150, { size: 80, weight: 22, track: 3, seed: 9, color: '#2d4a2a', chips: 34, bridge: 5 });
    stamp(s, 'KEEP OUT AFTER DARK', 160, SH - 26, { size: 10, color: '#5a3a2a', align: 'center', track: 2 });
    s.fillStyle = '#e0a81e';
    s.strokeStyle = INK;
    s.lineWidth = 1.6;
    const bolt = new Path2D();
    bolt.moveTo(52, 30);
    bolt.lineTo(40, 56);
    bolt.lineTo(50, 56);
    bolt.lineTo(42, 78);
    bolt.lineTo(62, 48);
    bolt.lineTo(52, 48);
    bolt.lineTo(60, 30);
    bolt.closePath();
    s.fill(bolt);
    s.stroke(bolt);
    const lf = new Path2D();
    lf.moveTo(508, 150);
    lf.quadraticCurveTo(490, 122, 512, 106);
    lf.quadraticCurveTo(530, 128, 508, 150);
    s.fillStyle = '#5a9a3a';
    s.fill(lf);
    s.stroke(lf);
    s.beginPath();
    s.moveTo(508, 148);
    s.lineTo(512, 110);
    s.stroke();
  }
  const signPivot = { x: 480, y: 70, ox: pad + SW / 2, oy: pad, w: SW + pad * 2, h: SH + pad * 2 };

  // ------ front: the brick wall, the props the heroes stand on, cable and bramble
  const [front, f] = layer(dpr);
  const WY = WALL_Y;
  {
    const wall = new Path2D();
    wall.rect(0, WY, W, H - WY);
    f.fillStyle = PAL.mortar;
    f.fill(wall);
    const r = rng(31);
    for (let row = 0, y = WY; y < H; row++, y += 22) {
      for (let x = row % 2 ? -24 : 0; x < W; x += 48) {
        const b = new Path2D();
        b.roundRect(x + 2, y + 2, 44, 18, 2);
        painted(f, b, lerpc('#8a5a44', '#a87a5a', r() * 0.5), lerpc('#4a2e22', '#6a4030', r()), x, y, x + 20, y + 22);
        speckle(f, b, x, y, 48, 22, '#2a1a10', 18, Math.floor(r() * 1e5), 1.5, 0.35);
        f.fillStyle = 'rgba(255,220,180,0.18)';
        f.fillRect(x + 3, y + 2.5, 42, 1.6);
        f.strokeStyle = 'rgba(20,14,10,0.7)';
        f.lineWidth = 1.1;
        f.stroke(b);
        if (r() < 0.18) {
          f.strokeStyle = 'rgba(20,14,10,0.6)';
          f.beginPath();
          f.moveTo(x + 10 + r() * 20, y + 3);
          f.lineTo(x + 14 + r() * 20, y + 12);
          f.lineTo(x + 10 + r() * 20, y + 19);
          f.stroke();
        }
      }
    }
    const cap = new Path2D();
    cap.rect(0, WY - 10, W, 12);
    painted(f, cap, '#7a8088', '#3a4046', 0, WY - 10, 0, WY + 2);
    f.strokeStyle = INK;
    f.lineWidth = 2;
    f.stroke(cap);
    for (let i = 0; i < 90; i++) {
      const x = r() * W;
      const y = WY - 10 + r() * 4;
      f.fillStyle = rgba(r() < 0.5 ? PAL.leaf : PAL.leafDark, 0.9);
      f.beginPath();
      f.ellipse(x, y, 3 + r() * 6, 2 + r() * 3, 0, 0, Math.PI * 2);
      f.fill();
    }
    for (let i = 0; i < 70; i++) {
      const x = r() * W;
      const y = WY + 20 + Math.floor(r() * 4) * 22;
      f.fillStyle = rgba('#5a9a3a', 0.8);
      f.beginPath();
      f.ellipse(x, y, 2 + r() * 4, 1.4, 0, 0, Math.PI * 2);
      f.fill();
    }
    // chalk tally on the bricks
    f.strokeStyle = 'rgba(235,235,225,0.55)';
    f.lineWidth = 1.6;
    f.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      f.beginPath();
      f.moveTo(196 + i * 7, WY + 36);
      f.lineTo(198 + i * 7, WY + 56);
      f.stroke();
    }
    f.beginPath();
    f.moveTo(190, WY + 52);
    f.lineTo(226, WY + 40);
    f.stroke();
  }
  // Volt's junction box and Moss's cracked terracotta pot
  plate(f, 282, WY - 58, 104, 50, { base: '#5a6a74', seed: 40, rust: 4 });
  stamp(f, 'J-7', 334, WY - 32, { size: 13, align: 'center', color: '#e8dcc0' });
  {
    const pot = new Path2D();
    pot.moveTo(536, WY - 6);
    pot.lineTo(548, WY - 60);
    pot.lineTo(632, WY - 60);
    pot.lineTo(644, WY - 6);
    pot.closePath();
    painted(f, pot, '#d08050', '#7a3a1e', 536, WY - 60, 644, WY);
    speckle(f, pot, 536, WY - 60, 108, 60, '#4a2010', 90, 44, 1.6, 0.3);
    f.strokeStyle = INK;
    f.lineWidth = 2.4;
    f.stroke(pot);
    const rim = new Path2D();
    rim.roundRect(530, WY - 16, 120, 12, 3);
    painted(f, rim, '#d89060', '#8a4424', 530, WY - 16, 530, WY - 4);
    f.stroke(rim);
    f.lineWidth = 1.6;
    f.beginPath();
    f.moveTo(606, WY - 60);
    f.lineTo(600, WY - 42);
    f.lineTo(610, WY - 32);
    f.lineTo(604, WY - 18);
    f.stroke();
  }
  f.fillStyle = 'rgba(0,0,0,0.32)';
  f.beginPath();
  f.ellipse(334, WY - 58, 42, 6, 0, 0, Math.PI * 2);
  f.fill();
  f.beginPath();
  f.ellipse(590, WY - 60, 46, 7, 0, 0, Math.PI * 2);
  f.fill();
  // the live cable along the wall top
  {
    const p = new Path2D();
    p.moveTo(-10, WY - 14);
    p.bezierCurveTo(140, WY - 34, 210, WY + 6, 260, WY - 16);
    cable(f, p, '#2a2a30', 3.6);
  }

  // ------ over: bramble canes arching in front of the wall and the props
  const [over, o] = layer(dpr);
  const cane = (pts: [number, number][], seed: number) => {
    const rr = rng(seed);
    o.lineCap = 'round';
    o.strokeStyle = INK;
    o.lineWidth = 5;
    o.beginPath();
    o.moveTo(pts[0][0], pts[0][1]);
    o.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    o.stroke();
    o.strokeStyle = '#6a3a8a';
    o.lineWidth = 2.6;
    o.stroke();
    for (let i = 1; i < 14; i++) {
      const t2 = i / 14;
      const u = 1 - t2;
      const x = u * u * u * pts[0][0] + 3 * u * u * t2 * pts[1][0] + 3 * u * t2 * t2 * pts[2][0] + t2 * t2 * t2 * pts[3][0];
      const y = u * u * u * pts[0][1] + 3 * u * u * t2 * pts[1][1] + 3 * u * t2 * t2 * pts[2][1] + t2 * t2 * t2 * pts[3][1];
      const a = rr() * 6.28;
      o.fillStyle = PAL.thorn;
      o.strokeStyle = INK;
      o.lineWidth = 0.8;
      o.beginPath();
      o.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2);
      o.lineTo(x + Math.cos(a + 0.4) * 8, y + Math.sin(a + 0.4) * 8);
      o.lineTo(x + Math.cos(a + 0.9) * 2, y + Math.sin(a + 0.9) * 2);
      o.fill();
      o.stroke();
      if (i % 4 === 2) {
        const lf = new Path2D();
        const la = a + 1.6;
        lf.moveTo(x, y);
        lf.quadraticCurveTo(x + Math.cos(la - 0.5) * 14, y + Math.sin(la - 0.5) * 14, x + Math.cos(la) * 20, y + Math.sin(la) * 20);
        lf.quadraticCurveTo(x + Math.cos(la + 0.5) * 14, y + Math.sin(la + 0.5) * 14, x, y);
        o.fillStyle = rr() < 0.5 ? '#4a6a3a' : '#7a5a3a';
        o.fill(lf);
        o.stroke(lf);
      }
    }
  };
  cane([[700, H + 10], [700, WY - 40], [760, WY - 90], [790, WY - 40]], 71);
  cane([[740, H + 10], [740, WY - 10], [700, WY - 60], [668, WY - 30]], 72);
  cane([[230, H + 10], [220, WY - 20], [180, WY - 56], [150, WY - 8]], 73);
  // the chains for the sign are drawn into the back layer so the sign can sway in front of them
  chain(g, 318, 34, 323, 92, 13, 1.5);
  chain(g, 642, 34, 638, 82, 13, 1.5);
  return { back, sign, signPivot, front, over };
}

/** The riveted iron frame around the playfield, with corner gussets (6 px band). */
export function buildFrame(dpr: number): HTMLCanvasElement {
  const [c, g] = layer(dpr);
  const top = HUD;
  g.lineWidth = 8;
  g.strokeStyle = '#3a4248';
  g.strokeRect(4, top + 4, W - 8, H - top - 8);
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.strokeRect(1.5, top + 1.5, W - 3, H - top - 3);
  g.lineWidth = 2;
  g.strokeStyle = INK;
  g.strokeRect(0.5, top + 0.5, W - 1, H - top - 1);
  g.strokeRect(8, top + 8, W - 16, H - top - 16);
  for (let x = 24; x < W - 20; x += 40) {
    rivet(g, x, top + 4, 1.8);
    rivet(g, x, H - 4, 1.8);
  }
  for (let y = top + 28; y < H - 20; y += 40) {
    rivet(g, 4, y, 1.8);
    rivet(g, W - 4, y, 1.8);
  }
  for (const [x, y, sx, sy] of [[0, top, 1, 1], [W, top, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
    const p = new Path2D();
    p.moveTo(x, y);
    p.lineTo(x + sx * 30, y);
    p.lineTo(x, y + sy * 30);
    p.closePath();
    painted(g, p, '#6a747c', '#3a4248', x, y, x + sx * 30, y + sy * 30);
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
    g.stroke(p);
    rivet(g, x + sx * 9, y + sy * 9, 2.4, true, 3);
  }
  return c;
}

/** The HUD's iron plate, painted once. */
export function buildHudPlate(dpr: number): HTMLCanvasElement {
  const [c, g] = layer(dpr, W, HUD);
  plate(g, 0, 0, W, HUD, { base: '#4e5860', seed: 90, screws: false, r: 0, line: 2, rust: 5 });
  for (let x = 14; x < W; x += 60) {
    rivet(g, x, 5, 1.6);
    rivet(g, x, HUD - 5, 1.6);
  }
  return c;
}

/** A dark riveted iron wall for the level select, the briefing and the finale. */
export function buildIronWall(dpr: number): HTMLCanvasElement {
  const [c, g] = layer(dpr);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c3340');
  bg.addColorStop(1, '#2a2f3a');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const r = rng(77);
  for (let y = 0; y < H; y += 77) {
    for (let x = (y / 77) % 2 ? -60 : 0; x < W; x += 120) {
      const p = new Path2D();
      p.rect(x + 1, y + 1, 118, 75);
      const base = lerpc('#33434e', '#2a3640', r());
      painted(g, p, lerpc(base, '#ffffff', 0.06), lerpc(base, '#000000', 0.3), x, y, x + 40, y + 77);
      speckle(g, p, x, y, 120, 77, '#0c1014', 60, Math.floor(r() * 1e5), 1.4, 0.3);
      g.strokeStyle = 'rgba(6,8,10,0.7)';
      g.lineWidth = 1.5;
      g.stroke(p);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(x + 2, y + 2, 116, 1);
      for (const [ox, oy] of [[6, 6], [114, 6], [6, 71], [114, 71]]) rivet(g, x + ox, y + oy, 1.6);
      if (r() < 0.3) {
        const rx = x + 10 + r() * 100;
        const rg = g.createLinearGradient(rx, y + 6, rx, y + 70);
        rg.addColorStop(0, 'rgba(138,75,42,0.45)');
        rg.addColorStop(1, 'rgba(138,75,42,0)');
        g.fillStyle = rg;
        g.fillRect(rx, y + 6, 3, 64);
      }
    }
  }
  // moss creeping in the seams at the bottom
  for (let i = 0; i < 120; i++) {
    const x = r() * W;
    const y = H - r() * r() * 160;
    g.fillStyle = rgba(r() < 0.5 ? '#3f6a2a' : '#5a8a3a', 0.6);
    g.beginPath();
    g.ellipse(x, y, 2 + r() * 4, 1.4 + r() * 2, 0, 0, Math.PI * 2);
    g.fill();
  }
  const vg = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 640);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  return c;
}
