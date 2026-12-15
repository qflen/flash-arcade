import { at, box, ink } from './pen';
import { word } from './lettering';
import { puffball, seedTuft } from './puffball';
import { captain } from './captains';

// The title card: stacked bevelled block letters over the stand, the two
// captains in their kick-off poses either side, and a wonky hand-lettered strap.
export function title() {
  at(322, 92, 1, () => {
    at(-214, 30, 0.52, () => captain(0, 0, 40, 1, 'kick', -0.1, 0), 0, 1);
    at(208, 24, 0.5, () => captain(1, 0, 40, 1, 'win', 0.09, 1), 0, 1);
    word('PUFFBALL', 0, -18, 46, 396, 'gold', null, 0, 0.17, 8);
    word('PITCH', -8, 26, 32, 208, 'ice', null, 0, 0.18, 10);
    at(170, 32, 0.44, () => puffball(0, 0, 26, 0.4));
    seedTuft(-176, -6, 0.46, -0.5);
    seedTuft(184, -32, 0.32, 0.7);
  }, -0.03);
  at(322, 140, 1, () => {
    box(-76, -9, 152, 18, '#ffce24', ink, 1.4, 2);
    box(-73, -7, 146, 6, '#fff3b0');
    word('GARDEN LEAGUE', 0, 3, 9, 136, 'ice', ink, 0.6, 0.06, 4);
  }, 0.012);
}
