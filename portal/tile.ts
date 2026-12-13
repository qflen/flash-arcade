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


/**
 * A generated stand-in icon for a game without a rendered thumbnail: the category colour with a
 * darker diagonal band and the category's glyph, seeded by the slug. Icons carry no text; the name
 * shows on hover like every other icon.
 */
export function fallbackTile(slug: string, _title: string, category: Category): string {
  const S = 96;
  const colors = CATEGORY_COLORS[category] ?? CATEGORY_COLORS.Action;
  const rand = rng(hashString(slug));
  const tilt = Math.round((rand() - 0.5) * 30);
  const icon = CATEGORY_ICONS[category] ?? CATEGORY_ICONS.Action;
  return `<svg class="thumb fallback" viewBox="0 0 ${S} ${S}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<rect width="${S}" height="${S}" fill="${colors.hi}"/>
<rect x="-20" y="58" width="140" height="60" fill="${colors.lo}" fill-opacity=".45" transform="rotate(${tilt} 48 48)"/>
<g transform="translate(18 18) scale(2.5)" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>
</svg>`;
}
