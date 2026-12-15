import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

// The Worker imports the generated catalog and one scaffold assertion reads the
// production bundle, so a bare `playwright test` prepares both before anything runs.
export default function setup() {
  execFileSync(process.execPath, ['tools/generate.ts'], { stdio: 'inherit' });
  if (existsSync('dist/index.html')) return;
  execFileSync('npx', ['vite', 'build', '--outDir', 'dist'], { stdio: 'inherit' });
}
