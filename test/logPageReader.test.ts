import assert from 'node:assert/strict';
import { mkdtemp, open, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { readLogPage } from '../src/lib/logPageReader';

async function withTempFile(
  contents: string,
  run: (filename: string) => Promise<void>
): Promise<void> {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'log-viewer-test-'));
  const filename = path.join(directory, 'sample.log');
  try {
    await writeFile(filename, contents);
    await run(filename);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('reads bounded forward and backward pages with stable cursors', async () => {
  await withTempFile('one\ntwo\nthree\nfour\n', async (filename) => {
    const first = await readLogPage(filename, {
      cursor: 0,
      direction: 'forward',
      maxBytes: 64,
      maxLines: 2,
    });
    assert.deepEqual(
      first.lines.map((line) => line.text),
      ['one', 'two']
    );
    assert.equal(first.startByte, 0);
    assert.equal(first.nextCursor, 8);

    const next = await readLogPage(filename, {
      cursor: first.nextCursor!,
      direction: 'forward',
      maxBytes: 64,
      maxLines: 2,
    });
    assert.deepEqual(
      next.lines.map((line) => line.text),
      ['three', 'four']
    );

    const previous = await readLogPage(filename, {
      cursor: next.startByte,
      direction: 'backward',
      maxBytes: 64,
      maxLines: 2,
    });
    assert.deepEqual(
      previous.lines.map((line) => line.text),
      ['one', 'two']
    );
  });
});

test('normalizes CRLF and does not emit a phantom line after a trailing newline', async () => {
  await withTempFile('first\r\nsecond\r\n', async (filename) => {
    const page = await readLogPage(filename, {
      cursor: 0,
      direction: 'forward',
      maxBytes: 64,
      maxLines: 10,
    });
    assert.deepEqual(
      page.lines.map((line) => line.text),
      ['first', 'second']
    );
  });
});

test('keeps navigation moving across a multibyte character and an oversized line', async () => {
  await withTempFile(`start🙂${'x'.repeat(80)}\nend`, async (filename) => {
    const page = await readLogPage(filename, {
      cursor: 0,
      direction: 'forward',
      maxBytes: 8,
      maxLines: 10,
    });
    assert.equal(page.endByte > page.startByte, true);
    assert.equal(page.lines[0]?.text.includes('�'), false);
    assert.equal(page.lines[0]?.continuedAfter, true);

    const next = await readLogPage(filename, {
      cursor: page.endByte,
      direction: 'forward',
      maxBytes: 16,
      maxLines: 10,
    });
    assert.equal(next.endByte > page.endByte, true);
    assert.equal(next.lines[0]?.continuedBefore, true);
  });
});

test('reads near an offset above 2 GiB without allocating the skipped file range', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'log-viewer-sparse-test-'));
  const filename = path.join(directory, 'large.log');
  const offset = 2 * 1024 * 1024 * 1024 + 123;
  const handle = await open(filename, 'w+');
  try {
    await handle.truncate(offset);
    await handle.write(Buffer.from('tail-one\ntail-two\n'), 0, 18, offset - 18);
  } finally {
    await handle.close();
  }

  try {
    const page = await readLogPage(filename, {
      cursor: Number.MAX_SAFE_INTEGER,
      direction: 'backward',
      maxBytes: 18,
      maxLines: 10,
    });
    assert.equal(page.fileSize, offset);
    assert.deepEqual(
      page.lines.slice(-2).map((line) => line.text),
      ['tail-one', 'tail-two']
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('handles an empty file', async () => {
  await withTempFile('', async (filename) => {
    const page = await readLogPage(filename, {
      cursor: 0,
      direction: 'forward',
      maxBytes: 64,
      maxLines: 10,
    });
    assert.deepEqual(page.lines, []);
    assert.equal(page.previousCursor, null);
    assert.equal(page.nextCursor, null);
  });
});
