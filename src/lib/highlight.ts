import { compactPath } from './pathCompaction';

export type TokenKind =
  | 'plain'
  | 'timestamp'
  | 'channel'
  | 'error'
  | 'warning'
  | 'info'
  | 'debug'
  | 'trace'
  | 'stack'
  | 'path'
  | 'exception'
  | 'method'
  | 'sql'
  | 'key'
  | 'number';

export interface HighlightSegment {
  text: string;
  kind: TokenKind;
  fullPath?: string;
  line?: number;
  column?: number;
}

interface Candidate {
  start: number;
  end: number;
  priority: number;
  kind: Exclude<TokenKind, 'plain'>;
  fullPath?: string;
  line?: number;
  column?: number;
}

interface Rule {
  kind: Exclude<TokenKind, 'plain' | 'path'>;
  priority: number;
  pattern: RegExp;
}

const PATH_PATTERN =
  /(?:file:\/\/(?:[A-Za-z0-9_.@+~-]+\/)+[A-Za-z0-9_.@+~-]+|package:(?:[A-Za-z0-9_.@+~-]+\/)+[A-Za-z0-9_.@+~-]+|[A-Za-z]:[\\/](?:[A-Za-z0-9_.@+~-]+[\\/])+[A-Za-z0-9_.@+~-]+|\/(?:[A-Za-z0-9_.@+~-]+\/)+[A-Za-z0-9_.@+~-]+)/g;

const RULES: Rule[] = [
  {
    kind: 'timestamp',
    priority: 90,
    pattern:
      /(?<!\d)\d{4}[-/]\d{2}[-/]\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|\s?(?:UTC|[+-]\d{2}:?\d{2}))?/g,
  },
  {
    kind: 'timestamp',
    priority: 90,
    pattern: /(?<!\d)\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d{3})?/g,
  },
  {
    kind: 'error',
    priority: 80,
    pattern: /\b(?:EMERGENCY|FATAL|PANIC|ALERT|CRITICAL|ERROR|ERR|FAILURE|FAIL|SEVERE)\b/gi,
  },
  { kind: 'warning', priority: 80, pattern: /\b(?:WARNING|WARN|NOTICE)\b/gi },
  { kind: 'info', priority: 80, pattern: /\b(?:SUCCESS|INFO|INFORMATION|HINT|OK)\b/gi },
  { kind: 'debug', priority: 80, pattern: /\b(?:DEBUG|DBG)\b/gi },
  { kind: 'trace', priority: 80, pattern: /\b(?:TRACE|VERBOSE|VRB)\b/gi },
  { kind: 'stack', priority: 75, pattern: /^\s*(?:#\d+|at|File|goroutine)\b/g },
  {
    kind: 'exception',
    priority: 70,
    pattern: /\b(?:[A-Z][A-Za-z0-9_.\\]*(?:Exception|Error|Failure)|Panic)\b/g,
  },
  {
    kind: 'method',
    priority: 65,
    pattern: /\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|CONNECT|TRACE)(?=\s+\S+)/gi,
  },
  {
    kind: 'sql',
    priority: 60,
    pattern:
      /\b(?:SELECT|INSERT|UPDATE|DELETE|UPSERT|MERGE|FROM|JOIN|WHERE|GROUP\s+BY|ORDER\s+BY|HAVING|LIMIT|VALUES|SET|BEGIN|COMMIT|ROLLBACK|SQLSTATE)\b/gi,
  },
  {
    kind: 'channel',
    priority: 55,
    pattern:
      /\b[A-Za-z_][A-Za-z0-9_.-]*(?=\.(?:TRACE|DEBUG|INFO|NOTICE|SUCCESS|WARNING|WARN|ERROR|CRITICAL|ALERT|EMERGENCY|FATAL|PANIC)\b)/gi,
  },
  { kind: 'key', priority: 50, pattern: /"(?:\\.|[^"\\])*"(?=\s*:)/g },
  { kind: 'key', priority: 50, pattern: /\b[A-Za-z_][A-Za-z0-9_.-]*(?=\s*=)/g },
  { kind: 'number', priority: 40, pattern: /(?<=[:(])\d+(?=[:)\]])/g },
];

function pathCandidates(line: string): Candidate[] {
  const candidates: Candidate[] = [];
  for (const match of line.matchAll(PATH_PATTERN)) {
    if (match.index === undefined) continue;
    const fullPath = match[0];
    const location = line
      .slice(match.index + fullPath.length)
      .match(/^(?::(\d+)(?::(\d+))?|\((\d+)\))/);
    const lineNumber = Number(location?.[1] ?? location?.[3]);
    const column = Number(location?.[2]);
    candidates.push({
      start: match.index,
      end: match.index + fullPath.length,
      priority: 100,
      kind: 'path',
      fullPath,
      ...(Number.isSafeInteger(lineNumber) ? { line: lineNumber } : {}),
      ...(Number.isSafeInteger(column) ? { column } : {}),
    });
  }
  return candidates;
}

function candidatesFor(line: string): Candidate[] {
  const candidates = pathCandidates(line);
  for (const rule of RULES) {
    for (const match of line.matchAll(rule.pattern)) {
      if (match.index === undefined || match[0].length === 0) continue;
      candidates.push({
        start: match.index,
        end: match.index + match[0].length,
        priority: rule.priority,
        kind: rule.kind,
      });
    }
  }
  return candidates.sort(
    (left, right) => left.start - right.start || right.priority - left.priority
  );
}

export function highlightLine(
  line: string,
  options: { compactPaths: boolean; pathTailSegments: number }
): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const candidate of candidatesFor(line)) {
    if (candidate.start < cursor) continue;
    if (candidate.start > cursor) {
      segments.push({ text: line.slice(cursor, candidate.start), kind: 'plain' });
    }

    const original = line.slice(candidate.start, candidate.end);
    segments.push({
      text:
        candidate.kind === 'path' && options.compactPaths
          ? compactPath(original, { tailSegments: options.pathTailSegments })
          : original,
      kind: candidate.kind,
      ...(candidate.fullPath ? { fullPath: candidate.fullPath } : {}),
      ...(candidate.line === undefined ? {} : { line: candidate.line }),
      ...(candidate.column === undefined ? {} : { column: candidate.column }),
    });
    cursor = candidate.end;
  }

  if (cursor < line.length || segments.length === 0) {
    segments.push({ text: line.slice(cursor), kind: 'plain' });
  }
  return segments;
}
