import { leaf } from './captains';
import { word } from './lettering';
import { ink, white, blue, golden, at, G, R, oval, dot, box, paint, path, star, text } from './pen';
function bolt(x: number, y: number, s = 1) {
  at(
    x,
    y,
    s,
    () => {
      dot(0, 0, 6, G(-6, 6, '#fff', '#9eaabb', '#4c576c'), blue, 1.5);
      path('M-3 0H3', null, blue, 2);
    },
    0.63,
  );
}
export function lamps() {
  for (let i of [0, 1])
    at(
      i ? 960 : 0,
      0,
      i ? -1 : 1,
      () => {
        at(
          121,
          86,
          1,
          () => {
            for (let x of [-15, 15]) box(x - 3, 15, 7, 264, '#9fbbbc', '#324153', 2);
            for (let y = 14; y < 247; y += 22) path(`M-12 ${y} l24 22l-24 22`, null, '#45586d', 3.5);
            box(-58, -34, 116, 75, G(-34, 41, '#b0cadb', '#617994', '#344260'), blue, 3, 5);
            box(-54, -31, 108, 64, '#354364', blue, 2, 2);
            for (let j = -2; j <= 2; j++)
              for (let k = -1; k <= 1; k++) {
                let x = j * 21,
                  y = k * 21;
                dot(x, y, 9, G(y - 9, y + 9, '#bec8ba', '#fff3a7', '#fa9d21'), ink, 1);
                dot(x, y, 6, '#ffffe9');
              }
            dot(0, 0, 100, R(0, 0, 100, '#fffef681', '#ffffcb00'));
          },
          -0.17,
        );
      },
      0,
      1,
    );
}
export function pot(left: boolean) {
  at(
    843,
    410,
    1,
    () => {
      oval(0, 54, 83, 13, '#1d532a80');
      if (!left) {
        path('M-1 -43 Q-4 -70 17 -78 C63 -104 -2 -155 -26 -100', null, ink, 26);
        path('M-1 -43 Q-4 -70 17 -78 C63 -104 -2 -155 -26 -100', null, '#459621', 19);
        path('M-5 -44 Q-8 -72 14 -82 C52 -107 -1 -144 -28 -103', null, '#a6e023', 11);
        path('M-10 -51 Q-11 -74 17 -85 C41 -103 13 -133 -5 -123', null, '#fcff9c', 3);
        leaf(-8, -115, -0.92, 0.69, true);
        leaf(-5, -124, 0.38, 0.58);
        dot(0, -16, 13, '#81c721', ink, 3);
        dot(-3, -21, 5, '#eafa65');
      } else {
        path('M0 0 Q18 -35 -30 -56 Q-51 -65 -48 -23', null, ink, 9);
        path('M0 0 Q18 -35 -30 -56 Q-51 -65 -48 -23', null, '#83bd20', 5);
        leaf(-29, -54, 0.03, 0.43);
        leaf(-48, -38, -2.37, 0.49, true);
      }
      path(
        'M-48 3 L-38 48 Q-16 62 39 50 L48 1Z',
        G(7, 55, '#833325', '#d55726', '#f0823f', '#bc4325'),
        ink,
        4,
      );
      path('M-37 16 L-32 45 L-22 48 L-25 16Z', '#ffaf63');
      path('M-55 -8 Q-3 1 55 -8 L53 12 Q12 23 -54 11Z', G(-7, 14, '#ffb64a', '#ed7842', '#d45421'), ink, 4);
      path('M-55 -7 Q-45 -15 6 -10 Q44 -14 55 -7 Q-9 3 -55 -7Z', '#532e2f', ink, 2);
      path('M-50 -2 L-31 1 L-47 3Z M-6 4 L36 2 L8 6Z', '#ffd082');
      star(3, 35, 14, 5, 0.54, '#ffe382', '#8a3724', 1.8);
    },
    left ? 0.25 : -0.06,
  );
}
export function boardPanel(label: string) {
  for (let i of [0, 1])
    at(
      i ? 960 : 0,
      0,
      i ? -1 : 1,
      () => {
        oval(251, 481, 66, 9, '#1c53296b');
        box(239, 346, 28, 134, G(364, 484, '#8b542c', '#ba733e', '#8e4a35'), ink, 3);
        path('M243 460L241 472M249 468L247 450 M256 475L262 459', null, '#763a24', 1.7);
        bolt(253, 462);
      },
      0,
      1,
    );
  box(192, 80, 576, 367, '#15304575', null, 1, 17);
  box(187, 72, 578, 367, G(83, 429, '#325986', '#13344f', '#253760'), ink, 4, 17);
  box(187, 66, 578, 363, G(66, 429, '#e5f0ff', '#b4bccc', '#67788e', '#eff6fe', '#728a99'), blue, 3, 16);
  box(195, 74, 562, 347, G(66, 425, '#4289bc', '#143d79', '#0f295b', '#0c3870', '#1e5588'), blue, 3, 11);
  box(208, 90, 536, 317, '#17274a', '#86b7d3', 2, 4);
  box(211, 93, 530, 311, G(132, 403, '#0c1529', '#132c46', '#1d344f', '#162842'), ink, 2);
  for (let x = 214; x < 741; x += 5) for (let y = 115; y < 403; y += 5) dot(x, y, 1.04, '#020b1d77');
  for (let y of [92, 412]) for (let x of [201, 751]) bolt(x, y, 0.86);
  for (let y = 151; y < 401; y += 23)
    for (let x of [202, 750]) dot(x, y, 3.2, G(y - 3, y + 3, '#fffede', '#fff189', '#f79221'), blue, 1.2);
  for (let i of [0, 1])
    at(
      i ? 952 : 0,
      0,
      i ? -1 : 1,
      () => {
        path(
          'M146 76 L290 57 L289 126 L151 151 L172 108Z',
          G(68, 149, '#4998e2', '#0c2f5d', '#1452ac'),
          ink,
          4,
        );
        path('M168 78 L187 74 L215 135 L198 139Z M196 71 L207 69 L237 131 L226 133Z', white);
        path('M223 109 L276 143 L289 124Z', blue, ink, 2);
      },
      0,
      1,
    );
  let p = path(
    'M209 50 Q476 16 743 50 L722 131 Q476 110 230 131Z',
    G(30, 136, '#56c7fa', '#2069ba', [0.5, '#21539b'], [0.52, '#113e7c'], '#1b5995'),
    ink,
    8,
  );
  paint(p, null, white, 3);
  path('M222 55 Q476 22 730 55 L728 59 Q476 29 222 59Z', '#c6f1ff');
  for (let x of [258, 694]) {
    star(x, 88, 22, 5, 0.47, golden, blue, 3);
    star(x, 86, 17, 5, 0.47, null, '#fff48c', 1.7);
  }
  word(label, 476, 81, 42, 368, 'gold', null, 0, 0.14, 14);
}
export function split(t: string, x: number, y: number, n: boolean = false) {
  const w = n ? 59 : 49,
    h = n ? 76 : 63;
  for (let i = 0; i < t.length; i++)
    at(x + (i - (t.length - 1) / 2) * (w + 5), y, 1, () => {
      box(-w / 2, -h / 2, w, h, '#0b101c', '#677695', 2, 4);
      box(-w / 2 + 2, -h / 2 + 2, w - 4, h / 2 - 3, G(-h / 2, 0, '#3e536e', '#19243a'), ink, 1, 3);
      box(-w / 2 + 2, 1, w - 4, h / 2 - 4, G(0, h / 2, '#39435d', '#222b3d'), ink, 1, 2);
      text(t[i], 0, 0, h * 0.825, n ? '#fffad5' : '#f7fcff', w * 0.79, ink, 2, 0, 'Arial, sans-serif');
      box(-w / 2, 0, w, 1.5, '#080c1ac9');
      for (let j of [-1, 1]) box(j * (w / 2 - 2) - 2, -5, 4, 10, '#55627a', ink, 1, 1);
    });
}
