export const Op = {
  Room: 1, Ticket: 2, StillSearching: 3, Start: 4, Snapshot: 5, Input: 6,
  Ack: 7, Relay: 8, Hash: 9, Confirm: 10, Sync: 11, Forfeit: 12,
  Vote: 13, Result: 14, Paused: 15, Left: 16, Leave: 17,
  Timing: 18, InputAck: 19, Presence: 20, Drain: 21, Restarted: 22, Select: 23,
} as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export class Writer {
  private data: number[];

  constructor(op: number) {
    this.data = [op];
  }

  uint(n: number) {
    if (n !== (n >>> 0)) throw new RangeError('Invalid uint32');
    while (n >= 128) {
      this.data.push((n & 127) | 128);
      n >>>= 7;
    }
    this.data.push(n);
    return this;
  }

  u16(n: number) {
    if (n !== (n & 65535)) throw new RangeError('Invalid uint16');
    this.data.push(n & 255, n >>> 8);
    return this;
  }

  position(value: number, extent: number) {
    return this.u16(Math.round(value * 65535 / extent));
  }

  text(s: string) {
    const bytes = encoder.encode(s);
    return this.uint(bytes.length).bytes(bytes);
  }

  bytes(v: Uint8Array) {
    for (const b of v) this.data.push(b);
    return this;
  }

  finish() {
    return Uint8Array.from(this.data);
  }
}

export class Reader {
  private data: Uint8Array;
  private cursor = 0;
  readonly op: number;

  constructor(data: ArrayBuffer | Uint8Array) {
    this.data = data instanceof Uint8Array ? data : new Uint8Array(data);
    this.op = this.byte();
  }

  private byte() {
    if (this.cursor >= this.data.length) throw new RangeError('Truncated packet');
    return this.data[this.cursor++];
  }

  uint() {
    let n = 0;
    for (let shift = 0; shift <= 28; shift += 7) {
      const b = this.byte();
      if (shift === 28 && b > 15) throw new RangeError('Overflow');
      n |= (b & 127) << shift;
      if (b < 128) {
        if (shift && !b) throw new RangeError('Overlong varint');
        return n >>> 0;
      }
    }
    throw new RangeError('Overflow');
  }

  u16() {
    return this.byte() | (this.byte() << 8);
  }

  position(extent: number) {
    return this.u16() * extent / 65535;
  }

  text() {
    const size = this.uint();
    const start = this.cursor;
    this.cursor += size;
    if (this.cursor > this.data.length) throw new RangeError('Truncated text');
    return decoder.decode(this.data.subarray(start, this.cursor));
  }

  rest() {
    const bytes = this.data.subarray(this.cursor);
    this.cursor = this.data.length;
    return bytes;
  }

  end() {
    if (this.cursor !== this.data.length) throw new RangeError('Trailing bytes');
  }
}
