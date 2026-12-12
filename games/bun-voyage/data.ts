export type Comp = 'patty' | 'greens' | 'pickle' | 'chili' | 'choco';
export type ItemKind = 'bao' | 'fries' | 'fizz' | 'shake';

export interface Item {
  kind: ItemKind;
  comps: Comp[];
}

export type DishId = 'classic' | 'tangy' | 'garden' | 'ember' | 'cocoa' | 'grand' | 'fries' | 'fizz' | 'shake';

export interface Dish {
  id: DishId;
  name: string;
  item: Item;
  price: number;
  /** How the dish is built, shown on the day card. */
  recipe: string;
}

const bao = (...comps: Comp[]): Item => ({ kind: 'bao', comps });

export const DISHES: Record<DishId, Dish> = {
  classic: { id: 'classic', name: 'Harbor Bao', item: bao('patty', 'greens'), price: 9, recipe: 'Bun + Patty + Greens' },
  fizz: { id: 'fizz', name: 'Lemon Fizz', item: { kind: 'fizz', comps: [] }, price: 4, recipe: 'Fizz tap' },
  fries: { id: 'fries', name: 'Crinkle Fries', item: { kind: 'fries', comps: [] }, price: 5, recipe: 'Fryer (do not let them burn!)' },
  tangy: { id: 'tangy', name: 'Tangy Bao', item: bao('patty', 'pickle'), price: 10, recipe: 'Bun + Patty + Pickles' },
  garden: { id: 'garden', name: 'Garden Bao', item: bao('greens', 'pickle'), price: 8, recipe: 'Bun + Greens + Pickles' },
  ember: { id: 'ember', name: 'Ember Bao', item: bao('patty', 'chili'), price: 11, recipe: 'Bun + Patty + Chili' },
  shake: { id: 'shake', name: 'Mango Shake', item: { kind: 'shake', comps: [] }, price: 7, recipe: 'Blender (slow but steady)' },
  cocoa: { id: 'cocoa', name: 'Cocoa Cloud', item: bao('choco'), price: 7, recipe: 'Bun + Cocoa drizzle' },
  grand: { id: 'grand', name: 'Grand Tour Bao', item: bao('patty', 'greens', 'pickle', 'chili'), price: 16, recipe: 'Bun + Patty + Greens + Pickles + Chili' },
};

export function sameItem(a: Item, b: Item): boolean {
  if (a.kind !== b.kind || a.comps.length !== b.comps.length) return false;
  return a.comps.every((c) => b.comps.includes(c));
}

export function dishFor(item: Item): Dish | undefined {
  return Object.values(DISHES).find((d) => sameItem(d.item, item));
}

export type StationId = 'steamer' | 'grill' | 'greens' | 'pickle' | 'chili' | 'choco' | 'fryer' | 'tap' | 'blender' | 'bin';
export type Output = 'bun' | 'patty' | 'fries' | 'fizz' | 'shake';

export interface StationDef {
  id: StationId;
  name: string;
  kind: 'cook' | 'topping' | 'bin';
  /** First day the station is available. */
  unlock: number;
  output?: Output;
  comp?: Comp;
  cookTime?: number;
  /** Seconds a finished item survives before it burns. Omitted: it keeps forever. */
  burnAfter?: number;
  baseSlots?: number;
}

/** One station per kitchen column, left to right. */
export const STATIONS: StationDef[] = [
  { id: 'steamer', name: 'Steamer', kind: 'cook', unlock: 1, output: 'bun', cookTime: 3, baseSlots: 1 },
  { id: 'grill', name: 'Grill', kind: 'cook', unlock: 1, output: 'patty', cookTime: 4, burnAfter: 7, baseSlots: 1 },
  { id: 'greens', name: 'Greens', kind: 'topping', unlock: 1, comp: 'greens' },
  { id: 'pickle', name: 'Pickles', kind: 'topping', unlock: 3, comp: 'pickle' },
  { id: 'chili', name: 'Chili', kind: 'topping', unlock: 5, comp: 'chili' },
  { id: 'choco', name: 'Cocoa', kind: 'topping', unlock: 8, comp: 'choco' },
  { id: 'fryer', name: 'Fryer', kind: 'cook', unlock: 2, output: 'fries', cookTime: 4.5, burnAfter: 7, baseSlots: 1 },
  { id: 'tap', name: 'Fizz Tap', kind: 'cook', unlock: 1, output: 'fizz', cookTime: 2, baseSlots: 1 },
  { id: 'blender', name: 'Blender', kind: 'cook', unlock: 7, output: 'shake', cookTime: 5, baseSlots: 1 },
  { id: 'bin', name: 'Bin', kind: 'bin', unlock: 1 },
];

export const COLS = STATIONS.length;
export const SPOTS = 5;

export type UpgradeId = 'steamer' | 'grill' | 'fryer' | 'tap' | 'blender' | 'heat' | 'shoes' | 'tray' | 'music' | 'jar';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  costs: number[];
  /** First day the upgrade appears in the shop. */
  unlock: number;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'steamer', name: 'Bamboo Basket', desc: 'Steam one more bun at a time', costs: [60, 160], unlock: 1 },
  { id: 'grill', name: 'Wide Griddle', desc: 'Cook one more patty at a time', costs: [80, 200], unlock: 1 },
  { id: 'tap', name: 'Twin Tap', desc: 'Pour two fizzes at once', costs: [70], unlock: 1 },
  { id: 'shoes', name: 'Comfy Sneakers', desc: 'Juno hops between stations faster', costs: [70, 180], unlock: 1 },
  { id: 'fryer', name: 'Double Basket', desc: 'Fry two cones of fries at once', costs: [120], unlock: 2 },
  { id: 'music', name: 'Ukulele Radio', desc: 'Customers wait 20% longer', costs: [100, 240], unlock: 2 },
  { id: 'heat', name: 'Hot Burners', desc: 'Everything cooks 30% faster', costs: [140, 300], unlock: 3 },
  { id: 'tray', name: 'Serving Tray', desc: 'Carry two items at once', costs: [220], unlock: 4 },
  { id: 'jar', name: 'Shiny Tip Jar', desc: 'Happy customers tip more', costs: [180], unlock: 4 },
  { id: 'blender', name: 'Turbo Blender', desc: 'Blend two shakes at once', costs: [160], unlock: 7 },
];

export type Upgrades = Partial<Record<UpgradeId, number>>;

export type Scenery =
  | 'harbor' | 'beach' | 'market' | 'bridge' | 'fair' | 'town'
  | 'river' | 'snow' | 'night' | 'lighthouse' | 'canyon' | 'fest';

export interface DayDef {
  name: string;
  scenery: Scenery;
  /** Seconds the hatch is open; customers already waiting are still served after closing. */
  duration: number;
  goal: number;
  maxCustomers: number;
  spawn: [number, number];
  patience: number;
  maxItems: number;
  menu: Partial<Record<DishId, number>>;
}

export const DAYS: DayDef[] = [
  { name: 'Harbor Steps', scenery: 'harbor', duration: 60, goal: 45, maxCustomers: 2, spawn: [5, 7.5], patience: 30, maxItems: 2, menu: { classic: 3, fizz: 2 } },
  { name: 'Pebble Beach', scenery: 'beach', duration: 70, goal: 75, maxCustomers: 3, spawn: [4.5, 6.5], patience: 28, maxItems: 2, menu: { classic: 3, fizz: 2, fries: 3 } },
  { name: 'Old Mill Market', scenery: 'market', duration: 75, goal: 100, maxCustomers: 3, spawn: [4, 6], patience: 27, maxItems: 2, menu: { classic: 2, fizz: 2, fries: 2, tangy: 2, garden: 2 } },
  { name: 'Lantern Bridge', scenery: 'bridge', duration: 80, goal: 130, maxCustomers: 4, spawn: [4, 6], patience: 26, maxItems: 3, menu: { classic: 2, fizz: 2, fries: 2, tangy: 2, garden: 2 } },
  { name: 'Sunflower Fair', scenery: 'fair', duration: 85, goal: 160, maxCustomers: 4, spawn: [3.8, 5.6], patience: 26, maxItems: 3, menu: { classic: 2, fizz: 2, fries: 2, tangy: 1, garden: 1, ember: 3 } },
  { name: 'Clocktower Square', scenery: 'town', duration: 90, goal: 190, maxCustomers: 4, spawn: [3.6, 5.4], patience: 25, maxItems: 3, menu: { classic: 2, fizz: 2, fries: 2, tangy: 2, garden: 1, ember: 2 } },
  { name: 'Riverside Regatta', scenery: 'river', duration: 90, goal: 215, maxCustomers: 4, spawn: [3.5, 5.2], patience: 25, maxItems: 3, menu: { classic: 2, fizz: 1, fries: 2, tangy: 1, garden: 1, ember: 2, shake: 3 } },
  { name: 'Snowpeak Lodge', scenery: 'snow', duration: 95, goal: 240, maxCustomers: 5, spawn: [3.4, 5], patience: 24, maxItems: 3, menu: { classic: 2, fries: 2, tangy: 1, garden: 1, ember: 1, shake: 1, cocoa: 4 } },
  { name: 'Neon Night Market', scenery: 'night', duration: 95, goal: 270, maxCustomers: 5, spawn: [3.2, 4.8], patience: 24, maxItems: 3, menu: { classic: 2, fizz: 1, fries: 2, tangy: 1, garden: 1, ember: 2, shake: 1, cocoa: 1, grand: 2 } },
  { name: 'Lighthouse Point', scenery: 'lighthouse', duration: 100, goal: 300, maxCustomers: 5, spawn: [3.1, 4.6], patience: 23, maxItems: 3, menu: { classic: 2, fizz: 2, fries: 2, tangy: 2, garden: 1, ember: 2, shake: 2, cocoa: 1, grand: 2 } },
  { name: 'Red Canyon Rally', scenery: 'canyon', duration: 100, goal: 305, maxCustomers: 5, spawn: [3, 4.4], patience: 23, maxItems: 3, menu: { classic: 2, fizz: 2, fries: 2, tangy: 2, garden: 1, ember: 2, shake: 2, cocoa: 1, grand: 2 } },
  { name: 'Grand Food Fest', scenery: 'fest', duration: 110, goal: 340, maxCustomers: 5, spawn: [2.9, 4.2], patience: 22, maxItems: 3, menu: { classic: 2, fizz: 2, fries: 2, tangy: 2, garden: 2, ember: 2, shake: 2, cocoa: 2, grand: 3 } },
];

/** Dishes and stations that appear for the first time on `day` (1-based). */
export function newOnDay(day: number): { dishes: Dish[]; stations: StationDef[] } {
  const before = new Set(DAYS.slice(0, day - 1).flatMap((d) => Object.keys(d.menu)));
  const dishes = Object.keys(DAYS[day - 1].menu)
    .filter((id) => !before.has(id))
    .map((id) => DISHES[id as DishId]);
  const stations = STATIONS.filter((s) => s.unlock === day && s.kind !== 'bin');
  return { dishes, stations };
}

export function starsFor(earned: number, goal: number): number {
  if (earned < goal) return 0;
  if (earned >= Math.round(goal * 1.6)) return 3;
  if (earned >= Math.round(goal * 1.3)) return 2;
  return 1;
}
