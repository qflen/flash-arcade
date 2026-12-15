import { ink, white, oval, dot, path, clip } from './pen';

// Sprig: a bent leek with a swept crest, a long nose and one flat band.
export function sprig(sad = false, won = false) {
  path('M-14 6 Q-40 -30 -26 -74 Q-14 -100 6 -92 L18 -80 Q24 -100 42 -96 Q30 -72 22 -46 Q22 -14 8 4Z', '#3f9a44', ink, 2.4);
  path('M-18 -70 Q-8 -92 8 -86 Q-2 -70 -6 -46Z', '#8ed04c');
  path('M18 -92 Q34 -90 38 -74 Q22 -78 16 -60Z', '#6ec23f');
  const head = path(
    'M-52 -12 Q-58 -50 -28 -60 Q10 -70 44 -48 Q62 -30 54 -4 Q64 16 44 30 Q22 44 -12 40 Q-52 36 -52 -12Z',
    '#d9f0a8',
    ink,
    2.4,
  );
  clip(head, () => {
    path('M-70 6 Q-4 32 70 2 L70 70 L-70 70Z', '#a8cf7e');
    path('M-46 -50 Q-4 -66 30 -54 L22 -44 Q-14 -56 -44 -40Z', '#f2ffd2');
  });
  // crest
  path('M-30 -52 Q-6 -78 34 -58 Q4 -62 -26 -38Z', '#5fae3e', ink, 2);
  // band
  path('M-56 -6 Q-4 -24 56 -14 L56 -3 Q0 -14 -56 6Z', '#cc2244', ink, 2);
  // eyes
  oval(-16, -6, 9, 11, '#fff', ink, 2);
  oval(24, -8, 8, 10, '#fff', ink, 2);
  dot(-12, -5, 4.6, ink);
  dot(27, -7, 4.2, ink);
  dot(-10, -8, 1.5, white);
  // long nose
  path('M4 -4 Q30 -2 34 14 Q26 26 6 18Z', '#e9efa6', ink, 2);
  path('M-14 -20 Q-2 -28 10 -20', null, ink, 2);
  path('M22 -24 Q34 -30 44 -20', null, ink, 2);
  if (sad) path('M-6 26 Q14 16 34 26', null, ink, 2.2);
  else path('M-8 20 Q16 34 40 20 Q22 42 -8 20Z', ink, ink, 2.2);
  if (won) oval(14, 40, 4, 6, '#c4573c');
}

// Morel: a broad mushroom with a dented cap, wide grin and one lifted cheek.
export function morel(sad = false, won = false) {
  const cap = path(
    'M-64 -18 Q-70 -66 -14 -78 Q56 -90 66 -40 Q74 -18 52 -16 L-52 -16 Q-66 -16 -64 -18Z',
    '#c69a63',
    ink,
    2.4,
  );
  clip(cap, () => {
    path('M-80 -10 Q-6 -40 80 -6 L80 -100 L-80 -100Z', '#a47a48');
    for (const [x, y, r] of [
      [-40, -46, 7],
      [-16, -62, 6],
      [12, -52, 8],
      [36, -60, 5],
      [54, -30, 6],
      [-52, -26, 5],
      [26, -28, 4],
    ] as const)
      oval(x, y, r, r * 0.8, '#7d5730');
  });
  const face = path(
    'M-58 8 Q-64 -18 -30 -20 Q4 -24 44 -14 Q62 -8 58 14 Q60 40 30 46 Q-4 54 -36 44 Q-62 36 -58 8Z',
    '#f6dfae',
    ink,
    2.4,
  );
  clip(face, () => path('M-80 18 Q-4 44 80 12 L80 80 L-80 80Z', '#dcc088'));
  // brow ridge and eyes
  path('M-40 -12 Q-16 -22 6 -10 L4 -4 Q-18 -14 -38 -4Z', ink);
  path('M16 -14 L52 -8 L50 -2 L14 -6Z', ink);
  oval(-10, 6, 11, 10, white, ink, 2);
  dot(-6, 7, 5.4, ink);
  oval(36, 4, 8, 8, white, ink, 2);
  dot(38, 5, 4, ink);
  dot(-4, 3.6, 1.6, white);
  // nose and grin
  path('M8 16 Q18 12 22 20 Q18 24 8 22Z', '#d9b183', ink, 1.8);
  if (sad) {
    path('M-12 34 Q10 22 32 34', null, ink, 2.4);
    oval(44, 20, 4, 5, '#a8455e');
  } else {
    const grin = path('M-26 28 Q4 34 38 20 Q18 54 -26 28Z', ink, ink, 2.2);
    clip(grin, () => {
      path('M-22 28 Q10 30 36 18 L28 32 Q4 40 -22 28Z', white);
      oval(10, 38, 10, 4, '#e4574f');
    });
    oval(46, 24, 5, 6, '#d98b8b');
  }
  if (won) path('M-34 46 Q0 66 40 44', null, ink, 2.4);
}
