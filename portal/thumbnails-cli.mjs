// Loads thumbnails.ts through Vite's module runner, so no native TypeScript support is needed (Node 20.19+).
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const { module } = await runnerImport(fileURLToPath(new URL('./thumbnails.ts', import.meta.url)), { configFile: false, logLevel: 'warn' });
try {
  await module.main(process.argv.slice(2));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
