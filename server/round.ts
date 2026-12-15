import type { Result, Seat, Sim, StartContext } from '../net/protocol/game.ts';
import { advance, copy, other, rates, remember, seats, type Change, type Pair } from '../net/protocol/simulation.ts';
import { Op, Reader, Writer } from '../net/protocol/wire.ts';

const confirmDelay = 20;
const roundLimitSeconds = 30 * 60;
type Outcome = { result: Result | 'forfeit'; forfeitedBy?: Seat };
type Send = (seat: Seat, packet: Uint8Array) => void;

export class Round<S> {
  readonly seed = crypto.getRandomValues(new Uint32Array(1))[0];
  log: Change[] = [];
  readonly sim: Sim<S>;
  readonly simHz: number;
  readonly netHz: number;
  private readonly send: Send;
  private state: S;
  private controls: Pair<number> = [0, 0];
  private selects: Pair<number> = [0, 0];
  private lastInput: Pair<number> = [-1, -1];
  private applied: Pair<number> = [0, 0];
  private ack: Pair<number> = [0, 0];
  private history = new Map<number, S>();
  private hashes = new Map<number, number>();
  private lastSync: Pair<number> = [-Infinity, -Infinity];
  private lastHash: Pair<number> = [0, 0];
  private votes = 0;
  private head = 0;
  private frame = 0;
  readonly number: number;
  outcome?: Outcome;

  constructor(sim: Sim<S>, number: number, context: StartContext, send: Send) {
    this.sim = sim;
    this.number = number;
    this.send = send;
    this.state = sim.init(this.seed, context);
    const { simHz, netHz } = rates(sim);
    this.simHz = simHz;
    this.netHz = netHz;
  }

  private snapshot(base?: S) {
    const bytes = this.sim.encodeSnapshot(this.state, base);
    if (bytes.length > 65536) throw new RangeError('Snapshot exceeds 64 KiB');
    return bytes;
  }

  private broadcast(data: Writer) {
    const packet = data.finish();
    for (const seat of seats) this.send(seat, packet);
  }

  private resultPacket() {
    const { result, forfeitedBy } = this.outcome!;
    return new Writer(Op.Result).text(result).uint(forfeitedBy ?? 2).uint(this.votes)
      .bytes(this.snapshot());
  }

  sync(seat: Seat) {
    const packet = new Writer(Op.Start).uint(this.number).uint(seat).uint(this.head).uint(this.frame)
      .uint(this.controls[0]).uint(this.controls[1]).uint(this.log.length);
    for (const { frame, seat, bits } of this.log) packet.uint(frame).uint(seat).uint(bits);
    this.ack[seat] = 0;
    this.send(seat, packet.bytes(this.snapshot()).finish());
    if (this.outcome) this.send(seat, this.resultPacket().finish());
  }

  private finish(outcome: Outcome) {
    this.outcome = outcome;
    this.broadcast(this.resultPacket());
  }

  private acknowledge(seat: Seat, frame: number) {
    if (this.sim.mode !== 'authoritative' || frame > this.frame) throw new Error('Invalid ack');
    if (this.history.has(frame)) this.ack[seat] = frame;
  }

  receive(seat: Seat, packet: Reader) {
    const n = packet.uint();
    if (n < this.number) return;
    if (n !== this.number) throw new Error('Unexpected round');
    if (packet.op === Op.Vote) {
      packet.end();
      if (this.outcome && !(this.votes & (1 << seat))) {
        this.votes |= 1 << seat;
        if (this.votes === 3) return 'rematch';
        this.broadcast(this.resultPacket());
      }
      return;
    }
    if (this.outcome) return;
    switch (packet.op) {
      case Op.Forfeit:
        packet.end();
        this.finish({ result: 'forfeit', forfeitedBy: seat });
        return;
      case Op.Select: {
        const bits = packet.uint();
        packet.end();
        if (!this.sim.select || !this.sim.validInput(bits)) throw new Error('Invalid select');
        this.selects[seat] = bits;
        return;
      }
      case Op.Sync:
        packet.end();
        this.resync(seat);
        return;
      case Op.InputAck:
      case Op.Input: {
        const frame = packet.uint();
        const bits = packet.uint();
        const ack = packet.op === Op.InputAck ? packet.uint() : undefined;
        packet.end();
        if (bits > 65535 || !this.sim.validInput(bits) || frame > this.head + this.simHz ||
            frame + this.simHz * 2 < this.head) throw new Error('Invalid input');
        if (frame <= this.lastInput[seat]) return;
        if (ack !== undefined) this.acknowledge(seat, ack);
        if (this.sim.mode === 'rollback') {
          if (frame <= this.frame) {
            this.resync(seat);
            return;
          }
          const event = { frame, seat, bits };
          this.log.push(event);
          this.send(other(seat), new Writer(Op.Relay).uint(frame).uint(seat).uint(bits).finish());
        } else {
          this.controls[seat] = bits;
          this.applied[seat] = this.frame + 1;
        }
        this.lastInput[seat] = frame;
        return;
      }
      case Op.Ack: {
        const frame = packet.uint();
        packet.end();
        this.acknowledge(seat, frame);
        return;
      }
      case Op.Hash: {
        const frame = packet.uint();
        const hash = packet.uint();
        packet.end();
        if (this.sim.mode !== 'rollback' || frame % 30 || frame > this.frame) throw new Error('Invalid hash');
        if (frame <= this.lastHash[seat]) return;
        this.lastHash[seat] = frame;
        if (this.hashes.get(frame) !== hash) this.resync(seat);
        return;
      }
      default: throw new Error('Invalid command');
    }
  }

  private resync(seat: Seat) {
    if (this.head - this.lastSync[seat] < this.simHz / 4) return;
    this.lastSync[seat] = this.head;
    this.sync(seat);
  }

  step() {
    if (this.outcome) return;
    this.head++;
    if (this.sim.mode === 'rollback' && this.head <= confirmDelay) return;
    this.frame++;
    if (this.sim.select)
      for (const seat of seats)
        if (this.selects[seat]) {
          this.sim.select(this.state, seat, this.selects[seat]);
          this.selects[seat] = 0;
        }
    if (this.log.length) {
      this.log = this.log.filter(change => {
        if (change.frame !== this.frame) return true;
        this.controls[change.seat] = change.bits;
        return false;
      });
    }
    advance(this.sim, this.state, this.controls);
    const result = this.sim.result(this.state);
    if (result || this.frame >= roundLimitSeconds * this.simHz) {
      this.finish({ result: result ?? 'draw' });
    } else if (this.sim.mode === 'rollback') {
      if (this.frame % 30 === 0) {
        remember(this.hashes, this.frame, this.sim.hash(this.state), 8);
        this.broadcast(new Writer(Op.Confirm).uint(this.frame));
      }
    } else if (this.frame % (this.simHz / this.netHz) === 0) {
      remember(this.history, this.frame, copy(this.sim, this.state), this.netHz * 2);
      for (const seat of seats) {
        const base = this.history.get(this.ack[seat]);
        const snapshot = this.snapshot(base);
        this.send(seat, new Writer(Op.Snapshot).uint(this.frame).uint(base === undefined ? 0 : this.ack[seat])
          .uint(this.lastInput[seat] + 1).uint(this.applied[seat])
          .uint(this.controls[0]).uint(this.controls[1]).bytes(snapshot).finish());
      }
    }
  }
}
