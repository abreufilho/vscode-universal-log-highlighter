import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import oniguruma from 'vscode-oniguruma';
import textmate from 'vscode-textmate';

const { loadWASM, OnigScanner, OnigString } = oniguruma;
const { INITIAL, Registry, parseRawGrammar } = textmate;

const require = createRequire(import.meta.url);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const injectionPath =
  process.env.UNIVERSAL_LOG_GRAMMAR ??
  path.join(repoRoot, 'syntaxes/log.injection.tmLanguage.json');
const nativeGrammarPath =
  process.env.VSCODE_LOG_GRAMMAR ??
  '/usr/share/code/resources/app/extensions/log/syntaxes/log.tmLanguage.json';

let wasmLoaded;

async function ensureOniguruma() {
  if (!wasmLoaded) {
    wasmLoaded = (async () => {
      const wasmPath = require.resolve('vscode-oniguruma/release/onig.wasm');
      const wasm = await readFile(wasmPath);
      const arrayBuffer = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
      await loadWASM(arrayBuffer);
    })();
  }

  await wasmLoaded;
}

export async function createLogGrammar() {
  await ensureOniguruma();

  const files = new Map([
    ['text.log', nativeGrammarPath],
    ['text.log.universal.injection', injectionPath],
  ]);

  const registry = new Registry({
    onigLib: Promise.resolve({
      createOnigScanner: (sources) => new OnigScanner(sources),
      createOnigString: (source) => new OnigString(source),
    }),
    loadGrammar: async (scopeName) => {
      const filename = files.get(scopeName);
      if (!filename) {
        return null;
      }

      return parseRawGrammar(await readFile(filename, 'utf8'), filename);
    },
    getInjections: (scopeName) =>
      scopeName === 'text.log' ? ['text.log.universal.injection'] : [],
  });

  const grammar = await registry.loadGrammar('text.log');
  if (!grammar) {
    throw new Error('Could not load native Log grammar from ' + nativeGrammarPath);
  }

  return grammar;
}

export function tokenizeLines(grammar, lines) {
  let ruleStack = INITIAL;

  return lines.map((line, lineNumber) => {
    const result = grammar.tokenizeLine(line, ruleStack);
    ruleStack = result.ruleStack;

    return {
      line,
      lineNumber: lineNumber + 1,
      tokens: result.tokens.map((token) => ({
        text: line.slice(token.startIndex, token.endIndex),
        scopes: token.scopes,
      })),
    };
  });
}

export async function loadFixture(name) {
  const filename = path.join(repoRoot, 'test/fixtures', name);
  return (await readFile(filename, 'utf8')).trimEnd().split(/\r?\n/);
}
