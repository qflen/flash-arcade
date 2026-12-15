import type { Region, Seat } from '../net/protocol/game.ts';

const encoder = new TextEncoder();

export function signingKey() {
  return crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function sign(key: CryptoKey, shard: string, id: string, seat: Seat) {
  const data = `${shard.replace(':', '.')}.${id}.${seat}`;
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return `${data}.${Array.from(new Uint8Array(mac), n => n.toString(16).padStart(2, '0')).join('')}`;
}

export function parseTicket(value: string | null) {
  const parts = value?.match(/^((wnam|enam|sam|weur|apac)\.(0|[1-9]\d?)\.([a-f0-9-]{36})\.([01]))\.([a-f0-9]{64})$/);
  if (!parts) return null;
  const [, data, region, index, id, seat, mac] = parts;
  return { data, region: region as Region, index, id, seat: Number(seat) as Seat, mac };
}

export function verify(key: CryptoKey, ticket: NonNullable<ReturnType<typeof parseTicket>>) {
  const signature = Uint8Array.from(ticket.mac.match(/../g)!, byte => parseInt(byte, 16));
  return crypto.subtle.verify('HMAC', key, signature, encoder.encode(ticket.data));
}
