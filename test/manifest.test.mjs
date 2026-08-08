import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(path.join(repoRoot, 'package.json'), 'utf8'));

test('manifest keeps the extension declarative and injects into the native Log grammar', () => {
  assert.equal(manifest.name, 'universal-log-highlighter');
  assert.equal(manifest.displayName, 'Universal Log Highlighter');
  assert.equal(manifest.main, undefined);
  assert.equal(manifest.activationEvents, undefined);
  assert.deepEqual(Object.keys(manifest.contributes), ['grammars']);
  assert.equal(manifest.contributes.languages, undefined);
  assert.deepEqual(manifest.contributes.grammars, [
    {
      scopeName: 'text.log.universal.injection',
      path: './syntaxes/log.injection.tmLanguage.json',
      injectTo: ['text.log'],
    },
  ]);
});

test('manifest has no build step or runtime dependencies', () => {
  assert.equal(manifest.scripts.build, undefined);
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.devDependencies['vscode-textmate'] !== undefined, true);
  assert.equal(manifest.devDependencies['vscode-oniguruma'] !== undefined, true);
});
