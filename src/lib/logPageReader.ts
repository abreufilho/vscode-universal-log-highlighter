import { open } from 'node:fs/promises';
import type { FileHandle } from 'node:fs/promises';
import type { LogLine, LogPage, PageDirection } from '../types';

export interface PageRequest {
  cursor: number;
  direction: PageDirection;
  maxBytes: number;
  maxLines: number;
}

const LF = 0x0a;
const CR = 0x0d;

function clampInteger(value: number, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value)) return minimum;
  return Math.min(maximum, Math.max(minimum, value));
}

function utf8Start(buffer: Buffer, index: number): number {
  let aligned = index;
  while (aligned < buffer.length && (buffer[aligned]! & 0xc0) === 0x80) aligned += 1;
  return aligned;
}

function utf8End(buffer: Buffer, end: number): number {
  if (end === 0 || end > buffer.length) return end;

  let lead = end - 1;
  while (lead >= 0 && (buffer[lead]! & 0xc0) === 0x80) lead -= 1;
  if (lead < 0) return 0;

  const first = buffer[lead]!;
  const expected = first < 0x80 ? 1 : first < 0xe0 ? 2 : first < 0xf0 ? 3 : 4;
  return end - lead < expected ? lead : end;
}

function startForLastLines(
  buffer: Buffer,
  start: number,
  end: number,
  maxLines: number
): number {
  let lineBreaks = 0;
  let index = end - 1;

  if (index >= start && buffer[index] === LF) index -= 1;
  for (; index >= start; index -= 1) {
    if (buffer[index] !== LF) continue;
    lineBreaks += 1;
    if (lineBreaks === maxLines) return index + 1;
  }

  return start;
}

function endForFirstLines(
  buffer: Buffer,
  start: number,
  end: number,
  maxLines: number
): number {
  let lineBreaks = 0;
  for (let index = start; index < end; index += 1) {
    if (buffer[index] !== LF) continue;
    lineBreaks += 1;
    if (lineBreaks === maxLines) return index + 1;
  }
  return end;
}

function decodeLines(
  buffer: Buffer,
  startIndex: number,
  endIndex: number,
  absoluteStart: number,
  continuedBefore: boolean,
  continuedAfter: boolean
): LogLine[] {
  const lines: LogLine[] = [];
  let lineStart = startIndex;

  for (let index = startIndex; index <= endIndex; index += 1) {
    const atEnd = index === endIndex;
    if (!atEnd && buffer[index] !== LF) continue;
    if (atEnd && lineStart === endIndex) break;

    let contentEnd = index;
    if (contentEnd > lineStart && buffer[contentEnd - 1] === CR) contentEnd -= 1;

    lines.push({
      text: buffer.toString('utf8', lineStart, contentEnd),
      startByte: absoluteStart + lineStart - startIndex,
      continuedBefore: lines.length === 0 && continuedBefore,
      continuedAfter: atEnd && continuedAfter,
    });
    lineStart = index + 1;
  }

  return lines;
}

async function readInto(handle: FileHandle, start: number, length: number): Promise<Buffer> {
  const buffer = Buffer.allocUnsafe(length);
  const { bytesRead } = await handle.read(buffer, 0, length, start);
  return buffer.subarray(0, bytesRead);
}

/**
 * Reads one bounded page by byte position. It never materializes the full file
 * and deliberately permits a page boundary inside a pathological long line.
 */
export async function readLogPage(filename: string, request: PageRequest): Promise<LogPage> {
  const maxBytes = clampInteger(request.maxBytes, 1, 2 * 1024 * 1024);
  const maxLines = clampInteger(request.maxLines, 1, 10_000);
  const handle = await open(filename, 'r');

  try {
    const stats = await handle.stat();
    const fileSize = stats.size;
    const cursor = clampInteger(request.cursor, 0, fileSize);

    if (fileSize === 0) {
      return {
        lines: [],
        startByte: 0,
        endByte: 0,
        fileSize: 0,
        previousCursor: null,
        nextCursor: null,
      };
    }

    const requestedStart =
      request.direction === 'forward' ? cursor : Math.max(0, cursor - maxBytes);
    const requestedEnd =
      request.direction === 'forward' ? Math.min(fileSize, cursor + maxBytes) : cursor;
    const buffer = await readInto(handle, requestedStart, requestedEnd - requestedStart);

    let startIndex = 0;
    let endIndex = buffer.length;
    if (request.direction === 'forward') {
      endIndex = endForFirstLines(buffer, 0, endIndex, maxLines);
    } else {
      startIndex = startForLastLines(buffer, 0, endIndex, maxLines);
    }

    if (requestedStart + startIndex > 0 && buffer[startIndex - 1] !== LF) {
      startIndex = utf8Start(buffer, startIndex);
    }
    if (requestedStart + endIndex < fileSize && buffer[endIndex - 1] !== LF) {
      endIndex = utf8End(buffer, endIndex);
    }

    // A malformed or split code point must not stall navigation.
    if (endIndex <= startIndex && buffer.length > 0) {
      startIndex = 0;
      endIndex = Math.min(buffer.length, 1);
    }

    const startByte = requestedStart + startIndex;
    const endByte = requestedStart + endIndex;
    const continuedBefore = startByte > 0 && buffer[startIndex - 1] !== LF;
    const continuedAfter = endByte < fileSize && buffer[endIndex - 1] !== LF;

    return {
      lines: decodeLines(
        buffer,
        startIndex,
        endIndex,
        startByte,
        continuedBefore,
        continuedAfter
      ),
      startByte,
      endByte,
      fileSize,
      previousCursor: startByte > 0 ? startByte : null,
      nextCursor: endByte < fileSize ? endByte : null,
    };
  } finally {
    await handle.close();
  }
}
