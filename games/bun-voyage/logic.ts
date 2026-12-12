import {
  COLS, DAYS, DISHES, SPOTS, STATIONS, sameItem,
  type Comp, type DayDef, type DishId, type Item, type StationDef, type Upgrades,
} from './data';

export interface Slot {
  /** Seconds of cooking done while 'cooking'; seconds since done while 'ready'. */
  t: number;
  state: 'cooking' | 'ready' | 'burnt';
}

export interface StationState {
  def: StationDef;
  col: number;
  locked: boolean;
  slots: (Slot | null)[];
  /** Seconds left on the "used" flash. */
  flash: number;
}

export interface Look {
  hue: number;
  ears: 0 | 1 | 2 | 3;
  hat: 0 | 1 | 2 | 3;
  eyes: 0 | 1;
  size: number;
}

export interface Customer {
  id: number;
  spot: number;
  want: Item[];
  total: number;
  patience: number;
  maxPatience: number;
  phase: 'in' | 'wait' | 'out';
  /** Seconds in the current phase. */
  t: number;
  happy: boolean;
  look: Look;
  /** Seconds left on the "thanks" bounce. */
  bounce: number;
}

export type ShiftEventType =
  | 'move' | 'start' | 'ready' | 'burnt' | 'take' | 'add' | 'scrape' | 'bin'
  | 'serve' | 'complete' | 'walkout' | 'wrong' | 'busy' | 'arrive' | 'closing';

export interface ShiftEvent {
  type: ShiftEventType;
  col?: number;
  spot?: number;
  amount?: number;
}

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lvl = (u: Upgrades, id: keyof Upgrades) => u[id] ?? 0;

/** One day of service: the whole simulation, free of DOM and drawing. */
export class Shift {
  readonly cfg: DayDef;
  readonly stations: StationState[];
  readonly customers: (Customer | null)[] = Array.from({ length: SPOTS }, () => null);
  readonly events: ShiftEvent[] = [];
  readonly capacity: number;
  readonly hopTime: number;
  hands: Item[] = [];
  col = 2;
  /** Seconds left on the hatch; negative once closed. */
  time: number;
  earned = 0;
  served = 0;
  walkouts = 0;
  ordersDone = 0;
  done = false;
  /** Mouse/touch target: walk to `col` and then use the station or serve the spot above. */
  target: { col: number; action: 'use' | 'serve' } | null = null;

  private readonly rng: Rng;
  private readonly cookSpeed: number;
  private readonly tipRate: number;
  private spawnIn = 1.2;
  private moveCd = 0;
  private nextId = 1;
  private closedAnnounced = false;

  constructor(readonly day: number, readonly upgrades: Upgrades, seed = day * 7919 + 17) {
    this.cfg = DAYS[day - 1];
    this.rng = mulberry32(seed);
    this.time = this.cfg.duration;
    this.capacity = lvl(upgrades, 'tray') > 0 ? 2 : 1;
    this.hopTime = [0.12, 0.095, 0.075][lvl(upgrades, 'shoes')];
    this.cookSpeed = 1 + 0.3 * lvl(upgrades, 'heat');
    this.tipRate = 0.4 + 0.35 * lvl(upgrades, 'jar');
    this.stations = STATIONS.map((def, col) => {
      const extra = def.id in { steamer: 1, grill: 1, fryer: 1, tap: 1, blender: 1 } ? lvl(upgrades, def.id as keyof Upgrades) : 0;
      const n = def.kind === 'cook' ? (def.baseSlots ?? 1) + extra : 0;
      return { def, col, locked: def.unlock > day, slots: Array.from({ length: n }, () => null), flash: 0 };
    });
  }

  get open(): boolean {
    return this.time > 0;
  }

  /** Customer standing at the hatch above column `col`. */
  static spotOf(col: number): number {
    return Math.min(SPOTS - 1, Math.floor(col / 2));
  }

  /** Moves one column; returns false if blocked by the edge. */
  move(dir: -1 | 1): boolean {
    const next = this.col + dir;
    if (next < 0 || next >= COLS) return false;
    this.col = next;
    this.moveCd = this.hopTime;
    this.emit('move', { col: next });
    return true;
  }

  /** Held-key movement: moves only when the hop cooldown has elapsed. */
  holdMove(dir: -1 | 1): void {
    if (this.moveCd <= 0) this.move(dir);
  }

  goTo(col: number, action: 'use' | 'serve'): void {
    this.target = { col: Math.max(0, Math.min(COLS - 1, col)), action };
  }

  cancelTarget(): void {
    this.target = null;
  }

  update(dt: number): void {
    if (this.done) return;
    this.moveCd -= dt;
    if (this.target && this.moveCd <= 0) {
      const { col, action } = this.target;
      if (col === this.col) {
        this.target = null;
        if (action === 'use') this.use();
        else this.serve();
      } else {
        this.move(col > this.col ? 1 : -1);
      }
    }

    const wasOpen = this.open;
    this.time -= dt;
    if (wasOpen && !this.open && !this.closedAnnounced) {
      this.closedAnnounced = true;
      this.emit('closing');
    }

    for (const st of this.stations) {
      st.flash = Math.max(0, st.flash - dt);
      for (const slot of st.slots) {
        if (!slot) continue;
        if (slot.state === 'cooking') {
          slot.t += dt * this.cookSpeed;
          if (slot.t >= (st.def.cookTime ?? 1)) {
            slot.state = 'ready';
            slot.t = 0;
            this.emit('ready', { col: st.col });
          }
        } else if (slot.state === 'ready') {
          slot.t += dt;
          if (st.def.burnAfter !== undefined && slot.t >= st.def.burnAfter) {
            slot.state = 'burnt';
            slot.t = 0;
            this.emit('burnt', { col: st.col });
          }
        } else {
          slot.t += dt;
        }
      }
    }

    this.updateCustomers(dt);

    if (this.open) {
      this.spawnIn -= dt;
      if (this.spawnIn <= 0) this.trySpawn();
    } else if (this.customers.every((c) => c === null)) {
      this.done = true;
    }
  }

  /** Space: use the station behind Juno. */
  use(): void {
    const st = this.stations[this.col];
    if (st.locked) return this.emit('busy', { col: st.col });
    const def = st.def;

    if (def.kind === 'bin') {
      if (this.hands.length === 0) return this.emit('busy', { col: st.col });
      this.hands.pop();
      st.flash = 0.25;
      return this.emit('bin', { col: st.col });
    }

    if (def.kind === 'topping') {
      const target = this.baoFor(def.comp!);
      if (!target) return this.emit('busy', { col: st.col });
      target.comps.push(def.comp!);
      st.flash = 0.25;
      return this.emit('add', { col: st.col });
    }

    const burnt = st.slots.findIndex((s) => s?.state === 'burnt');
    if (burnt >= 0) {
      st.slots[burnt] = null;
      st.flash = 0.25;
      return this.emit('scrape', { col: st.col });
    }

    const ready = st.slots.findIndex((s) => s?.state === 'ready');
    if (ready >= 0) {
      if (def.output === 'patty') {
        const bun = this.baoFor('patty');
        if (bun) {
          bun.comps.push('patty');
          st.slots[ready] = null;
          st.flash = 0.25;
          return this.emit('add', { col: st.col });
        }
      } else if (this.hands.length < this.capacity) {
        const kind = def.output === 'bun' ? 'bao' : def.output!;
        this.hands.push({ kind, comps: [] });
        st.slots[ready] = null;
        st.flash = 0.25;
        return this.emit('take', { col: st.col });
      }
    }

    const empty = st.slots.findIndex((s) => s === null);
    if (empty >= 0) {
      st.slots[empty] = { t: 0, state: 'cooking' };
      st.flash = 0.25;
      return this.emit('start', { col: st.col });
    }
    this.emit('busy', { col: st.col });
  }

  /** Up: hand the matching item to the customer at the hatch above Juno. */
  serve(): void {
    const spot = Shift.spotOf(this.col);
    const c = this.customers[spot];
    if (!c || c.phase !== 'wait') return this.emit('busy', { spot });
    for (let h = 0; h < this.hands.length; h++) {
      const w = c.want.findIndex((item) => sameItem(item, this.hands[h]));
      if (w < 0) continue;
      const item = this.hands.splice(h, 1)[0];
      c.want.splice(w, 1);
      const price = this.priceOf(item);
      const frac = Math.max(0, c.patience / c.maxPatience);
      let amount = price + Math.round(price * this.tipRate * frac);
      this.served++;
      c.patience = Math.min(c.maxPatience, c.patience + c.maxPatience * 0.2);
      c.bounce = 0.35;
      if (c.want.length === 0) {
        amount += 2 * c.total;
        c.phase = 'out';
        c.t = 0;
        c.happy = true;
        this.ordersDone++;
      }
      this.earned += amount;
      this.emit(c.want.length === 0 ? 'complete' : 'serve', { spot, amount });
      return;
    }
    this.emit('wrong', { spot });
  }

  /**
   * With two baos on the tray, picks the one an ingredient should go on: never one that already
   * matches a waiting order, preferably one that still matches an order afterwards, else the newest.
   */
  private baoFor(comp: Comp): Item | undefined {
    const wanted = this.customers.flatMap((c) => (c && c.phase !== 'out' ? c.want : []));
    const candidates = this.hands.filter((h) => h.kind === 'bao' && !h.comps.includes(comp));
    if (candidates.length < 2) return candidates[0];
    const score = (h: Item) => {
      const done = wanted.some((w) => sameItem(w, h));
      const after = [...h.comps, comp];
      const fits = wanted.some((w) => w.kind === 'bao' && after.every((c) => w.comps.includes(c)));
      return (done ? 0 : 2) + (fits ? 1 : 0);
    };
    return candidates.reduce((best, h) => (score(h) >= score(best) ? h : best));
  }

  private priceOf(item: Item): number {
    return Object.values(DISHES).find((d) => sameItem(d.item, item))?.price ?? 0;
  }

  private updateCustomers(dt: number): void {
    for (let i = 0; i < SPOTS; i++) {
      const c = this.customers[i];
      if (!c) continue;
      c.t += dt;
      c.bounce = Math.max(0, c.bounce - dt);
      if (c.phase === 'in' && c.t >= 0.6) {
        c.phase = 'wait';
        c.t = 0;
        this.emit('arrive', { spot: i });
      } else if (c.phase === 'wait') {
        c.patience -= dt;
        if (c.patience <= 0) {
          c.patience = 0;
          c.phase = 'out';
          c.t = 0;
          c.happy = false;
          this.walkouts++;
          this.emit('walkout', { spot: i });
        }
      } else if (c.phase === 'out' && c.t >= 0.8) {
        this.customers[i] = null;
      }
    }
  }

  private trySpawn(): void {
    const active = this.customers.filter((c) => c !== null).length;
    const free = this.customers.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
    if (active >= this.cfg.maxCustomers || free.length === 0) {
      this.spawnIn = 0.6;
      return;
    }
    const spot = free[Math.floor(this.rng() * free.length)];
    const count = this.pickCount();
    const want = Array.from({ length: count }, () => this.pickDish());
    const music = lvl(this.upgrades, 'music');
    const maxPatience = this.cfg.patience * (1 + 0.2 * music) * (1 + 0.3 * (count - 1));
    const r = this.rng;
    this.customers[spot] = {
      id: this.nextId++,
      spot,
      want,
      total: count,
      patience: maxPatience,
      maxPatience,
      phase: 'in',
      t: 0,
      happy: false,
      bounce: 0,
      look: {
        hue: Math.floor(r() * 360),
        ears: Math.floor(r() * 4) as Look['ears'],
        hat: Math.floor(r() * 4) as Look['hat'],
        eyes: Math.floor(r() * 2) as Look['eyes'],
        size: 0.9 + r() * 0.2,
      },
    };
    const [lo, hi] = this.cfg.spawn;
    this.spawnIn = lo + this.rng() * (hi - lo);
  }

  private pickCount(): number {
    const weights = [5, 4, 2].slice(0, this.cfg.maxItems);
    return this.weighted(weights) + 1;
  }

  private pickDish(): Item {
    const ids = Object.keys(this.cfg.menu) as DishId[];
    const i = this.weighted(ids.map((id) => this.cfg.menu[id]!));
    const item = DISHES[ids[i]].item;
    return { kind: item.kind, comps: [...item.comps] };
  }

  private weighted(weights: number[]): number {
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = this.rng() * total;
    for (let i = 0; i < weights.length; i++) {
      roll -= weights[i];
      if (roll < 0) return i;
    }
    return weights.length - 1;
  }

  private emit(type: ShiftEventType, extra: Omit<ShiftEvent, 'type'> = {}): void {
    this.events.push({ type, ...extra });
  }
}
