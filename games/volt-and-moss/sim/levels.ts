export type Point = [x: number, floor: number];
export type Pair<T> = [T, T];
export type Contact = [...Point, channel: number];
export type Deck = [...Point, width: number, depth?: number];
export type Hazard = [...Point, width: number, safe: 0 | 1 | -1];
export type Hoist = [...Point, top: number, channel: number];

export interface Level {
  name: string;
  hint: string;
  par: number;
  spawn: Pair<Point>;
  exits: Pair<Contact>;
  gems: Pair<Point[]>;
  decks: Deck[];
  hazards: Hazard[];
  plates: Contact[];
  switches: [...Contact, owner: 0 | 1, feed?: number][];
  lift?: Hoist;
  shuttle?: boolean;
  crate?: Point;
}

export const levels: Level[] = [
  {
    name: 'First Light',
    hint: 'Volt crosses wires. Moss crosses thorns. Stand in both doors.',
    par: 14,
    spawn: [[72, 290], [72, 548]],
    exits: [[868, 206, 2], [868, 464, 1]],
    gems: [[[336, 266], [597, 190], [761, 178]], [[336, 524], [597, 448], [761, 436]]],
    decks: [[0, 548, 960, 68], [0, 290, 710, 40], [620, 206, 340, 46], [620, 464, 340, 46],
      [28, 464, 143], [126, 378, 119]],
    hazards: [[234, 290, 209, 0], [234, 548, 209, 1]],
    plates: [[868, 206, 1], [868, 464, 2]],
    switches: [],
  },
  {
    name: 'Cross Feed',
    hint: 'Press down at your switch to power your partner’s door.',
    par: 21,
    spawn: [[60, 555], [900, 555]],
    exits: [[878, 184, 2], [82, 184, 1]],
    gems: [[[234, 531], [418, 350], [691, 245]], [[726, 531], [542, 350], [269, 245]]],
    decks: [[0, 555, 960, 61], [306, 464, 118], [536, 464, 118], [355, 371, 250, 34],
      [183, 279, 162, 35], [615, 279, 162, 35], [0, 184, 188, 46], [772, 184, 188, 46]],
    hazards: [[144, 555, 157, 0], [659, 555, 157, 1], [387, 555, 186, -1]],
    plates: [],
    switches: [[353, 464, 1, 0], [607, 464, 2, 1]],
  },
  {
    name: 'Hold Tight',
    hint: 'Volt: hold the brass plate. Moss: ride up and flip the switch.',
    par: 24,
    spawn: [[71, 550], [883, 550]],
    exits: [[92, 376, 2], [869, 180, 1]],
    gems: [[[288, 525], [408, 433], [219, 352]], [[704, 526], [555, 331], [716, 153]]],
    decks: [[0, 550, 960, 66], [0, 376, 296, 49], [332, 464, 138], [612, 180, 348, 44],
      [706, 367, 163, 27], [830, 459, 130, 46]],
    hazards: [[164, 550, 224, 0], [617, 550, 159, 1], [707, 367, 161, -1]],
    plates: [[408, 464, 1], [92, 376, 1]],
    switches: [[655, 180, 2, 1]],
    lift: [555, 522, 180, 1],
  },
  {
    name: 'Dead Lift',
    hint: 'Moss holds the lift for Volt. Flip the switch, then weigh down the other plate.',
    par: 34,
    spawn: [[445, 557], [81, 557]],
    exits: [[768, 157, 4], [857, 157, 2]],
    gems: [[[317, 532], [443, 283], [697, 129]], [[171, 391], [681, 252], [719, 525]]],
    decks: [[0, 557, 960, 59], [529, 413, 238], [861, 480, 99, 77], [0, 420, 297, 42],
      [276, 469, 114], [11, 492, 103], [607, 289, 353, 46], [0, 280, 292, 44], [789, 361, 108],
      [0, 350, 106, 28], [0, 209, 98, 71], [164, 157, 187], [520, 157, 440, 39], [871, 221, 89, 68]],
    hazards: [[224, 557, 187, 0], [629, 557, 173, 1]],
    plates: [[216, 280, 1], [593, 413, 2]],
    switches: [[640, 157, 4, 0, 1]],
    lift: [443, 463, 157, 1],
    crate: [711, 413],
  },
  {
    name: 'Ballast',
    hint: 'Park the crate on brass. Both switches must be on before you leave.',
    par: 32,
    spawn: [[65, 553], [890, 553]],
    exits: [[108, 163, 6], [855, 163, 6]],
    gems: [[[261, 529], [479, 335], [220, 231]], [[750, 529], [655, 443], [738, 231]]],
    decks: [[0, 553, 960, 63], [530, 466, 368, 33], [0, 163, 170, 53], [790, 163, 170, 53],
      [172, 255, 195, 43], [593, 255, 195, 43], [127, 378, 155], [705, 378, 155]],
    hazards: [[138, 553, 226, 0], [594, 553, 230, 1], [127, 378, 155, -1], [705, 378, 155, -1]],
    plates: [[639, 466, 1]],
    switches: [[330, 255, 2, 0], [629, 255, 4, 1]],
    lift: [479, 523, 255, 1],
    shuttle: true,
    crate: [743, 466],
  },
];
