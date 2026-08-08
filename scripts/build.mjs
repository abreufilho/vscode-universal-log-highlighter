// Assembles the extension host and the small browser-only log viewer.
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

await rm(dist, { recursive: true, force: true });
await rm(resolve(root, 'extension.js'), { force: true });

await build({
  entryPoints: [resolve(root, 'src/extension.ts')],
  outfile: resolve(root, 'extension.js'),
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'cjs',
  external: ['vscode'],
  legalComments: 'eof',
});

await build({
  entryPoints: [resolve(root, 'src/webview/viewer.ts')],
  outfile: resolve(dist, 'webview/viewer.js'),
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  format: 'iife',
  legalComments: 'eof',
});

await mkdir(resolve(dist, 'webview'), { recursive: true });
await cp(resolve(root, 'src/webview/styles.css'), resolve(dist, 'webview/styles.css'));

console.log('build: extension.js, dist/webview');
