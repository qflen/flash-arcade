/**
 * Renders a thumbnail for every game from its own title screen.
 *
 *   npm run build && npm run thumbnails          # every slug in portal/games.json
 *   node portal/thumbnails.ts --dist dist a b    # just slugs a and b
 *
 * Serves dist/ under /flash-arcade/, opens each /<slug>/ in headless Chromium without
 * any input (games show their title screen on load), screenshots the game canvas, fits
 * it into a THUMB_WIDTH x THUMB_HEIGHT PNG at dist/assets/thumbs/<slug>.png, and writes
 * the list of rendered slugs into the <meta name="arcade-thumbs"> tag of dist/index.html.
 * The portal only requests thumbnails listed there and draws a generated tile otherwise,
 * so a game that fails to render never breaks the page. Failures are warnings, not errors.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';

export const BASE = '/flash-arcade/';
export const THUMB_DIR = 'assets/thumbs';
export const THUMB_WIDTH = 480;
export const THUMB_HEIGHT = 320;
const META_PATTERN = /<meta name="arcade-thumbs" content="[^"]*"\s*\/?>/;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export interface ThumbResult {
  slug: string;
  ok: boolean;
  /** Short content hash used as a cache-buster, when ok. */
  hash?: string;
  file?: string;
  reason?: string;
}

/** Fits a PNG data URL into the thumbnail box (contain, padded with the image's border colour) and checks it is not blank. */
async function fitThumbnail(page: Page, png: Buffer): Promise<{ data: Buffer; blank: boolean }> {
  const result = await page.evaluate(
    async ({ src, w, h }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const probe = document.createElement('canvas');
      probe.width = img.naturalWidth;
      probe.height = img.naturalHeight;
      const pctx = probe.getContext('2d')!;
      pctx.drawImage(img, 0, 0);
      const px = pctx.getImageData(0, 0, probe.width, probe.height).data;
      let r = 0, g = 0, b = 0, n = 0;
      const first = [px[0], px[1], px[2]];
      let distinct = false;
      for (let y = 0; y < probe.height; y++) {
        for (let x = 0; x < probe.width; x++) {
          const i = (y * probe.width + x) * 4;
          if (!distinct && (Math.abs(px[i] - first[0]) > 8 || Math.abs(px[i + 1] - first[1]) > 8 || Math.abs(px[i + 2] - first[2]) > 8)) distinct = true;
          if (y === 0 || x === 0 || y === probe.height - 1 || x === probe.width - 1) {
            r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
          }
        }
      }
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d')!;
      ctx.fillStyle = `rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`;
      ctx.fillRect(0, 0, w, h);
      const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return { url: out.toDataURL('image/png'), blank: !distinct };
    },
    { src: `data:image/png;base64,${png.toString('base64')}`, w: THUMB_WIDTH, h: THUMB_HEIGHT },
  );
  return { data: Buffer.from(result.url.split(',')[1], 'base64'), blank: result.blank };
}

/**
 * Opens a game's page and returns a fitted PNG of its title screen, or a reason it could not.
 * `gameUrl` is the absolute URL of /flash-arcade/<slug>/.
 */
export async function captureTitleScreen(page: Page, gameUrl: string, slug: string, settleMs = 800): Promise<{ png?: Buffer; reason?: string }> {
  const response = await page.goto(gameUrl, { waitUntil: 'load' });
  if (!response || !response.ok()) return { reason: `HTTP ${response?.status() ?? 'no response'}` };

  const hooked = await page
    .waitForFunction((s) => (window as { __arcade?: { slug: string } }).__arcade?.slug === s, slug, { timeout: 15_000 })
    .then(() => true, () => false);
  if (hooked) {
    await page
      .waitForFunction(() => (window as { __arcade?: { getState(): { state: string } } }).__arcade?.getState().state === 'title', undefined, { timeout: 5_000 })
      .catch(() => console.warn(`[thumbnails] ${slug}: state never reported 'title', capturing anyway`));
  }

  const box = await page
    .waitForFunction(() => {
      let best: { x: number; y: number; width: number; height: number } | null = null;
      for (const c of document.querySelectorAll('canvas')) {
        const r = c.getBoundingClientRect();
        if (r.width >= 64 && r.height >= 64 && (!best || r.width * r.height > best.width * best.height)) {
          best = { x: r.x, y: r.y, width: r.width, height: r.height };
        }
      }
      return best;
    }, undefined, { timeout: hooked ? 5_000 : 15_000 })
    .then((h) => h.jsonValue(), () => null);
  if (!box) return { reason: 'no canvas found' };

  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.waitForTimeout(settleMs);
  const viewport = page.viewportSize()!;
  const clip = {
    x: Math.max(0, box.x),
    y: Math.max(0, box.y),
    width: Math.min(box.width, viewport.width - Math.max(0, box.x)),
    height: Math.min(box.height, viewport.height - Math.max(0, box.y)),
  };
  const shot = await page.screenshot({ clip });
  const { data, blank } = await fitThumbnail(page, shot);
  if (blank) return { reason: 'title screen is a single flat colour' };
  return { png: data };
}

/** Serves `distDir` at `BASE` on a random local port, like GitHub Pages does. */
export async function serveDist(distDir: string): Promise<{ url: string; close(): Promise<void> }> {
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webp': 'image/webp',
  };
  const root = resolve(distDir);
  const server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    if (!path.startsWith(BASE)) {
      res.writeHead(404).end();
      return;
    }
    let file = resolve(root, '.' + path.slice(BASE.length - 1));
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html');
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}${BASE}`,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

/** Rewrites the thumbnail manifest in a built index.html: `slug@hash,slug@hash`. */
export function injectManifest(html: string, results: ThumbResult[]): string {
  if (!META_PATTERN.test(html)) throw new Error('index.html has no <meta name="arcade-thumbs"> tag');
  const content = results.filter((r) => r.ok).map((r) => `${r.slug}@${r.hash}`).join(',');
  return html.replace(META_PATTERN, `<meta name="arcade-thumbs" content="${content}" />`);
}

export interface RenderOptions {
  distDir: string;
  slugs: string[];
  /** Origin + base to load games from; defaults to a static server over distDir. */
  baseUrl?: string;
  browser?: Browser;
}

/** Renders every slug, writes PNGs under distDir/assets/thumbs and the manifest into distDir/index.html. */
export async function renderThumbnails({ distDir, slugs, baseUrl, browser }: RenderOptions): Promise<ThumbResult[]> {
  const server = baseUrl ? null : await serveDist(distDir);
  const ownBrowser = browser ? null : await chromium.launch();
  const outDir = resolve(distDir, THUMB_DIR);
  mkdirSync(outDir, { recursive: true });
  const results: ThumbResult[] = [];
  try {
    for (const slug of slugs) {
      const context = await (browser ?? ownBrowser!).newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      try {
        const { png, reason } = await captureTitleScreen(page, new URL(`${slug}/`, baseUrl ?? server!.url).href, slug);
        if (png) {
          const file = resolve(outDir, `${slug}.png`);
          writeFileSync(file, png);
          results.push({ slug, ok: true, file, hash: createHash('sha256').update(png).digest('hex').slice(0, 10) });
        } else {
          results.push({ slug, ok: false, reason });
        }
      } catch (e) {
        results.push({ slug, ok: false, reason: (e as Error).message.split('\n')[0] });
      } finally {
        if (errors.length) console.warn(`[thumbnails] ${slug}: page errors: ${errors.join(' | ')}`);
        await context.close();
      }
    }
  } finally {
    await ownBrowser?.close();
    await server?.close();
  }
  const indexFile = resolve(distDir, 'index.html');
  writeFileSync(indexFile, injectManifest(readFileSync(indexFile, 'utf8'), results));
  return results;
}

function readSlugs(): string[] {
  const games = JSON.parse(readFileSync(resolve(ROOT, 'portal/games.json'), 'utf8')) as { slug: string }[];
  return games.map((g) => g.slug);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const distIndex = args.indexOf('--dist');
  const distDir = resolve(distIndex >= 0 ? args.splice(distIndex, 2)[1] : resolve(ROOT, 'dist'));
  if (!existsSync(resolve(distDir, 'index.html'))) throw new Error(`${distDir}/index.html not found: run npm run build first`);
  const slugs = args.length ? args : readSlugs();
  const results = await renderThumbnails({ distDir, slugs });
  for (const r of results) {
    console.log(r.ok ? `[thumbnails] ${r.slug}: ok (${r.hash})` : `[thumbnails] ${r.slug}: FALLBACK TILE - ${r.reason}`);
  }
  console.log(`[thumbnails] ${results.filter((r) => r.ok).length}/${slugs.length} rendered into ${resolve(distDir, THUMB_DIR)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
