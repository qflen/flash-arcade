import { c, white, blue, at, G, paint, path, clip } from './pen';
const letters: Record<string, [number, string]> = {
  A: [78, 'M0 100L17 0H61L78 100H49L47 81H30L27 100ZM32 60H44L38 21Z'],
  B: [75, 'M0 0H58L72 13V40L62 48L74 56V86L60 100H0ZM29 20V40H44V20ZM29 59V79H45V59Z'],
  C: [74, 'M14 0H59L73 14V39H44V24H29V76H44V60H73V86L59 100H14L0 86V14Z'],
  D: [76, 'M0 0H57L75 17V83L57 100H0ZM29 24V76H46V24Z'],
  E: [66, 'M0 0H66V23H29V39H59V60H29V77H66V100H0Z'],
  F: [66, 'M0 0H66V24H29V41H59V63H29V100H0Z'],
  G: [77, 'M14 0H62L75 14V33H46V22H29V78H47V63H38V43H75V100H54L52 92L44 100H14L0 86V14Z'],
  H: [76, 'M0 0H29V38H47V0H76V100H47V62H29V100H0Z'],
  I: [36, 'M2 0H34V100H2Z'],
  J: [69, 'M41 0H69V86L56 100H14L0 86V58H26V77H41Z'],
  K: [78, 'M0 0H29V39L48 0H78L50 48L77 100H45L29 62V100H0Z'],
  L: [62, 'M0 0H30V76H62V100H0Z'],
  M: [98, 'M0 0H35L49 43L63 0H98V100H72V44L57 92H40L25 44V100H0Z'],
  N: [79, 'M0 0H29L52 53V0H79V100H51L27 47V100H0Z'],
  O: [77, 'M15 0H61L76 15V85L61 100H15L0 85V15ZM29 24V76H47V24Z'],
  P: [74, 'M0 0H60L74 14V54L60 68H29V100H0ZM29 23V45H45V23Z'],
  Q: [80, 'M15 0H61L76 15V81L68 87L80 104H51L48 100H15L0 85V15ZM29 24V76H47V24Z'],
  R: [75, 'M0 0H60L73 13V48L60 59L75 100H45L33 64H29V100H0ZM29 22V43H45V22Z'],
  S: [74, 'M13 0H59L72 13V31H44V21H28V36L59 42L73 54V86L59 100H14L0 86V67H29V78H45V63L13 57L0 45V13Z'],
  T: [72, 'M0 0H72V25H51V100H21V25H0Z'],
  U: [76, 'M0 0H29V75H47V0H76V86L62 100H14L0 86Z'],
  V: [78, 'M0 0H29L39 70L49 0H78L59 100H19Z'],
  W: [100, 'M0 0H26L32 61L42 8H60L69 61L74 0H100L87 100H58L50 60L42 100H13Z'],
  X: [77, 'M0 0H31L39 27L48 0H77L56 49L77 100H47L38 73L29 100H0L22 49Z'],
  Y: [78, 'M0 0H30L40 34L49 0H78L54 60V100H25V60Z'],
  '!': [32, 'M0 0H32L27 68H5ZM2 76H30V100H2Z'],
  2: [74, 'M0 13L13 0H60L73 13V46L61 58L29 68V77H73V100H0V60L12 48L44 38V23H29V34H0Z'],
  1: [46, 'M0 13L20 0H46V100H16V30L0 36Z'],
  3: [74, 'M0 13L13 0H60L73 13V39L63 49L73 57V86L59 100H14L0 86V68H28V78H45V60H23V39H45V22H28V32H0Z'],
  ' ': [30, ''],
};
export function word(
  t: string,
  x: number,
  y: number,
  h: number,
  max: number,
  col = white,
  l: string | null = blue,
  b = 2,
  skew = 0.14,
  space = 8,
) {
  let p = new Path2D(),
    w = 0;
  for (let ch of t) {
    let [v, d] = letters[ch];
    p.addPath(new Path2D(d), new DOMMatrix().translate(w, 0));
    w += v + space;
  }
  w -= space;
  at(x, y, 1, () => {
    let sw = Math.min(max, (h * w) / 100) / w;
    c.transform(sw, 0, (-skew * h) / 100, h / 100, 0, 0);
    c.translate(-w / 2, -50);
    if (col === 'gold' || col === 'ice') {
      let g = col === 'gold';
      c.save();
      c.translate(0, 8);
      paint(p, '#182342', blue, 18);
      paint(p, '#182342', white, 12);
      paint(p, '#182342', blue, 8);
      c.restore();
      paint(p, null, blue, 18);
      paint(p, null, white, 12);
      paint(p, null, blue, 8);
      for (let i = 7; i >= 0; i--) {
        c.save();
        c.translate(0, i);
        paint(
          p,
          i
            ? g
              ? '#b84108'
              : '#2464ac'
            : G(
                0,
                100,
                ...((g
                  ? ['#fffadb', '#ffeb37', [0.44, '#ffcc0c'], [0.45, '#ffa40a'], '#ffe52d']
                  : ['#fff', '#fff', [0.44, '#f6ffff'], [0.45, '#8cd3ff'], '#f3ffff']) as (
                  string | [number, string]
                )[]),
              ),
          i ? blue : g ? '#743107' : '#124991',
          i ? 3 : 1.6,
        );
        c.restore();
      }
      clip(p, () => {
        paint(p, null, g ? '#fff8a4' : '#fff', 5);
        path('M-10 35L230 0H280L0 47Z M340 40L550 0H610L375 43Z', '#ffffff70');
      });
    } else {
      if (l) paint(p, null, l, (b * 100) / h);
      paint(p, col);
    }
  });
}
