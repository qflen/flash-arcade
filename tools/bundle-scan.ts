import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const markers = [
  'LOADTEST_KEY', 'LOADTEST_MODE', 'LOADTEST_METRICS', 'ROLLOUT_TOKEN',
  'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'x-loadtest-key',
];
const roots = process.argv.slice(2).filter(arg => !arg.startsWith('-'));
if (!roots.length) roots.push('dist');

const found: string[] = [];
function walk(path: string) {
  for (const entry of readdirSync(path)) {
    const child = join(path, entry);
    if (statSync(child).isDirectory()) walk(child);
    else {
      const text = readFileSync(child, 'utf8');
      for (const marker of markers) {
        if (text.includes(marker)) found.push(`${relative(process.cwd(), child)} contains ${marker}`);
      }
    }
  }
}

for (const root of roots) {
  try {
    walk(root);
  } catch {
    found.push(`${root} is missing: build the client before scanning it`);
  }
}

if (found.length) {
  console.error(`Secret scan failed:\n  ${[...new Set(found)].join('\n  ')}`);
  process.exit(1);
}
console.log(`No server secrets or load test settings in ${roots.join(', ')}`);
