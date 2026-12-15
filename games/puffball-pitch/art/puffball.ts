import { at, c, dot, G, ink, oval, path, PI, R, white } from './pen';

export function seedTuft(x: number, y: number, s: number, a: number) {
  at(
    x,
    y,
    s,
    () => {
      path('M0 10 Q4 1 0 -9', null, ink, 3);
      path('M0 10 Q4 1 0 -9', null, white, 1.6);
      oval(0, 11, 2.5, 6, '#b36828', ink, 1.4);
      path('M0 -8Q-15 -9 -15 -19Q-8 -17 -4 -15L-5 -23L1 -16L8 -24L6 -15L15 -19Q9 -9 0 -8Z', white, ink, 1.4);
      path('M-10 -16 L0 -9 L4 -17 L3 -12 L9 -15 L1 -7Z', '#b5a98d');
    },
    a,
  );
}

export function puffball(x: number, y: number, r: number, angle: number) {
  at(
    x,
    y,
    r / 50,
    () => {
      const d = new Path2D();
      for (let i = 0; i < 18; i++) {
        const a = (i * PI) / 9,
          b = a + PI / 9;
        if (!i) d.moveTo(44, 0);
        d.quadraticCurveTo(
          55 * Math.cos(a + PI / 18),
          55 * Math.sin(a + PI / 18),
          44 * Math.cos(b),
          44 * Math.sin(b),
        );
      }
      d.closePath();
      c.lineWidth = 11;
      c.strokeStyle = white;
      c.stroke(d);
      c.lineWidth = 6;
      c.strokeStyle = ink;
      c.stroke(d);
      c.fillStyle = R(-7, -12, 63, '#fff', '#fffde8', '#faf2c8', '#a89376');
      c.fill(d);
      for (let i = 0; i < 18; i++)
        at(
          0,
          0,
          1,
          () => {
            path('M0 -44 L-1 -24 L-7 -13 L2 -17 L5 -31 L-1 -28Z', '#ba8b55');
            path('M0 -43 L2 -26 L8 -37 L7 -32 L4 -24 L-1 -18Z', white);
          },
          (i * PI) / 9 + 0.17,
        );
      dot(-4, 3, 16, R(-9, -1, 19, '#ffdf68', '#c27f25', '#603721'), '#513122', 2);
      for (let i = 0; i < 15; i++)
        at(
          -4,
          3,
          i % 3 === 1 ? 0.76 : 1,
          () => {
            oval(0, -11, 2.7, 6, i % 3 === 0 ? '#ffe66d' : '#724024', ink, 1.2);
            path('M0 -14 Q3 -24 0 -33', null, '#735133', 2.8);
            path('M0 -14 Q3 -24 0 -33', null, white, 1.6);
            path(
              'M0 -27 Q-9 -28 -12 -37 L-5 -33 L-6 -43 L1 -35 L6 -44 L6 -34 L13 -39 Q12 -29 0 -27Z',
              G(-40, -26, white, '#fffef0', '#f9e4be'),
              '#ae844f',
              1.15,
            );
          },
          (i * PI * 2) / 15,
        );
      for (let i = 0; i < 3; i++)
        at(
          -4,
          3,
          1,
          () => {
            oval(0, -7, 4, 9, '#462935');
            path(
              'M0 -13 Q-5 -21 -9 -23 L-2 -22 L3 -32 L6 -21 L15 -23 Q10 -14 0 -13Z',
              white,
              '#584333',
              1.25,
            );
          },
          (i * PI * 2) / 3 + 0.42,
        );
      dot(-4, 3, 4, '#ffda2d');
    },
    angle,
  );
}
