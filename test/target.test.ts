import assert from 'node:assert/strict';
import test from 'node:test';
import { selectTargetUri } from '../src/lib/target';

test('an explicit Explorer URI wins over active editor state', () => {
  const explicit = { path: '/tmp/explorer.log' };
  const active = { path: '/tmp/active.log' };
  const tab = { uri: { path: '/tmp/custom.log' } };
  assert.equal(selectTargetUri(explicit, active, tab), explicit);
});

test('falls back from the active text editor to the active custom tab', () => {
  const active = { path: '/tmp/active.log' };
  const custom = { path: '/tmp/custom.log' };
  assert.equal(selectTargetUri(undefined, active, { uri: custom }), active);
  assert.equal(selectTargetUri(undefined, undefined, { uri: custom }), custom);
});
