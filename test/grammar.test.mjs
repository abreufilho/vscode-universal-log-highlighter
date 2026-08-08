import assert from 'node:assert/strict';
import test from 'node:test';

import { createLogGrammar, loadFixture, tokenizeLines } from './helpers/grammar.mjs';

const grammar = await createLogGrammar();

function tokenWithScope(tokenizedLines, fragment, scope) {
  return tokenizedLines
    .flatMap(({ tokens }) => tokens)
    .find((token) => token.text.includes(fragment) && token.scopes.includes(scope));
}

function assertToken(tokenizedLines, fragment, scope) {
  const token = tokenWithScope(tokenizedLines, fragment, scope);
  assert.ok(token, 'Expected ' + JSON.stringify(fragment) + ' to have scope ' + scope);
}

function assertNoScope(tokenizedLines, scopeFragment) {
  const token = tokenizedLines
    .flatMap(({ tokens }) => tokens)
    .find(({ scopes }) => scopes.some((scope) => scope.includes(scopeFragment)));
  assert.equal(
    token,
    undefined,
    'Unexpected scope containing ' + scopeFragment + ': ' + token?.text
  );
}

async function tokenizeFixture(name) {
  return tokenizeLines(grammar, await loadFixture(name));
}

test('highlights Laravel and Monolog structures without owning the Log language', async () => {
  const lines = await tokenizeFixture('laravel.log');

  assertToken(lines, '2026-08-08 10:15:30', 'constant.other.timestamp.log');
  assertToken(lines, 'payments', 'entity.name.namespace.channel.log');
  assertToken(lines, 'ERROR', 'string.regexp.log.severity.error');
  assertToken(lines, '"order_id"', 'support.type.property-name.json.log');
  assertToken(lines, 'SQLSTATE', 'keyword.other.sql.log');
  assertToken(lines, '#0', 'punctuation.definition.stack-frame.log');
  assertToken(lines, 'PaymentException', 'entity.name.type.exception.php.log');
  assertToken(lines, '/var/www/html/app/Actions/Charge.php', 'string.unquoted.path.log');
});

test('highlights Python logging and traceback frames', async () => {
  const lines = await tokenizeFixture('python.log');

  assertToken(lines, 'WARNING', 'markup.deleted.log.severity.warning');
  assertToken(lines, 'api.worker', 'entity.name.namespace.logger.log');
  assertToken(lines, 'Traceback', 'keyword.control.stack-trace.log');
  assertToken(lines, '/srv/app/worker.py', 'string.unquoted.path.log');
  assertToken(lines, '42', 'constant.numeric.line-number.log');
  assertToken(lines, 'ValueError', 'entity.name.type.exception.log');
});

test('highlights Node and Java-style stack frames', async () => {
  const lines = await tokenizeFixture('node.log');

  assertToken(lines, 'TypeError', 'entity.name.type.exception.log');
  assertToken(lines, 'at', 'keyword.control.stack-frame.log');
  assertToken(lines, 'processOrder', 'entity.name.function.stack-frame.log');
  assertToken(lines, '/srv/app/orders.js', 'string.unquoted.path.log');
  assertToken(lines, '18', 'constant.numeric.line-number.log');
  assertToken(lines, '7', 'constant.numeric.column-number.log');
});

test('highlights Flutter and Dart frames', async () => {
  const lines = await tokenizeFixture('flutter.log');

  assertToken(lines, '#0', 'punctuation.definition.stack-frame.log');
  assertToken(lines, 'CheckoutService.pay', 'entity.name.function.stack-frame.log');
  assertToken(lines, 'package:app/checkout.dart', 'string.unquoted.path.log');
  assertToken(lines, '42', 'constant.numeric.line-number.log');
});

test('highlights Android logcat headers', async () => {
  const lines = await tokenizeFixture('android-logcat.log');

  assertToken(lines, '08-08 10:15:30.123', 'constant.other.timestamp.log');
  assertToken(lines, '1234', 'constant.numeric.process-id.log');
  assertToken(lines, '5678', 'constant.numeric.thread-id.log');
  assertToken(lines, 'E', 'string.regexp.log.severity.error');
  assertToken(lines, 'Checkout', 'entity.name.tag.android.log');
});

test('highlights Go timestamps, panic and goroutines', async () => {
  const lines = await tokenizeFixture('go.log');

  assertToken(lines, '2026/08/08 10:15:30', 'constant.other.timestamp.log');
  assertToken(lines, 'panic', 'string.regexp.log.severity.error');
  assertToken(lines, 'goroutine', 'keyword.control.stack-trace.go.log');
  assertToken(lines, '/srv/app/main.go', 'string.unquoted.path.log');
  assertToken(lines, '88', 'constant.numeric.line-number.log');
});

test('highlights shell program tags, ANSI escapes and extended levels', async () => {
  const lines = await tokenizeFixture('shell.log');
  const ansi = tokenizeLines(grammar, ['\u001b[32m[pc-setup] SUCCESS: Installed\u001b[0m']);

  assertToken(lines, 'pc-setup', 'entity.name.tag.program.log');
  assertToken(lines, 'SUCCESS', 'markup.inserted.log.severity.info');
  assertToken(ansi, '\u001b[32m', 'constant.character.escape.ansi.log');
  assertToken(ansi, '\u001b[0m', 'constant.character.escape.ansi.log');
});

test('highlights Docker, Nginx, PostgreSQL and syslog structures', async () => {
  const lines = await tokenizeFixture('infrastructure.log');

  assertToken(lines, 'api-1', 'entity.name.tag.service.log');
  assertToken(lines, '127.0.0.1', 'constant.numeric.ip-address.log');
  assertToken(lines, 'GET', 'keyword.control.http-method.log');
  assertToken(lines, '/api/orders', 'string.unquoted.request-target.log');
  assertToken(lines, 'HTTP/1.1', 'constant.language.http-version.log');
  assertToken(lines, 'status', 'support.type.property-name.log');
  assertToken(lines, '503', 'string.regexp.log.http-status.error');
  assertToken(lines, 'postgres', 'entity.name.tag.program.log');
  assertToken(lines, '321', 'constant.numeric.process-id.log');
});

test('highlights generic key-value data, durations and SQL', async () => {
  const lines = await tokenizeFixture('structured.log');

  assertToken(lines, 'request_id', 'support.type.property-name.log');
  assertToken(lines, 'duration', 'support.type.property-name.log');
  assertToken(lines, '42', 'constant.numeric.duration.log');
  assertToken(lines, 'ms', 'storage.type.unit.duration.log');
  assertToken(lines, 'SELECT', 'keyword.other.sql.log');
  assertToken(lines, 'FROM', 'keyword.other.sql.log');
});

test('avoids partial-word false positives', async () => {
  const lines = await tokenizeFixture('negative.log');

  assertNoScope(lines, 'log.severity');
  assertNoScope(lines, 'http-method.log');
  assertNoScope(lines, 'stack-frame.log');
});
