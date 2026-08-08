import assert from 'node:assert/strict';
import test from 'node:test';
import { highlightLine } from '../src/lib/highlight';
import { compactPath } from '../src/lib/pathCompaction';

test('compacts Unix and Windows paths without changing their useful tail', () => {
  assert.equal(
    compactPath(
      '/home/abreufilho/development/shud/app/vendor/laravel/Database/Connection.php',
      { tailSegments: 2 }
    ),
    '/home/.../Database/Connection.php'
  );
  assert.equal(
    compactPath('C:\\Users\\antonio\\project\\src\\Database\\Connection.php', {
      tailSegments: 2,
    }),
    'C:\\...\\Database\\Connection.php'
  );
});

test('highlighting stores the complete navigation target behind compact display text', () => {
  const raw =
    '#0 /home/abreufilho/development/shud/app/vendor/laravel/Database/Connection.php(776): Illuminate\\Database\\Connection->run()';
  const segments = highlightLine(raw, { compactPaths: true, pathTailSegments: 2 });
  const path = segments.find((segment) => segment.kind === 'path');

  assert.equal(path?.text, '/home/.../Database/Connection.php');
  assert.equal(
    path?.fullPath,
    '/home/abreufilho/development/shud/app/vendor/laravel/Database/Connection.php'
  );
  assert.equal(path?.line, 776);
  assert.equal(raw.includes(path?.fullPath ?? ''), true);
});

test('path compaction can be disabled while navigation metadata remains available', () => {
  const full = '/srv/company/application/src/jobs/worker.ts';
  const [path] = highlightLine(`at run (${full}:18:7)`, {
    compactPaths: false,
    pathTailSegments: 2,
  }).filter((segment) => segment.kind === 'path');

  assert.equal(path?.text, full);
  assert.equal(path?.fullPath, full);
  assert.equal(path?.line, 18);
  assert.equal(path?.column, 7);
});
