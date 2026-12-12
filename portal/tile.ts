import type { Category } from './data';

export const CATEGORY_COLORS: Record<Category, { hi: string; lo: string }> = {
  '2 Player': { hi: '#ff6b9a', lo: '#8e1b52' },
  Puzzle: { hi: '#43c9ff', lo: '#163f9c' },
  Strategy: { hi: '#86dd52', lo: '#1e6b2c' },
  Action: { hi: '#ffb52e', lo: '#a3320c' },
};

/** 24x24 line icons, drawn fresh for this site. */
export const CATEGORY_ICONS: Record<Category | 'All', string> = {
  All: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  '2 Player': '<circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.8"/><path d="M2.5 20c.6-4 2.8-6 5.5-6s4.9 2 5.5 6M12.8 15.2c.9-1.3 2.2-2 3.7-2 2.4 0 4.2 1.8 4.8 5.8"/>',
  Puzzle: '<path d="M4 4h6v2.2a2 2 0 1 0 4 0V4h6v6h-2.2a2 2 0 1 0 0 4H20v6h-6v-2.2a2 2 0 1 0-4 0V20H4v-6h2.2a2 2 0 1 0 0-4H4z"/>',
  Strategy: '<path d="M5 21h14M7 21v-9l-2-2V5h3v2h2.5V5h3v2H16V5h3v5l-2 2v9M10.5 21v-4a1.5 1.5 0 0 1 3 0v4"/>',
  Action: '<path d="M13.5 2.5 5 13.5h6l-1.5 8 8.5-11h-6z"/>',
};

export function iconSvg(name: Category | 'All', cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CATEGORY_ICONS[name]}</svg>`;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number): () => number {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const escapeXml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function wrapTitle(title: string, max = 14): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of title.split(/\s+/)) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length > 3 ? [...lines.slice(0, 2), lines.slice(2).join(' ').slice(0, max - 1) + '…'] : lines;
}

/**
 * A generated stand-in tile for a game without a rendered thumbnail: sunburst in the
 * category's colours, scattered confetti seeded by the slug, and the title in chunky type.
 */
export function fallbackTile(slug: string, title: string, category: Category): string {
  const W = 480;
  const H = 320;
  const colors = CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Action;
  const rand = rng(hashString(slug));
  const id = `t${hashString(slug).toString(36)}`;
  const cx = W * (0.3 + rand() * 0.4);
  const cy = H * (0.35 + rand() * 0.3);
  const rays: string[] = [];
  const count = 14 + Math.floor(rand() * 6);
  const turn = rand() * Math.PI;
  for (let i = 0; i < count; i++) {
    const a0 = turn + (i / count) * Math.PI * 2;
    const a1 = a0 + (Math.PI / count) * 0.9;
    const R = 700;
    rays.push(`M${cx.toFixed(1)} ${cy.toFixed(1)}L${(cx + Math.cos(a0) * R).toFixed(1)} ${(cy + Math.sin(a0) * R).toFixed(1)}L${(cx + Math.cos(a1) * R).toFixed(1)} ${(cy + Math.sin(a1) * R).toFixed(1)}Z`);
  }
  const confetti: string[] = [];
  for (let i = 0; i < 14; i++) {
    const x = (rand() * W).toFixed(1);
    const y = (rand() * H).toFixed(1);
    const r = (4 + rand() * 12).toFixed(1);
    const o = (0.12 + rand() * 0.25).toFixed(2);
    confetti.push(rand() < 0.5
      ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity="${o}"/>`
      : `<rect x="${x}" y="${y}" width="${r}" height="${r}" rx="2" transform="rotate(${Math.floor(rand() * 90)} ${x} ${y})" fill="#fff" fill-opacity="${o}"/>`);
  }
  const lines = wrapTitle(title || slug);
  const size = lines.some((l) => l.length > 10) ? 46 : 58;
  const lineH = size * 1.05;
  const top = H / 2 - ((lines.length - 1) * lineH) / 2 + size * 0.35;
  const text = lines
    .map((l, i) => `<text x="${W / 2}" y="${(top + i * lineH).toFixed(1)}">${escapeXml(l)}</text>`)
    .join('');
  const icon = CATEGORY_ICONS[category] ?? CATEGORY_ICONS.Action;
  return `<svg class="thumb fallback" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${escapeXml(title)}" xmlns="http://www.w3.org/2000/svg">
<defs><radialGradient id="${id}" cx="${(cx / W) * 100}%" cy="${(cy / H) * 100}%" r="85%"><stop offset="0" stop-color="${colors.hi}"/><stop offset="1" stop-color="${colors.lo}"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#${id})"/>
<path d="${rays.join('')}" fill="#fff" fill-opacity=".09"/>
${confetti.join('')}
<g transform="translate(${W - 64} 16) scale(2)" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>
<g font-family="'Trebuchet MS', 'Lato', 'Ubuntu', system-ui, sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" fill="#fff" stroke="${colors.lo}" stroke-width="10" stroke-linejoin="round" paint-order="stroke" letter-spacing="1">${text}</g>
</svg>`;
}
