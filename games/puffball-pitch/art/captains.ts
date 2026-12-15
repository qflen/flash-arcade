import { morel, sprig } from './challengers';
import { c, PI, ink, white, blue, golden, mint, red, at, oval, dot, box, path, clip, star } from './pen';

// A leaf from the bible: four veined leaves in a clump, flat greens with one
// darker vein stroke and a 2 px ink edge.
export function leaf(x: number, y: number, a: number, s: number, light = false) {
  at(
    x,
    y,
    s,
    () => {
      const D =
        'M0 2 Q-9 -12 -20 -17 Q-35 -21 -38 -40 L-29 -37 Q-44 -51 -34 -65 L-23 -59 Q-30 -79 -7 -94 Q14 -81 10 -64 L22 -72 Q30 -48 17 -41 L26 -42 Q23 -24 9 -19 Q3 -11 0 2Z';
      const p = path(D, light ? '#a8e03a' : '#79c02c', ink, 2.4);
      clip(p, () => path('M-40 -20 Q-6 -34 26 -70 L30 -58 Q0 -26 -34 -12Z', light ? '#7fbf22' : '#4e8f28'));
      path('M0 1 Q-9 -48 -6 -77', null, '#e8fb96', 2.2);
      path('M-24 -30 Q-30 -48 -20 -62 M-14 -22 Q-18 -38 -10 -50', null, '#3f7a24', 1.6);
    },
    a,
  );
}

// Clod: a purple turnip with a cream jaw, four leaves, a teal tie's loose ends
// and a chipped row of teeth.
export function clod(sad = false, won = false) {
  leaf(-26, -40, -1.22, 0.74);
  leaf(-12, -48, -0.74, 1.02, true);
  leaf(2, -48, 0.36, 0.84);
  leaf(-16, -50, -0.14, 0.94, true);
  const head = path(
    'M-60 -14 Q-66 -46 -42 -60 C-12 -76 40 -62 56 -38 Q70 -18 62 8 Q76 24 66 44 Q58 64 22 60 Q10 72 -2 70 L2 60 Q-50 64 -58 32 Q-72 12 -60 -14Z',
    '#8c3a73',
    ink,
    2.6,
  );
  clip(head, () => {
    path('M-80 20 Q-10 44 80 12 L80 90 L-80 90Z', '#6a2a58');
    path('M-46 -52 Q-6 -70 26 -60 L8 -52 Q-18 -56 -38 -46Z', '#a64f8a');
    path('M-52 40 Q-20 56 30 48 Q-4 62 -50 52Z', '#4d1f42');
  });
  path('M-52 24 Q-24 44 26 36 Q-8 52 -52 40Z', '#f0dcb4');
  // tie
  path('M-62 -6 Q-88 -18 -96 -2 Q-80 -8 -72 2Z', mint[1], ink, 2);
  path('M-58 -16 Q-70 -46 -44 -56 Q-2 -66 30 -54 L28 -42 Q-8 -52 -46 -44 Q-62 -38 -54 -18Z', '#0fbfb6', ink, 2.2);
  path('M-56 -50 Q-6 -62 30 -50 L29 -44 Q-10 -56 -55 -44Z', white);
  // brow, far eye slot
  path('M-40 -26 Q-18 -34 6 -20 L4 -12 Q-20 -24 -38 -18Z', ink);
  path('M22 -30 L52 -22 L50 -12 L20 -18Z', ink);
  oval(-6, -2, 13, 12, white, ink, 2.2);
  dot(-2, -1, 6.4, ink);
  dot(0, -3.4, 1.8, white);
  // nose and jaw
  path('M36 4 Q50 -8 58 2 Q64 14 48 18 Q36 16 34 8Z', '#f0d0a4', ink, 2.2);
  dot(44, 8, 2.2, ink);
  const teeth = path('M-22 24 Q6 28 34 20 Q46 18 50 26 L50 36 Q20 44 -6 40 Q-22 38 -22 24Z', white, ink, 2.2);
  clip(teeth, () => path('M-18 32 L2 30 L0 22 L14 20 L14 28 L30 26 L30 18 L44 20 L44 30 L52 30 L30 34 L32 42 L18 36 L18 30 L-2 34Z', ink));
  path('M-14 46 Q8 52 26 44 Q6 58 -14 46Z', '#a8455e');
  for (const [x, y] of [
    [-40, 30],
    [-30, 36],
    [-20, 44],
    [-6, 50],
    [8, 44],
    [22, 40],
  ])
    dot(x, y, 1.6, '#5d2748');
  if (sad) path('M-26 -34 L4 -26 M24 -32 L48 -24', null, ink, 2.6);
  else path('M-26 -28 Q-4 -32 8 -24 M24 -26 L48 -18', null, ink, 2.6);
  if (won) {
    const mouth = path('M-24 22 Q6 34 46 16 Q20 74 -24 22Z', ink, ink, 2.4);
    clip(mouth, () => {
      path('M-20 22 L44 16 L34 28 L18 32 L18 24 L6 26 L6 34 L-12 30Z', white);
      oval(14, 44, 18, 9, '#e94956');
    });
  }
}

// Pip: a sunflower with twelve uneven pointed petals, a crimson headband and a
// swept dark forelock.
function pip(sad: boolean, down = false) {
  for (let i = 0; i < 12; i++)
    at(-3, -3, 1, () => {
      const s = [1.15, 0.98, 1, 0.86, 0.78, 0.75, 0.69, 0.79, 0.89, 1, 1.06, 1.17][i];
      c.scale(1, s);
      const petal = path('M-18 -32 Q-38 -78 -10 -98 Q-8 -86 -2 -84 L6 -100 Q36 -90 13 -39Z', '#ff8a1f', ink, 2.2);
      clip(petal, () => {
        path('M-40 -100 L-2 -60 L10 -100Z', '#e2431f');
        path('M-30 -44 Q-38 -70 -14 -92', null, '#ffd05c', 2);
      });
    }, (i * PI) / 6 - 0.19);
  const face = path(
    'M-50 -20 Q-66 14 -46 32 Q-38 50 -6 52 Q20 62 42 46 Q58 38 58 18 Q64 -30 38 -44 Q-28 -66 -50 -20Z',
    '#ffd24d',
    ink,
    2.4,
  );
  clip(face, () => {
    path('M-70 14 Q0 44 70 10 L70 80 L-70 80Z', '#e8a624');
    path('M-50 -30 Q-6 -48 46 -34 L40 -22 Q-8 -36 -46 -18Z', '#ffe98a');
  });
  // headband
  path('M-56 -10 Q-6 -30 56 -24 L56 -12 Q16 -24 -56 4Z', '#cc2244', ink, 2.2);
  path('M-54 -22 Q-4 -40 54 -32 L54 -28 Q0 -36 -54 -18Z', '#f04a63');
  // swept forelock
  path('M-24 -36 Q-14 -6 -44 6 L-36 -10 L-56 -4 Q-48 -26 -26 -40Z', '#8a2a28', ink, 2.2);
  // eyes
  oval(-14, 4 + (down ? 1.5 : 0), 12, down ? 8 : 11, white, ink, 2.2);
  oval(34, 2 + (down ? 1.5 : 0), 10, down ? 7 : 9, white, ink, 2.2);
  dot(-10, 4, 6, ink);
  dot(37, 2, 5, ink);
  dot(-8, 1.5, 1.8, white);
  dot(39, -0.5, 1.5, white);
  path('M-28 -10 Q-8 -18 4 -8 L2 -2 Q-12 -10 -26 -4Z', ink);
  path('M26 -8 Q38 -18 48 -10 L46 -4 Q36 -8 28 -2Z', ink);
  // nose, freckles, grin
  path('M8 12 Q18 6 22 14 Q20 20 10 18Z', '#e07a2a', ink, 1.8);
  for (const [x, y] of [
    [-24, 20],
    [-14, 26],
    [-30, 30],
    [44, 16],
    [50, 24],
  ])
    dot(x, y, 1.5, '#c46a2c');
  if (sad) {
    path('M-14 38 Q8 26 30 40', null, ink, 2.4);
    oval(8, 44, 12, 4, '#c4573c');
  } else {
    const mouth = path('M-20 30 Q10 36 40 22 Q22 60 -20 30Z', ink, ink, 2.4);
    clip(mouth, () => {
      path('M-16 30 Q16 32 38 20 L30 34 Q6 42 -16 30Z', white);
      oval(14, 44, 12, 4.4, '#fa5555');
    });
  }
}

function boot(x: number, y: number, a: number, s: number, team: string[]) {
  at(
    x,
    y,
    s,
    () => {
      box(-14, -18, 26, 20, white, ink, 2.4, 4);
      box(-13, -14, 24, 5, team[1]);
      path(
        'M-15 -5 L4 -5 Q8 -12 15 -8 L26 -3 Q42 -5 42 10 Q42 16 36 16 L35 21 L28 21 L26 17 L18 17 L16 21 L10 21 L8 17 L-4 17 L-5 21 L-13 20 L-14 16 Q-25 14 -15 -5 Z',
        '#3a2f4d',
        ink,
        2.4,
      );
      path('M-17 6 Q4 12 20 7 Q34 3 40 8 L40 13 Q13 16 -17 12Z', team[1]);
      path('M-16 11 Q16 16 39 10', null, '#ffe9a8', 1.6);
    },
    a,
  );
}

export function portrait(id: number, sad = false, won = false, jump = false) {
  if (id === 0) clod(sad, won);
  else if (id === 1) pip(sad, jump);
  else if (id === 2) sprig(sad, won);
  else morel(sad, won);
}

export function captain(
  id: number,
  x: number,
  y: number,
  s: number,
  pose = 'idle',
  angle = 0,
  flip = id % 2,
  mirror = false,
) {
  at(
    x,
    y,
    flip ? -s : s,
    () => {
      let T = flip ? red : mint,
        kick = pose === 'kick',
        stride = pose === 'run',
        won = pose === 'win',
        jump = pose === 'jump' || won,
        sad = pose === 'sad';
      at(23, 62, 1, () => {
        path('M-8 -4 Q15 -1 22 15 L9 20 L-6 14Z', T[2], ink, 2.6);
        dot(21, 18, 10, id === 1 ? '#ffad22' : '#efd0a7', ink, 2.6);
      }, jump ? -1.5 : kick ? -0.68 : 0.14);
      path('M-22 67 Q-26 73 -25 88 L-5 92 L0 85 L17 92 L27 74 L17 69Z', blue, ink, 2.6);
      path('M-21 81 L-7 86 M8 85 L18 89', null, white, 2);
      boot(stride ? -26 : -19, stride ? 90 : 94, kick ? 0.88 : jump ? 1.05 : stride ? 0.88 : -0.04, 0.9, T);
      path('M-22 44 Q-34 62 -25 76 Q-1 82 23 75 L29 46Z', T[1], ink, 2.6);
      path('M-21 52 L-15 75 L-9 77 L-13 58Z M10 53 L15 63 L22 53 L20 68 L13 69Z', white);
      star(1, 68, 5, 5, 0.48, golden);
      at(-24, 57, 1, () => {
        path('M3 -6 Q-16 -6 -21 9 L-8 16 L6 9Z', T[1], ink, 2.4);
        path('M-20 10 Q-29 11 -27 22 Q-24 31 -12 26 Q-4 23 -10 15Z', id === 1 ? '#ffb91e' : '#f4ceaf', ink, 2.4);
        path('M-22 19 L-21 23 M-15 18 L-15 21', null, ink, 1.6);
      }, kick ? 0.97 : jump ? 1.8 : -0.16);
      if (kick) {
        path('M12 70 L46 60 L45 76 L17 86Z', white, ink, 2.6);
        boot(49, 65, -0.99, 1.22, T);
      } else boot(jump || stride ? 26 : 17, jump ? 85 : 95, jump || stride ? -0.36 : -0.04, 0.92, T);
      at(0, sad ? 7 : 0, 1, () => {
        portrait(id, sad, won, jump);
        if (mirror) {
          path('M-57 -23 Q-79 -40 -99 -17 L-87 -14 L-95 -4 L-53 -13Z', T[2], ink, 2.2);
          path('M-61 -4 L-65 -26 Q-16 -58 59 -38 L62 -20 Q-3 -34 -61 -4Z', T[1], ink, 2.2);
          path('M-63 -22 Q-14 -49 60 -34 L60 -29 Q-6 -45 -62 -17Z', white);
        }
      }, sad ? 0.16 : won ? -0.13 : jump ? 0.08 : kick ? 0.14 : 0);
      if (won)
        at(-47, 37, 1, () => {
          path('M18 22Q-8 28 -19 3L1 -6L28 11Z', T[1], ink, 2.6);
          path('M-23 4 Q-36 -9 -26 -18 Q-19 -24 -15 -20 Q-10 -24 -5 -18 Q5 -19 5 -11 Q5 1 -9 6Z', '#ffdbb3', ink, 2.4);
          path('M-7 -11 Q-18 -12 -15 -5 Q-9 0 -4 -6', null, ink, 1.8);
        }, 0.14);
    },
    angle,
    s,
  );
}
