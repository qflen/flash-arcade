import type { Category } from './data';

export const CATEGORY_COLORS: Record<Category, { hi: string; lo: string }> = {
  '2 Player': { hi: '#ff5fa2', lo: '#a8235f' },
  Puzzle: { hi: '#4fc3ff', lo: '#1f6fb8' },
  Strategy: { hi: '#7bd23a', lo: '#3c7a1a' },
  Action: { hi: '#ff9f1c', lo: '#b8520a' },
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

function wrapTitle(title: string, max = 9): string[] {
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
 * A generated stand-in icon for a game without a rendered thumbnail: a square sticker with a
 * sunburst in the category colour and the title in fat outlined lettering, seeded by the slug.
 */
export function fallbackTile(slug: string, title: string, category: Category): string {
  const S = 320;
  const colors = CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Action;
  const rand = rng(hashString(slug));
  const cx = S * (0.4 + rand() * 0.2);
  const cy = S * (0.4 + rand() * 0.2);
  const rays: string[] = [];
  const count = 14 + Math.floor(rand() * 6);
  const turn = rand() * Math.PI;
  for (let i = 0; i < count; i++) {
    const a0 = turn + (i / count) * Math.PI * 2;
    const a1 = a0 + Math.PI / count;
    const R = 500;
    rays.push(`M${cx.toFixed(1)} ${cy.toFixed(1)}L${(cx + Math.cos(a0) * R).toFixed(1)} ${(cy + Math.sin(a0) * R).toFixed(1)}L${(cx + Math.cos(a1) * R).toFixed(1)} ${(cy + Math.sin(a1) * R).toFixed(1)}Z`);
  }
  const lines = wrapTitle(title || slug);
  const size = lines.some((l) => l.length > 7) ? 44 : 56;
  const lineH = size * 1.08;
  const top = S / 2 - ((lines.length - 1) * lineH) / 2 + size * 0.36;
  const text = lines
    .map((l, i) => `<text x="${S / 2}" y="${(top + i * lineH).toFixed(1)}" transform="rotate(${((rand() - 0.5) * 8).toFixed(1)} ${S / 2} ${(top + i * lineH).toFixed(1)})">${escapeXml(l)}</text>`)
    .join('');
  return `<svg class="thumb fallback" viewBox="0 0 ${S} ${S}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect width="${S}" height="${S}" fill="${colors.hi}"/>
<path d="${rays.join('')}" fill="#fff" fill-opacity=".28"/>
<g font-family="'Arial Black', 'Arial Rounded MT Bold', 'Trebuchet MS', Verdana, 'DejaVu Sans', sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" stroke-linejoin="round" paint-order="stroke">
<g transform="translate(3 6)" fill="#1e1030" stroke="#1e1030" stroke-width="14">${text}</g>
<g fill="#fff" stroke="#1e1030" stroke-width="14">${text}</g>
</g>
</svg>`;
}
