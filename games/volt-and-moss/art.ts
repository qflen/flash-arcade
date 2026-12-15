type Paint = string | CanvasGradient | null;
type Style = [fill?: Paint, stroke?: Paint, width?: number];
export function workshop(c: CanvasRenderingContext2D) {
  const C = c.canvas,
    W = 960,
    H = 616;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const ink = '#180f16',
    cream = '#fff3c5',
    steel = ['#aeae95', '#617075', '#37484c', '#1c232a'],
    brass = ['#ffe08d', '#d18939', '#854522', '#512421'],
    copper = ['#ffdc7c', '#ed8e36', '#ac4924', '#632825', '#e27939'];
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
    let q = new Path2D();
    q.ellipse(x, y, rx, ry, 0, 0, 7);
    return paint(q, ...o);
  }
  function dot(x: number, y: number, z: number, ...o: Style) {
    return E(x, y, z, z, ...o);
  }
  function B(x: number, y: number, w: number, h: number, f: Paint, l?: Paint, t?: number, u = 0) {
    let q = new Path2D();
    q.roundRect(x, y, w, h, u);
    return paint(q, f, l, t);
  }
  function stops(g: CanvasGradient, a: string[]) {
    a.forEach((k, i) => g.addColorStop(i / (a.length - 1), k));
    return g;
  }
  const V = (y: number, h: number, a: string[]) => stops(c.createLinearGradient(0, y, 0, y + h), a),
    X = (x: number, w: number, a: string[]) => stops(c.createLinearGradient(x, 0, x + w, 0), a);
  function glow(x: number, y: number, z: number, h: string, a = 1) {
    wash(a);
    dot(x, y, z, stops(c.createRadialGradient(x, y, 0, x, y, z), [h, h + '55', h + '00']));
    end();
  }
  function type(s: string, x: number, y: number, size: number, f = cream, weight = 800, font = 'Arial, sans-serif', w = 900) {
    c.font = `${weight} ${size}px ${font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = f;
    c.fillText(s, x, y, w);
  }
  function rag(x: number, y: number, w: number, h: number, n: number, a = 0.3) {
    wash(a);
    for (let i = 0; i < n; i++) {
      let u = x + r(w),
        v = y + r(h),
        d = 0.4 + r(2.2);
      poly([u, v, u + d * 1.9, v - d * 0.4, u + d, v + d], pick([ink, ink, cream]));
    }
    end();
  }
  function screw(x: number, y: number, s = 1) {
    at(x, y, s, r(4));
    dot(0, 0, 6, ink);
    dot(0, 0, 4.6, '#a59579');
    dot(0, -1, 3.7, '#706957');
    L([-4, 0, 4, 0], ink, 1.7);
    L([-3, 1.2, 3, 1.2], cream, 0.6);
    end();
  }
  function wire(d: string, z = 9, l = '#574440', h = '#d6a664') {
    L(d, ink, z + 4);
    L(d, l, z);
    at(0, -z * 0.21);
    L(d, h, z * 0.15);
    end();
  }
  function leaf(x: number, y: number, s: number, a: number, p = ['#113627', '#447539', '#bcca57'], edge: Paint = ink) {
    at(x, y, s, a);
    P('M0 0Q-20 -13 -8 -36L-7 -31Q-6 -45 7 -54Q3 -45 11 -30L7 -32C18 -14 9 -6 0 0', p[0], edge, 1.8);
    P('M0 -3Q-4 -25 5 -49Q1 -39 9 -30L5 -35Q14 -14 0 -3', p[1]);
    P('M0 -1Q-5 -26 6 -51Q-1 -26 0 -1', p[2]);
    end();
  }
  function fern(x: number, y: number, s: number, a: number, p?: string[], edge?: Paint) {
    at(x, y, s, a);
    L('M0 0Q15 -78 -29 -157', p ? p[0] : '#386238', 4);
    for (let j = 0; j < 9; j++) {
      let t = j / 10;
      for (const side of [-1, 1])
        leaf(30 * t - 59 * t * t, -155 * t, (1 - t * 0.7) * (0.8 + r(0.35)), (1.25 - t * 0.7) * side - t * 0.42, p, edge);
    }
    leaf(-24, -150, 0.5, -0.33, p, edge);
    end();
  }
  function vine(d: string, x: number, y: number, s: number, dir = 1) {
    L(d, '#10171b', 6 * s);
    L(d, '#4c6427', 2 * s);
    at(x, y, s);
    P('M0 0c4 44 37 19 23 10q-8 -3 -7 6q-4 -9 6 -9C42 15 8 54 -3 0', '#537228', ink, 1);
    for (let j = 0; j < 6; j++) leaf(j * 1.25 * dir, -j * 14, 0.45 + r(0.4), 3.3 + (j % 2 ? -1 : 1) * 1.1);
    end();
  }
  function glasshouse(play = false) {
    B(0, 0, W, H, V(0, 595, ['#091829', '#10435a', '#238183', '#94bea0', '#face83', '#544443']));
    const mx = play ? 678 : 620,
      my = play ? 186 : 247;
    for (let i = 0; i < 110; i++) dot(r(W), r(350), 0.4 + r(1), '#fff8d087');
    glow(mx, my, 188, '#b8fff4', 0.65);
    glow(mx, my, 96, '#feffb8', 0.55);
    dot(mx, my, 51, V(my - 46, 95, ['#fffed3', '#cce6b2']));
    for (let i = 0; i < 13; i++) dot(mx + r(60) - 30, my + r(70) - 35, r(7), '#8bc7a136');
    for (let i = 0; i < 32; i++) {
      const x = r(W),
        y = r(310) + 100;
      P(`M${x - 160} ${y} q95 -4 135 -10q39 -35 57 -9q36 -11 45 9l116 5Z`, V(y - 40, 42, ['#cadeac02', '#b1d8ca36']));
    }
    for (let j = 0; j < 3; j++) {
      let l = ['#427676', '#26565b', '#153641'][j];
      for (let x = -55; x < 1000; x += 35 + r(40)) {
        const y = 330 + 70 * j - r(80),
          w = 41 + r(60);
        B(x, y, w, 600, l);
        if (r() > 0.5) {
          B(x + 4, y - 12, w * 0.53, 14, l);
          B(x + 11, y - 29, 2, 22, l);
        }
        if (r() > 0.74) {
          poly([x, y, x + 7, y - 78, x + 20, y - 78, x + 24, y], l);
          B(x + 4, y - 81, 19, 6, l);
        }
        for (let i = 0; i < 4; i++)
          for (let k = 0; k < 5; k++) if (r() < 0.35) B(x + 6 + i * 8, y + 10 + k * 12, 4, 6, '#fddd8688');
      }
    }
    for (let [x, y, s] of [
      [145, 117, 1],
      [752, 214, 0.69],
      [524, 315, 0.39],
    ]) {
      at(x, y, s);
      let f = '#153440';
      for (let a of [-1, 1]) {
        L([0, 0, a * 15, 60, a * 50, 330], f, 6);
        for (let j = 0; j < 9; j++) L([a * (12 + j * 4), 45 + j * 31, -a * (16 + j * 4), 76 + j * 31], f, 3);
      }
      for (let j = 0; j < 3; j++) {
        let w = 47 + j * 9,
          h = j * 34 + 18;
        poly([-w, h, 0, h + 14, w, h, 0, h - 5], f);
        for (let a of [-1, 1]) {
          B(w * a - 2, h, 4, 22, f);
          for (let i = 0; i < 4; i++) B(w * a - 6, h + 4 + i * 4, 12, 3, f);
          L(`M${w * a} ${h + 18} q${a * 140} ${136 + j * 10} ${a * 340} -25`, f, 1.9);
        }
      }
      end();
    }
    const far = ['#173935', '#215044', '#3a6760'];
    for (let j = 0; j < 46; j++) fern(r(W), 580, 0.4 + r(1.6), r(2) - 1, far, null);
    for (let j = -4; j < 5; j++) {
      let x = j * 135 + 480;
      poly([x, 0, x + 134, 0, x + 134, 540, x, 540], pick(['#cffead0a', '#1a504624', '#a4e3cd0d']));
      if (j % 2) poly([x, 190, x + 133, 45, x + 133, 105, x, 250], '#ccffdd12');
      if (j % 3) poly([x, 235, x + 133, 90, x + 133, 100, x, 245], '#cdffff0b');
      L([x, 0, x, 540], '#18373fd9', 6);
      L([x + 3, 0, x + 3, 540], '#71948a77', 1);
    }
    for (let y of [161, 353, 514]) {
      B(0, y, W, 8, '#19373e');
      B(0, y, W, 1, '#95a497');
    }
    for (let [x, w, y] of [
      [480, 472, 6],
      [480, 403, 63],
      [480, 385, 80],
    ]) {
      for (let side of [-1, 1]) {
        at(x, 0, side, 0, 1);
        let d = `M0 ${y} Q${w} ${y + 40} ${w} 432V620`;
        L(d, '#0c212b', 15);
        L(d, '#1a393c', 9);
        L(d, '#476462', 1.5);
        end();
      }
    }
    L('M-30 100Q160 345 424 -10M705 -10Q845 284 1000 154', '#0d1c25', 6);
    for (let j = 0; j < 2; j++) {
      at(j * 960, 0, j ? -1 : 1, 0, 1);
      for (let i = 0; i < 13; i++) fern(r(118) - 20, r(694), 0.45 + r(0.77), r(3), ['#071b22', '#0d3031', '#184044'], '#0b1d24');
      end();
    }
    if (play) {
      B(0, 0, W, H, '#1021319c');
      B(0, 0, W, H, V(30, 585, ['#0a101eb5', '#1611291a', '#08111c96']));
    }
    let g = stops(c.createRadialGradient(480, 300, 160, 480, 300, 560), ['#0b202900', '#05132336', '#090c14aa']);
    B(0, 0, W, H, g);
  }
  function motes(n: number) {
    for (let i = 0; i < n; i++) {
      let x = r(960),
        y = r(600);
      glow(x, y, r(12) + 3, '#e5f85d', 0.38);
      dot(x, y, r(1.6) + 0.5, '#fffda6');
    }
  }
  function grain(z = 12) {
    const b = c.getImageData(0, 0, C.width, C.height),
      d = b.data;
    for (let i = 0; i < d.length; i += 4) {
      let n = (r() + r() - 1) * z;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    c.putImageData(b, 0, 0);
  }
  function bolt(x: number, y: number, s: number, f = cream, l: Paint = ink) {
    at(x, y, s);
    P('M-4 -15H9L1 -3H10L-10 17L-4 3H-12Z', f, l, 2);
    end();
  }
  function flash(d: string) {
    L(d, '#04b9ff69', 13);
    L(d, '#46e9ff', 6);
    L(d, '#f8ffff', 2.5);
  }
  function volt(x: number, y: number, s: number, a = 0, pose = 'idle') {
    at(x, y, s, a);
    const small = Math.abs(s) < 0.4;
    for (let side of [-1, 1]) {
      at(side * 32, 64, side, pose === 'jump' ? side * 0.75 : -0.08, 1);
      L([0, 0, 6, 39], ink, 12);
      for (let j = 0; j < 4; j++) wire(`M${j * 1.5 - 10} ${j * 8 + 7}l22 5`, 5, '#a65429', '#ffbd67');
      P('M-9 37Q-6 30 12 33L16 38Q35 35 34 53Q16 57 -11 52Z', V(32, 20, steel), ink, 5);
      L([-8, 48, 31, 50], ink, 3);
      L([14, 41, 22, 41], cream, 2);
      end();
    }
    for (let side of [-1, 1]) {
      let d = side === 1 ? 'M49 21Q101 80 115 -3' : 'M-56 10Q-120 -5 -98 48';
      wire(d, 14, '#262330', '#736761');
      at(side === 1 ? 115 : -98, side === 1 ? -5 : 49, side, side === 1 ? 0.29 : -0.3, side);
      B(-14, -3, 28, 14, V(-3, 16, copper), ink, 4, 3);
      P('M-12 -3Q-26 -23 -7 -34L-6 -19L5 -17L12 -31Q26 -15 10 -2Z', V(-33, 35, steel), ink, 4);
      L([-14, -16, -11, -26], '#fff1a8', 2);
      end();
    }
    P('M-72 -71L-46 -84L57 -81L68 -66L67 68L43 80L-52 78L-71 65Z', X(-70, 137, ['#562334', '#e97620', '#612332']), ink, 7);
    P('M-71 -69L-45 -84L55 -81L65 -68L-48 -59Z', V(-85, 26, copper), ink, 3);
    for (let side of [-1, 1]) {
      at(side * 35 + 1, -77, 1, side === 1 ? 0.29 : -0.07);
      E(0, -1, 22, 8, '#4a2125', ink, 4);
      B(-15, -23, 30, 22, X(-15, 30, ['#4b4349', '#fff6cc', '#be8555', '#684038', '#b97049']), ink, 4);
      E(0, -22, 18, 7, '#e3a55a', ink, 4);
      E(0, -23, 11, 4, '#47353a', ink, 2);
      if (side === 1) {
        glow(0, -30, 54, '#44eaff', 0.86);
        flash('M0 -23L-9 -43L5 -38L-4 -61L15 -53L11 -74');
      }
      end();
    }
    P(
      'M-50 -62L66 -68L67 68Q61 76 51 77L-45 78L-54 69Z',
      X(-49, 115, ['#c16416', '#ffb321', '#ffdd4c', '#ffbd19', '#b94f11']),
      ink,
      4,
    );
    P('M-50 -62L64 -67L35 -23L-47 -2Z', '#ffe676');
    P('M-70 -59L-48 -52L66 -57V-32L-48 -29L-70 -40Z', V(-57, 30, copper), ink, 3);
    L([-65, -58, -48, -51, 61, -56], '#ffec94', 3);
    P('M-71 -31L-51 -23L66 -28V25L-49 30L-71 19Z', '#25232a', ink, 4);
    P('M-50 -26L68 -31L73 -25L70 19L62 24L-49 27Z', V(-29, 56, ['#281c2b', '#080e1c', '#243844']), ink, 4);
    L([-45, -21, 64, -26], '#67494a', 3);
    for (let [u, v, z] of [
      [-13, 1, 27],
      [46, -6, 16],
    ]) {
      dot(u, v, z + 3, '#211b26', ink, 3);
      dot(u, v, z, V(v - z, 2 * z, steel), ink, 2);
      dot(u, v, z - 5, V(v - z, 2 * z, ['#005584', '#29f7ff', '#c4fff0']), ink, 3);
      glow(u, v, 1.7 * z, '#31ecff', 0.45);
      dot(u + z * 0.15, v, z * 0.45, '#eeffee');
      E(u - z * 0.31, v - z * 0.41, z * 0.21, z * 0.1, 'white');
    }
    P('M-73 22L-23 39L-28 44L-24 46L-31 59L-73 46Z', '#302730', ink, 2);
    L([-69, 28, -35, 39], '#746068', 2);
    bolt(9, 49, 1.1, '#533125', null);
    for (let i = 0; i < 4; i++) L([32 + i * 6, 40 - i, 32 + i * 6, 51 - i], ink, 3);
    P('M-48 67L64 59L65 68L57 77L-44 79Z', '#7b3422', ink, 3);
    L([-43, 66, 58, 60], '#ffea6d', 2.5);
    if (!small) {
      P('M67 25L54 25L39 34L51 29L56 32L60 48L67 54Z', '#64351c');
      L([67, 54, 59, 48, 55, 34, 49, 29], '#fff293', 2);
      P('M-66 22L-15 35L-21 39L-15 43L-23 45L-21 52L-28 51L-31 58L-66 48Z', '#171a21');
      L([-62, 32, -29, 41, -32, 45, -23, 47], '#4b4656', 2.5);
      P('M-52 72L-35 78L48 72L59 71L67 47L69 69L57 81L-45 82Z', ink);
      rag(-46, -54, 107, 21, 80, 0.45);
      for (let i = 0; i < 14; i++) {
        let u = r(87) - 41,
          v = r(19) + 35;
        L([u, v, u + r(8), v - 3], '#72311f', 1);
      }
      rag(-44, 33, 100, 33, 34);
      L([-61, -50, -55, -46], '#ffd85a', 3);
      P('M-33 -48L-6 -48L-38 -42L-21 -46Z', '#ffe69c');
      L([-63, 7, -57, 12, -59, 18], '#d88c52', 3);
      screw(-36, 3, 0.66);
      screw(-56, 57, 0.58);
      L([-39, 60, -20, 55], '#ffebaa', 2);
    }
    end();
  }
  function fungus(x: number, y: number, s: number, a: number) {
    at(x, y, s, a);
    P('M-13 3Q-1 -23 -8 -46L6 -47Q19 -29 10 5Z', X(-10, 22, ['#b67443', '#fff3b0', '#dd9e5d']), ink, 4);
    E(0, -44, 35, 10, '#ffcf74', ink, 4);
    for (let j = -3; j <= 3; j++) L([j * 4, -48, j * 9, -39 - Math.abs(j)], '#773939', 2);
    P('M-36 -43Q-33 -77 3 -79Q31 -78 38 -42Q3 -52 -36 -43Z', V(-80, 39, ['#ffbd50', '#ff552b', '#a32623', '#5a1a2d']), ink, 4);
    E(-10, -65, 8, 6, cream);
    E(15, -57, 6, 4, cream);
    dot(-25, -54, 3, cream);
    P('M-26 -63Q-16 -79 9 -75Q-10 -73 -26 -63', '#ffed94');
    end();
  }
  function moss(x: number, y: number, s: number, a = 0, pose = 'idle') {
    at(x, y, s, a, Math.abs(s));
    for (let side of [-1, 1]) {
      at(side * 26, 62, side, pose === 'jump' ? -side * 0.8 : 0, 1);
      P(
        'M-12 0Q-2 26 -17 47Q-5 45 -4 42L-7 54Q9 53 17 47Q38 52 41 45Q6 41 12 0Z',
        X(-12, 30, ['#4b2330', '#973f1d', '#e59832', '#733628']),
        ink,
        5,
      );
      L([9, 29, 11, 43, 23, 46], '#ffc362', 2);
      end();
    }
    if (pose !== 'portrait') {
      P('M-48 16Q-99 37 -115 -5L-117 -30L-123 -12L-139 -22L-127 -3L-138 2L-119 5Q-99 45 -48 35Z', '#b3612d', ink, 4);
      leaf(-124, -12, 0.56, -0.27, ['#2e792c', '#b3da36', '#ffff73']);
    }
    P('M56 19Q99 36 100 53L110 66L99 62L93 72L91 58L80 59L89 49L53 36Z', '#955126', ink, 4);
    leaf(47, -37, 1.45, 1.05);
    leaf(-20, -49, 1.4, -0.9);
    fungus(23, -62, 1, 0.34);
    P(
      'M-75 -19Q-68 -59 -36 -62L-50 -79Q-29 -81 -14 -71L-20 -92Q3 -85 9 -68Q25 -79 46 -69L36 -62Q75 -66 82 -30L71 -35Q94 -22 89 12L79 8Q91 24 82 48L75 36Q77 62 51 72L55 60Q43 84 21 80L22 70Q4 92 -13 81L-10 72Q-28 85 -51 71L-46 66Q-75 60 -78 39L-67 42Q-89 29 -78 0L-90 5Q-92 -13 -75 -19Z',
      V(-79, 164, ['#eeff64', '#99d231', '#4ca72d', '#1d6c34', '#11322b']),
      ink,
      6,
    );
    P(
      'M-75 8Q-88 -26 -44 -37Q-19 -48 20 -27Q57 -10 44 19Q33 52 -9 54Q-61 49 -75 8',
      V(-29, 83, ['#302036', '#171725', '#312030', '#654224']),
      ink,
      4,
    );
    for (let u of [-51, 4]) {
      E(u, 3, (u === 4 ? 10 : 8) + (Math.abs(s) < 0.3 ? 4 : 0), u === 4 ? 18 : 15, '#ffbe31', ink, 3);
      E(u - 2, 0, 6, 12, '#fffbb3');
      dot(u - 3, -6, 4, '#fff');
    }
    P('M-38 26Q-27 33 -18 26Q-28 40 -38 26', ink);
    P(
      'M-86 -20Q-73 -48 -47 -51L-58 -60Q-30 -68 -14 -43Q-11 -62 16 -59L12 -51Q45 -60 64 -21L44 -26Q59 -13 43 -1L28 -17L29 -8Q1 -23 -18 -31Q-45 -20 -67 -14L-63 -23Z',
      V(-60, 56, ['#eaf94e', '#7dc134', '#305f2e']),
      ink,
      3.7,
    );
    P('M-71 -34Q-57 -55 -32 -49L-42 -44L-29 -43Q-52 -44 -71 -34M-4 -39Q22 -57 47 -30Q20 -45 -4 -39', '#eafe62');
    P(
      'M-72 31L-59 42L-63 30Q-43 49 -13 44L-17 38Q8 46 29 28L22 42Q45 37 56 15Q55 56 30 59L34 50Q22 72 -2 69L4 60Q-16 74 -41 56L-30 56Q-57 60 -72 31',
      V(30, 42, ['#aae23a', '#338b2f', '#1a5236']),
      '#203321',
      2.5,
    );
    for (let [u, v, a] of [
      [55, 6, 1.6],
      [54, 20, 2.3],
      [49, -38, 0.8],
      [-60, -41, -1.15],
      [37, 45, 2.4],
      [-22, 52, 2.9],
      [68, -14, 1.8],
      [1, -55, -0.4],
    ]) {
      leaf(u, v, 0.45 + r(0.25), a, ['#287732', '#83be2b', '#d9fa55'], '#214025');
    }
    for (let i = 0; i < 27; i++) dot(42 + r(27), -33 + r(67), r(2.5), '#c3de4388');
    P('M-35 -65Q-52 -94 -23 -103L-26 -86Q-9 -90 1 -71L-15 -78L-13 -66Q-29 -80 -35 -65Z', '#95c539', ink, 3);
    P('M-30 -79Q-34 -98 -25 -99L-27 -82L-16 -84Z', '#f8ed77');
    P('M80 22L78 57L72 47Q57 77 22 80L19 70Q6 93 -21 82Q3 78 22 58L25 70Q60 63 80 22Z', '#10231d');
    if (Math.abs(s) > 0.5) {
      for (let i = 0; i < 12; i++) {
        at(65 + r(16), -35 + r(78), 0.55, r(1.7));
        P('M0 2Q11 -3 21 -16Q16 -2 2 9Z', '#5c9a34', ink, 2);
        end();
      }
      rag(-34, -59, 80, 31, 58, 0.37);
    }
    for (let [u, v, z] of [
      [54, 22, 1],
      [63, 11, 0.56],
      [-68, -38, 0.57],
    ]) {
      at(u, v, z);
      for (let j = 0; j < 5; j++) {
        c.rotate(1.257);
        E(0, -6, 3.5, 5, '#fff9c0', '#614022', 1);
      }
      dot(0, 0, 4, '#ffa21f', ink, 1);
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
    '4': 'M2.4 0H4.5V4.7H5.2V6.3H4.5V8H2.7V6.3H0V4.7ZM1.6 4.7H2.7V2.4Z',
    '?': 'M1 0H4L5 1V4L3.4 5V5.8H1.6V4L3 3.2V1.6H2V2.9H0V1ZM1.5 6.3H3.5V8H1.5Z',
  };
  function stamp(s: string, x: number, y: number, h: number, f: Paint = cream, w = 0, outline = 0) {
    const dx = (k: string) => (k === ' ' ? 3.55 : k === 'I' ? 3.2 : k === 'M' || k === 'W' ? 7.2 : 6);
    const width = [...s].reduce((a, k) => a + dx(k), -1);
    at(x, y, (w || (width * h) / 8.8) / width, 0, h / 8);
    c.translate(-width / 2, -4);
    for (let k of s) {
      let d = dx(k);
      at((d - 6) / 2, 0, d > 6 ? 1.22 : 1, 0, 1);
      if (face[k]) {
        if (outline) {
          at(0, 0.45);
          P(face[k], ink, ink, outline);
          end();
          P(face[k], null, ink, outline);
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
    for (let j = 0; j < 8; j++) {
      E(0, 39 + j * 18, 127, 18, X(-115, 235, ['#54202a', '#b8532a', '#fea545', '#933923', '#451a26']), ink, 3);
      E(0, 35 + j * 18, 122, 15, '#441e22', '#ffb86477', 1);
    }
    B(-135, 0, 270, 28, X(-135, 270, steel), ink, 4, 4);
    E(0, 0, 135, 18, V(-12, 30, steel), ink, 4);
    E(0, 0, 112, 12, '#25242a', '#979370', 2);
    for (let u of [-112, 112]) screw(u, 16);
    P('M-39 131L0 64L39 131Z', '#ffc42a', ink, 6);
    bolt(0, 106, 1.16, ink);
    end();
  }
  function pot(x: number, y: number, s: number) {
    at(x, y, s);
    P('M-114 0L-85 164L90 164L122 0Z', X(-105, 221, ['#601e24', '#a2442d', '#e67c3c', '#a44528', '#471d23']), ink, 6);
    P('M-113 35L-104 58L112 47L119 24Z', '#401623aa');
    B(-134, -1, 268, 40, X(-134, 268, ['#571b29', '#c4532a', '#ff9f55', '#b94c2e', '#591d21']), ink, 5, 6);
    E(0, -1, 133, 17, '#803723', ink, 4);
    E(0, -1, 121, 11, '#352123', '#ffa658', 2);
    P('M-52 -3L-65 21L-50 35L-56 54L-32 70L-44 88L-26 144L-51 86L-42 71L-69 57L-62 38L-74 20L-64 -4Z', '#351b29');
    rag(-86, 45, 178, 98, 124);
    for (let i = 0; i < 7; i++) leaf(74 + r(40), 0, 0.7 + r(0.6), 1.4 + r(2));
    end();
  }
  function key(x: number, y: number, w: number, h: number, s: string, red = true, z = 0) {
    at(x, y);
    const d = [
      -w / 2 + 7,
      -h / 2,
      w / 2 - 8,
      -h / 2,
      w / 2,
      -h / 2 + 8,
      w / 2,
      h / 2 - 7,
      w / 2 - 8,
      h / 2,
      -w / 2 + 8,
      h / 2,
      -w / 2,
      h / 2 - 8,
      -w / 2,
      -h / 2 + 7,
    ];
    at(0, 6);
    poly(d, ink, ink, 8);
    end();
    poly(d, V(-h / 2, h, red ? ['#ffda73', '#ff8c30', '#be371e', '#791821', '#e14518'] : steel), ink, 5);
    at(0, -3, 0.95, 0, 0.76);
    poly(d, V(-h / 2, h, red ? ['#ff8336', '#e5441d', '#b32c16', '#7e1820'] : ['#647677', '#39474a', '#272e32']), '#281724', 2);
    L(d.slice(0, 6), red ? '#ffca63' : '#94a494', 2);
    rag(-w * 0.47, -h * 0.46, w * 0.94, h * 0.92, w * 0.33, 0.24);
    end();
    stamp(s, 0, -3, z || h * 0.46, cream, Math.min(w - 55, s.length * h * 0.35), 0.55);
    for (let i of [-1, 1]) screw((w * 0.5 - 12) * i, -1, 0.76);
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
        E(x, j, z, 14, null, '#857c65', 2);
      }
    }
    at(480, 126, 1, -0.059);
    const plate = 'M-397 -75H395L414 -56V53L391 75H-391L-414 56V-56Z';
    at(1, 7);
    P(plate, ink, ink, 6);
    end();
    P(plate, V(-75, 150, ['#344b4b', '#233334', '#1c2d32']), ink, 5);
    at(0, 0, 0.986, 0, 0.923);
    P(plate, null, '#e1ca92', 3.5);
    end();
    at(0, 0);
    c.clip(new Path2D(plate));
    for (const side of [-1, 1]) {
      at(380 * side, 0);
      for (let j = -85; j < 100; j += 31) poly([-19, j, 20, j - 25, 20, j - 8, -19, j + 17], '#d9a941');
      end();
      for (let i = 0; i < 22; i++) {
        const u = r(762) - 381,
          v = (76 - r(5)) * side;
        poly(
          [u, v, u + 6, v - 10 * side, u + 14, v - 2 * side, u + 36, v - 5 * side, u + 42, v + 4 * side, u - 4, v + 7 * side],
          pick(['#964525', '#78412b', '#422725']),
        );
        rag(u, v - 6, 36, 14, 43, 0.45);
      }
    }
    end();
    for (let u of [-341, 341]) {
      dot(u, -64, 10, ink);
      E(u, -71, 5, 11, null, '#76674f', 5);
    }
    for (let u of [-384, 384]) for (let v of [-44, 44]) screw(u, v, 1.6);
    const forms: Record<string, string> = {
      V: 'M0 0H23L35 70L48 0H71L49 100H20Z',
      O: 'M31 0V21H24V79H31V100H13L1 88V12L13 0ZM39 0H58L70 12V88L58 100H39V79H47V21H39Z',
      L: 'M1 0H26V78H64V100H1Z',
      T: 'M0 0H72V21H0ZM24 27H48V100H24Z',
      M: 'M0 100V0H20L35 47L50 0H70V100H50V52L39 83H31L20 52V100Z',
      S: 'M69 13V30H46V21H35V0H56ZM27 0V21H23V36L57 43L69 55V87L56 100H43V79H47V62L12 55L1 44V13L14 0ZM1 69H23V79H35V100H14L1 87Z',
    };
    for (let j = 0; j < 8; j++) {
      at((j < 4 ? -347 : 47) + (j % 4) * 76, -50);
      const d = forms['VOLTMOSS'[j]],
        color = j < 4 ? '#ffd363' : '#c4de71';
      wash(0.075);
      for (let k = 0; k < 6; k++) {
        at(r(7) - 3, r(6) - 3);
        P(d, color);
        end();
      }
      end();
      P(d, color);
      for (let k = 0; k < 230; k++) {
        const x = r(85) - 7,
          y = r(115) - 7;
        dot(x, y, r(0.92), k % 2 ? '#12211fa6' : color + '6a');
      }
      for (let k = 0; k < 6; k++) {
        const u = r(65),
          v = r(95);
        poly([u, v, u + 3, v - 2, u + 5, v, u - 4, v + 5], '#1f3232');
      }
      end();
    }
    wire('M35 36Q-30 -7 -21 -35C-13 -57 21 -47 12 -26C6 -9 -40 -9 -34 24C-27 57 24 47 31 -4', 12, '#be4923', '#f8964b');
    at(31, -5, 1, 0.21);
    B(-10, -12, 20, 18, '#30272b', ink, 2, 2);
    for (let j of [-5, 5]) B(j - 2, -22, 4, 12, '#e6c487', ink, 1);
    end();
    rag(-385, -69, 770, 138, 1068, 0.23);
    end();
  }
  function title() {
    glasshouse();
    wire('M-40 44 Q261 479 1040 12', 9, '#272031', '#705048');
    wire('M-40 -10Q172 370 541 -32', 6);
    glow(328, 326, 250, '#ffbc5a', 0.44);
    for (let i = 0; i < 11; i++) fern(754 + r(228), 598, 1.3 + r(1.3), r(1.5) - 0.6);
    for (let i = 0; i < 8; i++) fern(r(170), 529, 1 + r(0.7), r(1.9) - 1.4);
    B(0, 523, 960, 150, V(523, 104, ['#15282b', '#10131b']));
    wire('M-16 382Q77 618 413 579T997 558', 24, '#311f2c', '#884739');
    wire('M-16 500Q495 730 1010 464', 12, '#7f2d1c', '#ed8b31');
    coil(206, 495, 1.16);
    pot(755, 501, 1.13);
    for (let [x, y] of [
      [-20, 587],
      [100, 628],
      [895, 622],
      [948, 638],
    ])
      for (let j = 0; j < 8; j++) leaf(x, y, 1 + r(1.7), r(3.6) - 1.8);
    motes(86);
    sign();
    glow(211, 385, 200, '#ffbf30', 0.28);
    glow(765, 361, 198, '#deff51', 0.26);
    at(293, 204);
    dot(0, 0, 11, ink);
    dot(0, 0, 7, '#80ffff');
    glow(0, 0, 25, '#44eaff', 0.8);
    end();
    volt(204, 362, 1.15, 0.105);
    moss(764, 379, 1.09, -0.07);
  }
  function icon(z: number) {
    at(0, 0);
    c.scale(z / 256, z / 256);
    B(0, 0, 256, 256, V(0, 256, ['#124664', '#54dcd4', '#ffdd73']));
    glow(136, 125, 190, '#fffcaf');
    volt(66, 132, 0.97, -0.23);
    moss(195, 178, 1.02, 0.16, 'portrait');
    end();
  }
  function segment(s: string, x: number, y: number, h = 24, f = '#ffc85a') {
    const w = h / 2;
    at(x - ((s.length * 1.34 - 0.96) * w) / 2, y - h / 2, w / 10);
    for (let k of s) {
      if (k === ':') {
        for (let y of [6, 14]) B(0, y, 2.5, 2.5, f);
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
        poly([0.4, 0, 1.65, -1.1, 8.35, -1.1, 9.6, 0, 8.35, 1.1, 1.65, 1.1], a.includes(id) ? f : '#53372a77');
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
      ? ['#faffff', '#8cffff', '#13d5ff', '#2476d1', '#252585']
      : ['#ffffd1', '#d2fc49', '#7ddb1a', '#319913', '#22502a'];
    if (lit) glow(0, 0, 25, a[2], 0.39);
    if (isV) {
      poly([-4, -13, 10, -13, 5, -1, 10, -1, -6, 14, -3, 4, -11, 4], a[3], ink, 3);
      poly([-4, -13, 10, -13, 2, -8, -10, 4], a[1]);
      poly([2, -8, 10, -13, 4, -2, -1, 0], a[2]);
      poly([-10, 4, 2, -8, -1, 0, 9, 0, -4, 4], a[0]);
      poly([-4, 4, 9, 0, -6, 13], a[2]);
      poly([-4, 4, 2, 3, -6, 13], a[1]);
    } else {
      P('M-7 11L-11 3L-9 -6L8 -15L11 1L6 9Z', a[3], ink, 3);
      poly([-7, 10, -10, 3, -8, -6, 8, -14], a[1]);
      poly([-7, 10, 7, -14, 5, 8], a[2]);
      poly([-7, 10, -6, -3, 7, -14], a[3]);
      poly([-10, 3, -8, -6, 8, -14, -6, -3], a[0]);
    }

    end();
  }
  function iron(x: number, y: number, w: number, h: number) {
    B(x, y, w, h, V(y, h, ['#97a596', '#455252', '#29373d', '#0f1823']), ink, 2);
    B(x, y + 1, w, 1, '#cbb78a');
    for (let u = x + 7; u < x + w - 4; u += 36) screw(u, y + h / 2, 0.52);
    rag(x + 1, y, w - 2, h, Math.floor(w / 6));
  }
  function brick(x: number, y: number, w: number, h: number) {
    B(x, y, w, h, '#21181e', ink, 2);
    at(x, y);
    c.clip(new Path2D(`M0 0H${w}V${h}H0Z`));
    for (let j = 0; j < h; j += 16) {
      let i = -r(36);
      while (i < w) {
        const a = 29 + r(25),
          b = r(2),
          sh = pick(['#935943', '#945e4e', '#7f4840', '#744341', '#975640', '#976648']);
        poly(
          [
            i + 2,
            j + 1,
            i + a - 3,
            j + 1,
            i + a - 1,
            j + 3,
            i + a - 1,
            j + 13 - b,
            i + a - 3,
            j + 15,
            i + 2,
            j + 15,
            i + 1,
            j + 12,
            i + 1,
            j + 3,
          ],
          V(j, 16, [sh, '#633b35', '#3b2830']),
        );
        L([i + 2, j + 3, i + 4, j + 1, i + a - 4, j + 1], '#f4b36a70', 1);
        rag(i + 4, j + 2, a - 6, 12, 10, 0.19);
        if (r() < 0.25) L([i + 10, j + 1, i + 17, j + 7, i + 15, j + 9, i + 17, j + 15], '#2c1825', 1.1);
        i += a;
      }
    }
    B(0, 0, w, h, V(0, h, ['#33191f00', '#0b132559', '#070d1a8a']));
    end();
  }
  function frill(x: number, y: number, s = 1) {
    at(x, y, s);
    for (let i = 0; i < 11; i++) leaf(r(26) - 13, 3, 0.08 + r(0.21), r(3) - 1.5, ['#274c28', '#67832f', '#c0b657'], '#1c211f');
    end();
  }
  function catwalk(x: number, y: number, w: number, active: boolean) {
    at(x, y);
    if (active) {
      B(0, 0, w, 16, V(0, 16, ['#fff2b6', '#ffcb55', '#976223']), ink, 2);
      for (let u = 8; u < w - 18; u += 20) poly([u, 2, u + 9, 2, u + 20, 15, u + 11, 15], '#302835');
      L([5, 1, w - 5, 1], cream, 2);
      L([2, 16, w - 2, 16], ink, 3);
    } else {
      for (let u = 16; u < w - 8; u += 10) dot(u, 1, 1.7, '#d4a35699');
    }
    for (const u of [6, w - 6]) {
      B(u - 6, 0, 12, 19, V(0, 19, steel), ink, 2, 2);
      lampEye(u, 8, active ? 3 : 0, 0.43);
    }
    end();
  }
  function spring(x: number, y: number, active: boolean) {
    at(x, y);
    if (active) glow(0, -12, 53, '#e2f448', 0.53);
    B(-35, 0, 70, 15, V(0, 15, copper), ink, 2.5, 3);
    for (const side of [-1, 1]) {
      at(0, 0, side, 0, 1);
      leaf(4, 2, 0.63, active ? 1.23 : 1.6, active ? ['#3c782e', '#9dcd29', '#eeff9c'] : ['#304524','#586134','#906b42']);
      leaf(19, 2, 0.43, 1.99);
      screw(29, 8, 0.67);
      end();
    }
    E(0, -1, active ? 24 : 13, active ? 7 : 5, active ? '#eaca2f' : '#63532b', ink, 2);
    if (active) {
      for (let j = 0; j < 2; j++) {
        at(0, -12 - j * 10);
        poly([-11, 2, 0, -7, 11, 2, 11, 7, 0, -1, -11, 7], j ? '#fff4ad' : '#e3ef55', ink, 1.5);
        end();
      }
    }
    lampEye(0, 8, active ? 1 : 0, 0.55);
    end();
  }
  function bridge(x: number, y: number, w: number, h = 31, kind = 'brick') {
    at(x, y);
    B(-1, 0, w + 2, h + 3, '#050b13b0', ink, 2);
    if (kind === 'brick') brick(0, 6, w, h - 6);
    else {
      B(0, 4, w, h - 4, V(0, h, ['#332631', '#18202a']));
      for (let u = 0; u + 32 <= w; u += 32)
        for (let d of [0, 1]) L([u, 6 + d * (h - 10), u + 32, h - 4 - d * (h - 10)], '#715344', 4);
      iron(0, h - 6, w, 7);
    }
    let a = 0;
    while (a < w) {
      let b = w - a > 65 ? 34 + r(21) : w - a;
      poly(
        [a, 0, a + b, 0, a + b, 9, a + b - 5, 12, a + 2, 11, a, 8],
        V(0, 13, ['#fff5a2', '#c89658', '#936042', '#59322e']),
        ink,
        1.8,
      );
      L([a + 2, 1, a + b - 2, 1], '#ffe4a2', 1.7);
      rag(a, 2, b, 7, 11, 0.31);
      a += b;
    }
    for (let u of [7, w - 7]) {
      B(u - 6, 1, 12, Math.min(h, 27), V(0, 27, steel), ink, 1.4, 2);
      screw(u, 8, 0.67);
      screw(u, 21, 0.52);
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
    for (let u of [x - 42, x + 42]) {
      for (let j = 65; j < y; j += 8) (E(u, j, 3, 5, null, '#090e18', 3), E(u, j, 2, 4, null, '#88755d', 1));
      dot(u, 63, 14, '#744228', ink, 3);
      dot(u, 63, 9, '#383342', '#bd8038', 2);
      screw(u, 63);
    }
    iron(x - 57, 43, 114, 11);
    at(x, y);
    for (let u of [-41, 41]) {
      B(u - 4, -12, 8, 14, '#e09627', ink, 2);
      screw(u, -12, 0.96);
    }
    const mask = B(-59, 0, 118, 21, V(0, 21, ['#ffd947', '#c78c23', '#7d461f']), ink, 3, 3);
    at(0, 0);
    c.clip(mask);
    for (let j = -74; j < 67; j += 20) poly([j, 1, j + 10, 1, j + 26, 21, j + 16, 21], '#151723');
    end();
    L([-55, 1, 55, 1], cream, 2);
    B(-22, -2, 44, 25, V(-2, 25, steel), ink, 2, 3);
    for (let i of [-9, 9]) L([i - 6, 14, i, 6, i + 6, 14], '#fff063', 3);
    for (let u of [-51, 51]) screw(u, 11, 0.69);
    end();
  }
  function knife(x: number, y: number, on = false) {
    at(x, y, on ? -1 : 1, 0, 1);
    B(-24, -10, 48, 10, V(-10, 10, brass), ink, 2, 2);
    wire('M-1 -10L18 -39', 6);
    at(18, -39, 1, 0.52);
    B(-8, -13, 16, 20, V(-13, 20, ['#ff9769', '#e43417', '#82211c']), ink, 3, 5);
    L([-4, -8, -4, -2], cream, 2);
    end();
    dot(0, -10, 10, '#5b413a', ink, 2);
    screw(0, -10, 0.9);
    end();
  }
  function plate(x: number, y: number, lit = true) {
    at(x, y);
    B(-33, -7, 66, 7, V(-7, 7, brass), ink, 2, 1);
    B(-28, lit ? -10 : -15, 56, lit ? 5 : 10, '#ffc34d', ink, 2);
    B(-18, -4, 36, 12, '#2c2021', ink, 2, 2);
    B(-13, 0, 26, 4, lit ? '#ffee4f' : '#893d23');
    if (lit) glow(0, 1, 20, '#ffe624', 0.55);
    end();
  }
  function trench(x: number, y: number, w: number, v: boolean) {
    at(x, y);
    B(0, 0, w, 23, V(0, 24, v ? ['#caffff', '#00d4ff', '#035bbc', '#15306a'] : ['#8c3d91', '#3b2145', '#200f2e']), ink, 3);
    if (v) {
      for (let u = 0; u < w; u += 32) {
        glow(u, 0, 43, '#10e5ff', 0.58);
        E(u + 7, 6 + r(11), 3 + r(8), 1, '#98ffff');
      }
      let a = [0, 0];
      for (let i = 9; i < w; i += 8) a.push(i, r(14) - 10);
      a.push(w, 0);
      L(a, '#20faff', 5);
      L(a, '#e5ffff', 2);
      for (let u of [25, w - 38]) {
        L([u, -4, u - 7, -15, u + 4, -13, u, -26], '#8bffff', 2);
      }
    } else {
      for (let j = 0; j < 2; j++)
        for (let u = 5; u < w - 20; u += 24) {
          const d = `M${u} 11q10 -${26 + r(18)} 28 0`;
          L(d, '#180e1a', 9);
          L(d, j ? '#bc44bc' : '#732584', 5);
          for (let k = 0; k < 2; k++) {
            const a = u + 3 + k * 13,
              h = 9 + r(13);
            poly([a - 4, 2, a + 1 + r(7), -h, a + 6, 1], V(-h, h, ['#fff8e9', '#ed94ff', '#a324c1']), ink, 1.4);
          }
        }
    }
    for (let u of [1, w - 1]) B(u - 5, -3, 10, 24, V(0, 20, steel), ink, 2);
    end();
  }
  function door(x: number, y: number, v: boolean) {
    at(x, y);
    const col = v ? '#62ffff' : '#e2fa59';
    glow(0, -43, 72, col, 0.28);
    if (v) {
      B(-38, -83, 76, 83, X(-38, 76, steel), ink, 3, 4);
      B(-31, -74, 62, 73, V(-74, 73, ['#30424b', '#101925']), ink, 3);
      for (let u of [-25, 25]) {
        for (let j = 0; j < 7; j++) B(u - 4, -48 + j * 5, 8, 4, V(-48 + j * 5, 4, copper), ink, 1);
        B(u - 2, -62, 4, 13, col, ink, 1);
      }
      B(-16, -61, 32, 49, '#092630', '#3fd6ed', 1.2, 2);
      bolt(0, -38, 0.83, col);
      for (let i of [-29, 29]) screw(i, -78, 0.65);
      iron(-38, -7, 76, 7);
    } else {
      let d = 'M-33 0V-46C-33 -87 33 -94 33 -46V0Z';
      P(d, '#393426', ink, 13);
      P(d, null, '#996840', 8);
      for (let i = -2; i <= 2; i++) L([i * 10, -66 + Math.abs(i) * 5, i * 10, -1], '#694734', 7);
      P('M-22 -4V-49C-22 -81 22 -78 22 -49V-4Z', '#213025', '#adc939', 1.4);
      brassleaf(0, -37, 0.89, col);
      for (let j = 0; j < 16; j++) {
        let a = (j * Math.PI) / 15;
        leaf(34 * Math.cos(a), -43 - 35 * Math.sin(a), 0.27 + r(0.18), 1.4 - a + r(1));
      }
      for (let u of [-32, 32]) for (let i = 0; i < 4; i++) leaf(u, -48 + i * 10, 0.31, 2.5 + r(1.6));
      B(-34, -6, 68, 6, '#b6763d', ink, 2);
    }
    glow(0, -35, 28, col, 0.3);
    end();
  }
  function lamp(x: number, y: number, s: number) {
    at(x, y, s);
    L([0, -100, 0, -7], ink, 4);
    poly([-18, 0, -102, 167, 100, 167, 18, 0], V(0, 167, ['#ffd7686e', '#ffc85800']));
    glow(0, 6, 66, '#ffbe3f', 0.55);
    E(0, 2, 13, 8, '#fff6b2');
    B(-7, -24, 14, 11, '#794331', ink, 2);
    P('M-26 0Q-18 -18 -5 -17H5Q18 -18 26 0Z', V(-18, 18, steel), ink, 2);
    L([-23, 1, 23, 1], '#ffbc52', 2);
    end();
  }
  function crate(x: number, y: number) {
    at(x, y);
    B(-22, -44, 44, 44, X(-22, 44, ['#9a5d33', '#cd8444', '#96532f']), ink, 3);
    for (let u of [-13, -4, 5, 13]) L([u, -42, u, -3], '#633022', 2);
    L([-18, -5, 18, -39], ink, 9);
    L([-18, -5, 18, -39], '#da9a58', 6);
    for (let u of [-41, -5]) {
      B(-22, u - 2, 44, 7, '#cb884c', ink, 1.7);
      for (let j of [-17, 17]) screw(j, u + 1, 0.47);
    }
    for (let i of [-1, 1]) L([i * 5, -18, i * 5, -27, i * 5 - 3, -23, i * 5, -27, i * 5 + 3, -23], cream, 2);
    end();
  }
  function lampEye(x: number, y: number, state = 1, s = 1) {
    at(x, y, s);
    dot(0, 0, 12, V(-12, 24, brass), ink, 2);
    const f = ['#5b3c33', '#e4ff39', '#ff5521', '#ffca32'][state];
    dot(0, 0, 8, V(-8, 16, [f, '#221620', f]), ink, 2);
    dot(0, 0, 6, f);
    if (state) glow(0, 0, 24, f, 0.66);
    E(-1, -3, 3, 1.75, state ? cream : '#938272');
    end();
  }
  function meter(angle: number) {
    at(480, 244);
    const d = 'M-123 54L-139 -44Q-142 -58 -128 -65Q0 -134 128 -65Q142 -58 139 -44L123 54L108 66H-108Z';
    P(d, V(-99, 160, steel), ink, 8);
    P(d, null, '#c3b486', 2);
    at(0, -2, 0.925, 0, 0.88);
    P(d, V(-96, 160, ['#754c32', '#fae9b0', '#eacf94', '#a18053']), ink, 5);
    c.clip(new Path2D(d));
    rag(-132, -93, 265, 158, 427, 0.12);
    at(0, 51);
    for (let j = 0; j < 41; j++) {
      at(0, 0, 1, (-20 + j) * 0.0415);
      let col = j < 7 ? '#ab2920' : j < 33 ? '#382724' : '#4b7225';
      L([0, -138, 0, j % 5 ? -128 : -118], col, j % 5 ? 1.8 : 4);
      if (j % 10 === 0) type(String(j * 2.5), 0, -105, 12, col);
      end();
    }
    P('M-60 0A60 60 0 0 1 60 0Z', '#90513342');
    end();
    L('M-111 -47Q-3 -127 111 -47', '#412829', 2);
    bolt(-93, 11, 1.04, '#703121', null);
    brassleaf(90, 11, 1, '#526722');
    stamp('LINK', 0, -18, 15, '#674a35', 53);
    at(0, 46, 1, angle);
    P('M-3 0L0 -132L4 0Z', '#ba231f', '#57221b', 1.1);
    end();
    dot(0, 46, 18, '#31202a', ink, 3);
    screw(0, 46, 2);
    P('M-130 15L-95 -88L-36 -92L-110 45ZM-95 51L-24 -87L-10 -87L-85 51Z', '#fff9cb33');
    end();
    end();
  }
  function porthole(x: number, id: string, left: boolean, showVolt: boolean) {
    at(x, 242);
    let on = left || id === 'rematch',
      lost = !left && id === 'partner-left';
    dot(0, 0, 92, ink, ink, 4);
    dot(0, -4, 88, V(-92, 176, brass), ink, 3);
    dot(0, -4, 82, V(-92, 176, steel), ink, 2);
    for (let j = 0; j < 8; j++) {
      at(0, -4, 1, (j * Math.PI) / 4);
      screw(0, 76, 0.86);
      end();
    }
    at(0, -4);
    c.clip(dot(0, 0, 68, '#0f1520', ink, 4));
    if (on) {
      glow(0, 0, 98, showVolt ? '#18d4ee' : '#87e845', 0.85);
      if (showVolt) volt(-4, 11, 0.74, 0.14);
      else moss(11, 21, 0.69, -0.12);
    } else {
      wash(0.19);
      moss(9, 24, 0.68, -0.12);
      end();
      if (lost) {
        L([-22, -22, 22, 22], ink, 20);
        L([22, -22, -22, 22], ink, 20);
        L([-22, -22, 22, 22], '#ff5429', 12);
        L([22, -22, -22, 22], '#ff5429', 12);
      } else stamp('?', 0, 1, 58, '#ffe394', 37, 0.66);
    }
    P('M-72 -10Q-53 -94 42 -60L-28 -11L-51 4ZM-48 20L49 -54L54 -49L-41 27Z', '#ffffe423');
    end();
    at(0, 73, 1, left ? -0.045 : 0.045);
    B(-62, -15, 124, 30, V(-15, 30, ['#485055', '#17242c', '#1d212b']), ink, 3, 4);
    L([-59, -13, 58, -13], '#9d957b', 1.5);
    stamp(
      left ? 'YOU' : lost ? 'OFFLINE' : on ? (showVolt ? 'VOLT' : 'MOSS') : 'OPEN',
      11,
      0,
      17,
      cream,
      left ? 41 : lost ? 73 : 51,
    );
    lampEye(-44, 0, lost ? 2 : on ? 1 : 0, 0.79);
    end();
    end();
  }
  function housing(id: string) {
    let after = id === 'partner-left' || id === 'rematch';
    if (!after) {
      glasshouse();
      B(0, 0, W, H, '#02132342');
    }
    for (let j = 0; j < 2; j++) {
      at(j ? 960 : 0, 0, j ? -1 : 1, 0, 1);
      if (!after) for (let i = 0; i < 7; i++) fern(r(158), 596, 1 + r(1.5), r(1.8) - 0.7);
      wire('M-68 185Q177 148 209 -40', 23, '#42343a', '#8c6151');
      if (j === 1 && id === 'partner-left') {
        wire('M108 289Q52 275 58 352', 16, '#67241b', '#eb6443');
        B(42, 346, 33, 24, V(346, 24, steel), ink, 4, 5);
        for (let u of [50, 65]) B(u - 3, 369, 7, 15, '#d49240', ink, 2);
        glow(56, 388, 48, '#29dcff', 0.48);
        flash('M49 384L35 393L47 397L28 410');
      } else wire('M-16 302Q74 359 144 285', 16, '#5d2824', '#dc6731');
      if (!after) {
        wire('M211 479Q14 626 -49 417', 24, '#24252d', '#775a47');
        if (j === 0) coil(97, 387, 0.57);
        else {
          for (let k = 0; k < 5; k++) leaf(90, 412, 1 + r(0.8), r(2) - 1);
          pot(80, 409, 0.57);
        }
      }
      at(123, 288);
      B(-35, -71, 43, 142, X(-35, 43, copper), ink, 3, 6);
      for (let i = -66; i < 67; i += 16) iron(-41, i, 52, 8);
      end();
      for (let x of [187, 227])
        for (let k = 0; k < 11; k++) {
          E(x, k * 13, k % 2 ? 3 : 8, 11, null, ink, 6);
          E(x, k * 13, k % 2 ? 3 : 8, 11, null, '#736553', 2);
        }
      if (!after) for (let i = 0; i < 9; i++) leaf(101 + r(48), 602, 1.4 + r(1.8), r(3) - 1.8);
      end();
    }
    if (!after) motes(42);
    const d = 'M110 175L147 108H290L341 83H621L673 108H813L850 175V486L808 546H556L526 566H434L404 546H152L110 486Z';
    at(0, 17);
    P(d, ink, ink, 14);
    end();
    P(d, V(83, 470, ['#ba9c67', '#573532', '#242126', '#7c4630', '#231820']), ink, 9);
    P(d, null, '#c08b55', 3);
    at(480, 318, 0.976, 0, 0.96);
    c.translate(-480, -318);
    P(d, V(100, 443, ['#879088', '#3d5256', '#354147', '#232b32', '#465051', '#232328']), ink, 5);
    c.clip(new Path2D(d));
    rag(103, 86, 753, 458, 4600, 0.19);
    for (let i = 0; i < 40; i++) {
      let x = r(765) + 100,
        y = r(444) + 90;
      L([x, y, x + 7 + r(19), y - r(9)], '#ae927c55', 1);
    }
    for (let u of [107, 800]) {
      B(u, 88, 54, 485, '#1d152241');
      L([u + 24, 96, u + 24, 528], ink, 2);
    }
    end();
    for (let side of [-1, 1]) {
      at(480, 0, side, 0, 1);
      for (let [x, y] of [
        [305, 132],
        [342, 184],
        [343, 495],
        [296, 522],
        [56, 535],
        [350, 361],
      ])
        screw(x, y, 1.37);
      for (let y of [351, 490, 502, 514])
        for (let i = 0; i < 6; i++) {
          let x = 158 + i * 23;
          L([x, y, x + 15, y], '#8b8778', 4);
          L([x, y - 2, x + 15, y - 2], ink, 5);
        }
      end();
    }
    if (id !== 'partner-left') {
      for (let j = 0; j < 7; j++) leaf(817 + r(24), 142 + r(30), 0.67 + r(0.63), r(3) + 0.1);
      vine('M830 123Q790 49 743 62T684 91', 684, 91, 0.55);
    }
    for (let j = 0; j < 4; j++) leaf(130 + r(13), 419 + r(44), 0.8 + r(0.5), r(3) - 2.5);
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
    poly,
    dot,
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
    X,
    vine,
  };
}
export type Art = ReturnType<typeof workshop>;
