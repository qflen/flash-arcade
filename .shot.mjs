import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const out = process.argv[2] ?? '/home/user/.capy/work/shots';
const slugs = (process.argv[3] ?? 'wall').split(',');
mkdirSync(out, { recursive: true });

const BASE = '/flash-arcade/';
const root = resolve('/workspace/flash-arcade/dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  const p = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (!p.startsWith(BASE)) { res.writeHead(404).end('no'); return; }
  let file = join(root, p.slice(BASE.length));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404).end('missing ' + file); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const port = server.address().port;
const base = `http://127.0.0.1:${port}${BASE}`;

const browser = await chromium.launch();
for (const spec of slugs) {
  const [name, path = '', size = '1280x800', dpr = '1'] = spec.split('|');
  const [width, height] = size.split('x');
  const context = await browser.newContext({ viewport: { width: Number(width), height: Number(height) }, deviceScaleFactor: Number(dpr) });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + path, { waitUntil: 'load' });
  await page.waitForTimeout(Number(process.env.SETTLE ?? 2500));
  const file = `${out}/${name}-${width}x${height}${dpr !== '1' ? `@${dpr}` : ''}.png`;
  await page.screenshot({ path: file });
  console.log(file, errors.length ? `ERRORS: ${[...new Set(errors)].slice(0, 4).join(' | ')}` : 'clean');
  await context.close();
}
await browser.close();
server.close();
