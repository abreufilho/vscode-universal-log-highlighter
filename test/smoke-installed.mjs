import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const installedRoot = process.env.INSTALLED_EXTENSION_DIR;
if (!installedRoot) {
  throw new Error(
    'Set INSTALLED_EXTENSION_DIR to the extension directory installed by VS Code.'
  );
}

const manifestPath = path.join(installedRoot, 'package.json');
const injectionPath = path.join(installedRoot, 'syntaxes/log.injection.tmLanguage.json');
const extensionPath = path.join(installedRoot, 'extension.js');
const viewerPath = path.join(installedRoot, 'dist/webview/viewer.js');
const stylesPath = path.join(installedRoot, 'dist/webview/styles.css');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

assert.equal(manifest.name, 'universal-log-highlighter');
assert.equal(manifest.version, '1.1.0');
assert.equal(manifest.main, './extension.js');
assert.equal(manifest.contributes.languages, undefined);
assert.equal(manifest.contributes.customEditors[0].priority, 'default');
assert.deepEqual(manifest.contributes.grammars[0].injectTo, ['text.log']);
assert.ok((await readFile(extensionPath)).length > 0);
assert.ok((await readFile(viewerPath)).length > 0);
assert.ok((await readFile(stylesPath)).length > 0);

process.env.UNIVERSAL_LOG_GRAMMAR = injectionPath;
const { createLogGrammar, tokenizeLines } = await import('./helpers/grammar.mjs');
const grammar = await createLogGrammar();
const tokenized = tokenizeLines(grammar, [
  '[2026-08-08 10:15:30] payments.ERROR: Charge failed',
  '2026-08-08 10:15:31,125 [WARNING] api.worker: Retry scheduled',
  '    at processOrder (/srv/app/orders.js:18:7)',
  '08-08 10:15:32.123  1234  5678 E Checkout: Payment failed',
]);
const scopes = tokenized.flatMap(({ tokens }) => tokens.flatMap(({ scopes }) => scopes));

for (const expected of [
  'entity.name.namespace.channel.log',
  'markup.deleted.log.severity.warning',
  'constant.numeric.line-number.log',
  'entity.name.tag.android.log',
]) {
  assert.ok(scopes.includes(expected), 'Installed grammar did not emit ' + expected);
}

process.stdout.write(
  'Installed VSIX contains the viewer and its grammar emitted all smoke scopes.\n'
);
