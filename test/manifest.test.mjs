import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(await readFile(path.join(repoRoot, 'package.json'), 'utf8'));

test('manifest keeps the native Log injection while making the optimized viewer default', () => {
  assert.equal(manifest.name, 'universal-log-highlighter');
  assert.equal(manifest.displayName, 'Universal Log Highlighter');
  assert.equal(manifest.version, '1.1.0');
  assert.equal(manifest.main, './extension.js');
  assert.equal(manifest.contributes.languages, undefined);
  assert.deepEqual(manifest.contributes.customEditors, [
    {
      viewType: 'universal-log-highlighter.viewer',
      displayName: 'Universal Log Viewer',
      selector: [{ filenamePattern: '*.log' }],
      priority: 'default',
    },
  ]);
  assert.deepEqual(manifest.contributes.grammars, [
    {
      scopeName: 'text.log.universal.injection',
      path: './syntaxes/log.injection.tmLanguage.json',
      injectTo: ['text.log'],
    },
  ]);
});

test('manifest exposes symmetric viewer and text-editor title actions', () => {
  const commands = new Map(
    manifest.contributes.commands.map((command) => [command.command, command])
  );
  assert.equal(commands.get('universalLogHighlighter.openViewer').icon, '$(open-preview)');
  assert.equal(commands.get('universalLogHighlighter.openAsText').icon, '$(file-code)');

  assert.ok(
    manifest.contributes.menus['editor/title'].some(
      (item) =>
        item.command === 'universalLogHighlighter.openAsText' &&
        item.when === "activeCustomEditorId == 'universal-log-highlighter.viewer'" &&
        item.group === 'navigation'
    )
  );
  assert.ok(
    manifest.contributes.menus['editor/title'].some(
      (item) =>
        item.command === 'universalLogHighlighter.openViewer' &&
        item.when.includes('editorLangId == log')
    )
  );
});

test('manifest builds a runtime without runtime package dependencies', () => {
  assert.equal(manifest.scripts.build, 'node scripts/build.mjs');
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.devDependencies['vscode-textmate'] !== undefined, true);
  assert.equal(manifest.devDependencies['vscode-oniguruma'] !== undefined, true);
});
