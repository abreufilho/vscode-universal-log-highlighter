import { highlightLine } from '../lib/highlight';
import type { HostMessage, LogPage, ViewerConfig, WebviewMessage } from '../types';

interface PersistedState {
  tailing?: boolean;
  scrollTop?: number;
}

interface VsCodeApi {
  postMessage(message: WebviewMessage): void;
  getState(): PersistedState | undefined;
  setState(state: PersistedState): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

const ROW_HEIGHT = 21;
const OVERSCAN = 20;
const vscode = acquireVsCodeApi();
const persisted = vscode.getState() ?? {};

let page: LogPage | undefined;
let config: ViewerConfig = { compactPaths: true, pathTailSegments: 2 };
let requestId = 0;
let renderFrame = 0;

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`missing element: ${id}`);
  return element as T;
}

const viewport = requireElement<HTMLElement>('viewport');
const rows = requireElement<HTMLElement>('rows');
const runtimeStyles = requireElement<HTMLStyleElement>('runtime-styles');
const status = requireElement<HTMLElement>('status');
const notice = requireElement<HTMLElement>('notice');
const startButton = requireElement<HTMLButtonElement>('start');
const previousButton = requireElement<HTMLButtonElement>('previous');
const nextButton = requireElement<HTMLButtonElement>('next');
const endButton = requireElement<HTMLButtonElement>('end');
const refreshButton = requireElement<HTMLButtonElement>('refresh');
const tailCheckbox = requireElement<HTMLInputElement>('tail');
let spacerHeight = ROW_HEIGHT;
let rowsOffset = 0;

function applyRuntimeLayout(): void {
  runtimeStyles.textContent = `#spacer{height:${spacerHeight}px}#rows{transform:translateY(${rowsOffset}px)}`;
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = value;
  let unit = -1;
  do {
    size /= 1024;
    unit += 1;
  } while (size >= 1024 && unit < units.length - 1);
  return `${size.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : 2)} ${units[unit]}`;
}

function saveState(): void {
  vscode.setState({ tailing: tailCheckbox.checked, scrollTop: viewport.scrollTop });
}

function setLoading(text: string): void {
  status.textContent = text;
  notice.textContent = '';
}

function requestPage(cursor: number, direction: 'forward' | 'backward'): void {
  requestId += 1;
  setLoading('Loading page…');
  vscode.postMessage({ type: 'requestPage', requestId, cursor, direction });
}

function updateControls(): void {
  const current = page;
  startButton.disabled = !current || current.previousCursor === null;
  previousButton.disabled = !current || current.previousCursor === null;
  nextButton.disabled = !current || current.nextCursor === null;
  endButton.disabled = !current || current.nextCursor === null;
  refreshButton.disabled = !current;
}

function pathNode(segment: ReturnType<typeof highlightLine>[number]): HTMLElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `token token-${segment.kind} source-path`;
  button.textContent = segment.text;
  button.title = segment.fullPath ?? segment.text;
  button.addEventListener('click', () => {
    if (!segment.fullPath) return;
    vscode.postMessage({
      type: 'openPath',
      path: segment.fullPath,
      ...(segment.line === undefined ? {} : { line: segment.line }),
      ...(segment.column === undefined ? {} : { column: segment.column }),
    });
  });
  return button;
}

function renderLine(index: number): HTMLElement {
  const source = page?.lines[index];
  const row = document.createElement('div');
  row.className = 'log-row';
  if (!source) return row;

  const offset = document.createElement('span');
  offset.className = 'byte-offset';
  offset.textContent = String(source.startByte);
  offset.title = `Byte offset ${source.startByte}`;

  const content = document.createElement('span');
  content.className = 'log-content';
  if (source.continuedBefore) {
    const continuation = document.createElement('span');
    continuation.className = 'continuation';
    continuation.textContent = '…';
    continuation.title = 'This line started on the previous page';
    content.append(continuation);
  }

  for (const segment of highlightLine(source.text, config)) {
    if (segment.fullPath) {
      content.append(pathNode(segment));
      continue;
    }
    const span = document.createElement('span');
    span.className = `token token-${segment.kind}`;
    span.textContent = segment.text;
    content.append(span);
  }

  if (source.continuedAfter) {
    const continuation = document.createElement('span');
    continuation.className = 'continuation';
    continuation.textContent = '…';
    continuation.title = 'This line continues on the next page';
    content.append(continuation);
  }

  row.append(offset, content);
  return row;
}

function renderVisibleRows(): void {
  renderFrame = 0;
  const count = page?.lines.length ?? 0;
  const visible = Math.ceil(viewport.clientHeight / ROW_HEIGHT);
  const first = Math.max(0, Math.floor(viewport.scrollTop / ROW_HEIGHT) - OVERSCAN);
  const last = Math.min(count, first + visible + OVERSCAN * 2);
  const fragment = document.createDocumentFragment();
  for (let index = first; index < last; index += 1) fragment.append(renderLine(index));

  rowsOffset = first * ROW_HEIGHT;
  applyRuntimeLayout();
  rows.replaceChildren(fragment);
}

function scheduleRender(): void {
  if (renderFrame) return;
  renderFrame = window.requestAnimationFrame(renderVisibleRows);
}

function applyPage(message: Extract<HostMessage, { type: 'page' }>): void {
  page = message.page;
  config = message.config;
  const count = page.lines.length;
  spacerHeight = Math.max(1, count) * ROW_HEIGHT;
  rowsOffset = 0;
  applyRuntimeLayout();
  viewport.scrollTop = 0;
  status.textContent = `${count.toLocaleString()} lines · ${formatBytes(page.startByte)}–${formatBytes(page.endByte)} of ${formatBytes(page.fileSize)}`;
  notice.textContent = '';
  updateControls();
  renderVisibleRows();
  saveState();
}

startButton.addEventListener('click', () => requestPage(0, 'forward'));
previousButton.addEventListener('click', () => {
  if (page?.previousCursor !== null && page?.previousCursor !== undefined) {
    requestPage(page.previousCursor, 'backward');
  }
});
nextButton.addEventListener('click', () => {
  if (page?.nextCursor !== null && page?.nextCursor !== undefined) {
    requestPage(page.nextCursor, 'forward');
  }
});
endButton.addEventListener('click', () => requestPage(Number.MAX_SAFE_INTEGER, 'backward'));
refreshButton.addEventListener('click', () => {
  if (page) requestPage(page.startByte, 'forward');
});
tailCheckbox.addEventListener('change', () => {
  saveState();
  vscode.postMessage({ type: 'setTail', enabled: tailCheckbox.checked });
});
viewport.addEventListener('scroll', () => {
  scheduleRender();
  saveState();
});

window.addEventListener('resize', scheduleRender);
window.addEventListener('message', (event: MessageEvent<HostMessage>) => {
  const message = event.data;
  if (!message) return;

  if (message.type === 'page') {
    applyPage(message);
  } else if (message.type === 'fileChanged') {
    notice.textContent = `File changed · now ${formatBytes(message.fileSize)}`;
  } else if (message.type === 'error') {
    status.textContent = 'Could not load log';
    notice.textContent = message.message;
  }
});

window.addEventListener('load', () => {
  tailCheckbox.checked = persisted.tailing ?? false;
  updateControls();
  vscode.postMessage({ type: 'ready' });
  if (tailCheckbox.checked) vscode.postMessage({ type: 'setTail', enabled: true });
});
