export interface CompactPathOptions {
  tailSegments: number;
}

function compactSlashPath(value: string, tailSegments: number): string {
  const prefix = value.startsWith('/') ? '/' : '';
  const segments = value.split('/').filter(Boolean);
  if (segments.length <= tailSegments + 2) return value;

  const first = segments[0]!;
  const tail = segments.slice(-tailSegments).join('/');
  return `${prefix}${first}/.../${tail}`;
}

/** Returns a display-only abbreviation. The source path remains untouched. */
export function compactPath(value: string, options: CompactPathOptions): string {
  const tailSegments = Math.min(6, Math.max(1, Math.trunc(options.tailSegments)));

  if (/^[A-Za-z]:[\\/]/.test(value)) {
    const drive = value.slice(0, 2);
    const segments = value.slice(2).split(/[\\/]/).filter(Boolean);
    if (segments.length <= tailSegments + 1) return value;
    return `${drive}\\...\\${segments.slice(-tailSegments).join('\\')}`;
  }

  if (value.startsWith('package:')) {
    const compacted = compactSlashPath(value.slice('package:'.length), tailSegments);
    return `package:${compacted}`;
  }

  if (value.startsWith('file://')) {
    return `file://${compactSlashPath(value.slice('file://'.length), tailSegments)}`;
  }

  return compactSlashPath(value, tailSegments);
}
