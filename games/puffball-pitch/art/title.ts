import { at, box, G, oval, path, white, rand, blue, ink, clip, paint } from './pen';
import { captain } from './captains';
import { daisy, garden, grass } from './stadium';
import { streaks, turf, pop } from './effects';
import { word } from './lettering';
import { puffball, seedTuft } from './puffball';
function logo() {
  at(
    312,
    109,
    1,
    () => {
      for (const side of [-1, 1])
        at(
          0,
          0,
          side,
          () => {
            at(
              175,
              33,
              0.92,
              () => {
                for (let j = 0; j < 12; j++) {
                  const x = 99 + (j % 3) * 5,
                    y = j * 6 - 32;
                  path(
                    `M69 ${y} Q88 ${y - 8} ${x} ${y + 3} l-4 4 Q85 ${y + 1} 69 ${y + 5}Z`,
                    j % 2 ? '#faaf26' : white,
                    ink,
                    1.5,
                  );
                }
                box(-36, -34, 113, 72, G(-34, 38, '#3486bd', '#163879', '#0e2458'), blue, 5);
                for (let i of [16, 42, 68]) box(i, -33, 7, 69, white);
                path('M-33 -34L-59 1L-10 38L10 -34Z', '#0e1e3f', ink, 2);
              },
              0.31,
            );
          },
          0,
          1,
        );
      const scarf = path(
        'M-249 -66 Q-27 -87 250 -61 L226 23 Q179 16 155 19 L143 78 Q-10 65 -161 79 L-168 21 Q-218 19 -261 32Z',
        G(-73, 83, '#3062a1', '#173978', '#132a50', '#1f4781'),
        ink,
        5,
      );
      clip(scarf, () => {
        for (let x = -250; x < 250; x += 19) path(`M${x} -86l-27 180`, null, '#00152e46', 8);
        path('M-170 71 Q-10 57 161 70 M-170 63 Q-10 49 161 62', null, white, 3);
        paint(scarf, null, '#92cef6', 6);
      });
      word('PUFFBALL', 6, -37, 71, 522, 'gold', null, 0, 0.176, 14);
      word('PITCH', -9, 32, 54, 319, 'ice', null, 0, 0.19, 15);
    },
    -0.065,
  );
}
export function title() {
  garden(true);
  grass();
  box(0, 215, 960, 230, G(215, 448, '#f1ffca00', '#fff1b089', '#fff19536'));
  oval(150, 498, 116, 13, '#224e3886');
  oval(484, 490, 93, 10, '#224e386b');
  turf(142, 486, 1);
  turf(510, 480, 0.94, -1);
  streaks(334, 397, 0.81, 1.04);
  pop(242, 382, 0.78);
  captain(0, 138, 365, 1.16, 'kick', -0.19);
  captain(1, 480, 352, 1.09, 'jump', 0.23);
  puffball(320, 417, 70, 0.53);
  path(
    'M242 370 Q220 403 234 440 Q208 403 242 370M281 498 Q344 517 385 459 Q358 518 281 498M393 439 L399 415 Q403 429 393 439',
    white,
  );
  seedTuft(240, 309, 1.17, -0.74);
  seedTuft(369, 319, 0.77, 0.5);
  seedTuft(227, 255, 0.63, -0.91);
  logo();
  for (let i of [0, 1])
    at(
      i ? 965 : 0,
      540,
      i ? -1 : 1,
      () => {
        for (let j = 0; j < 15; j++)
          at(
            j * 11,
            4,
            0.25 + rand() * 0.8,
            () =>
              path(
                'M-28 13 Q-21 -28 -44 -45 Q-19 -44 -6 -13 Q-7 -53 14 -74 Q4 -45 7 -26 Q23 -46 37 -39 Q15 -20 14 10Z',
                G(-64, 0, '#b9ed27', '#51a61b', '#1d6d3e'),
                '#246438',
                2,
              ),
            0.25 * rand(),
          );
        daisy(34, -23, 0.72, 0.3);
        daisy(91, -3, 0.48, -0.2);
      },
      0,
      1,
    );
}
