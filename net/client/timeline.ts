import type { Seat, Sim } from '../protocol/game.ts';
import { advance, copy, rates, remember, type Change, type Pair } from '../protocol/simulation.ts';
import { Op, Reader, Writer } from '../protocol/wire.ts';

type Frame<S> = { state: S; controls: Pair<number> };
type Snapshot<S> = { state: S; time: number };
const maxRollback = 8;
const inputDelay = 2;
const idleAckMs = 1000;

export class Timeline<S> {
  readonly number: number;
  readonly seat: Seat;
  private sim: Sim<S>;
  private send: (packet: Writer) => void;
  private state: S;
  private controls: Pair<number>;
  private changes: Change[] = [];
  private snapshots = new Map<number, Snapshot<S>>();
  private history = new Map<number, Frame<S>>();
  private hashes = new Map<number, number>();
  private frame: number;
  private start: number;
  private simHz: number;
  private netHz: number;
  private nextInput = 0;
  private nextAck = 0;
  private pendingAck = 0;
  private sent: number;
  private lastStamp = -1;

  constructor(sim: Sim<S>, packet: Reader, send: (packet: Writer) => void, now: number) {
    this.sim = sim;
    this.send = send;
    const { simHz, netHz } = rates(sim);
    this.simHz = simHz;
    this.netHz = netHz;
    this.number = packet.uint();
    this.seat = packet.uint() as Seat;
    const head = packet.uint();
    this.frame = packet.uint();
    this.controls = [packet.uint(), packet.uint()];
    this.sent = this.controls[this.seat];
    for (let n = packet.uint(); n > 0; n--) {
      const change = { frame: packet.uint(), seat: packet.uint() as Seat, bits: packet.uint() };
      this.changes.push(change);
      if (change.seat === this.seat) {
        this.sent = change.bits;
        this.lastStamp = change.frame;
      }
    }
    this.state = sim.decodeSnapshot(packet.rest());
    this.start = now - head * 1000 / simHz;
    this.runTo(head);
  }

  command(op: number) {
    return new Writer(op).uint(this.number);
  }

  private runTo(target: number) {
    while (this.frame < target) {
      if (this.sim.mode === 'rollback') {
        remember(this.history, this.frame, {
          state: copy(this.sim, this.state), controls: [...this.controls],
        }, maxRollback);
      }
      this.frame++;
      for (const change of this.changes) {
        if (change.frame === this.frame) this.controls[change.seat] = change.bits;
      }
      if (!this.sim.result(this.state)) {
        advance(this.sim, this.state, this.controls, this.sim.mode === 'authoritative' ? this.seat : undefined);
      }
      if (this.sim.mode === 'rollback' && this.frame % 30 === 0) {
        remember(this.hashes, this.frame, this.sim.hash(this.state), 8);
      }
    }
    if (this.sim.mode === 'rollback') {
      this.changes = this.changes.filter(change => change.frame > this.frame - maxRollback);
    }
  }

  tick(now: number, bits: number) {
    const target = Math.floor((now - this.start) * this.simHz / 1000);
    if (target - this.frame > this.simHz) {
      this.send(this.command(Op.Sync));
      this.start = now - this.frame * 1000 / this.simHz;
      return;
    }
    const rollback = this.sim.mode === 'rollback';
    const frame = this.frame + (rollback ? inputDelay : 1);
    if (bits !== this.sent && frame > this.lastStamp && now >= this.nextInput) {
      this.nextInput = now + 1000 / this.netHz;
      this.sent = bits;
      this.lastStamp = frame;
      this.changes.push({ frame, seat: this.seat, bits });
      if (this.pendingAck) {
        this.send(this.command(Op.InputAck).uint(frame).uint(bits).uint(this.pendingAck));
        this.pendingAck = 0;
        this.nextAck = now + idleAckMs;
      } else {
        this.send(this.command(Op.Input).uint(frame).uint(bits));
      }
    }
    if (!rollback) this.controls[this.seat] = bits;
    this.runTo(target);
  }

  receive(packet: Reader, now: number) {
    switch (packet.op) {
      case Op.Snapshot: {
        const frame = packet.uint();
        const base = packet.uint();
        const ack = packet.uint() - 1;
        const applied = packet.uint();
        const controls: Pair<number> = [packet.uint(), packet.uint()];
        const source = this.snapshots.get(base);
        if (base && !source) {
          this.send(this.command(Op.Sync));
          return;
        }
        const state = this.sim.decodeSnapshot(packet.rest(), source?.state);
        remember(this.snapshots, frame, { state, time: now }, this.netHz * 3);
        if (now >= this.nextAck) {
          this.send(this.command(Op.Ack).uint(frame));
          this.nextAck = now + idleAckMs;
          this.pendingAck = 0;
        } else {
          this.pendingAck = frame;
        }
        this.changes = this.changes.filter(change => change.frame > ack);
        const target = Math.max(frame, this.frame);
        const transit = ack < 0 ? 0 : Math.max(0, applied - ack);
        const pending = this.changes[0]?.frame ?? frame + 1;
        this.frame = Math.max(frame - Math.ceil(this.simHz / 4), Math.min(frame - transit, pending - 1));
        this.controls = controls;
        this.state = copy(this.sim, state);
        for (const change of this.changes) {
          if (change.frame <= this.frame) this.controls[this.seat] = change.bits;
        }
        this.runTo(target);
        break;
      }
      case Op.Relay: {
        const frame = packet.uint();
        const seat = packet.uint() as Seat;
        const bits = packet.uint();
        this.changes.push({ frame, seat, bits });
        if (frame > this.frame) break;
        const before = this.history.get(frame - 1);
        if (!before) {
          this.send(this.command(Op.Sync));
          return;
        }
        const target = this.frame;
        this.frame = frame - 1;
        this.controls = [...before.controls];
        this.state = copy(this.sim, before.state);
        this.runTo(target);
        break;
      }
      case Op.Confirm: {
        const frame = packet.uint();
        const hash = this.hashes.get(frame);
        if (hash === undefined) this.send(this.command(Op.Sync));
        else this.send(this.command(Op.Hash).uint(frame).uint(hash));
        break;
      }
      case Op.Result:
        this.state = this.sim.decodeSnapshot(packet.rest());
        this.snapshots.clear();
        break;
    }
  }

  sample(now: number) {
    if (this.sim.mode === 'rollback' || !this.snapshots.size) return this.state;
    const at = now - 100;
    let from: Snapshot<S> | undefined;
    let to: Snapshot<S> | undefined;
    for (const snapshot of this.snapshots.values()) {
      to = snapshot;
      if (to.time >= at) break;
      from = to;
    }
    const a = from ?? to!;
    const b = to!;
    const alpha = b.time > a.time ? (at - a.time) / (b.time - a.time) : 0;
    return this.sim.interpolate(this.state, a.state, b.state, alpha, this.seat);
  }
}
