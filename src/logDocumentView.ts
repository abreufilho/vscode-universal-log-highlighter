import * as crypto from 'node:crypto';
import * as path from 'node:path';
import { stat } from 'node:fs/promises';
import * as vscode from 'vscode';
import { readLogPage } from './lib/logPageReader';
import type {
  LogPage,
  OpenPathMessage,
  PageDirection,
  RequestPageMessage,
  ViewerConfig,
} from './types';

const MAX_LINES = 4_000;
const TAIL_INTERVAL_MS = 1_000;

function getNonce(): string {
  return crypto.randomBytes(16).toString('base64');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDirection(value: unknown): value is PageDirection {
  return value === 'forward' || value === 'backward';
}

function isPageRequest(value: unknown): value is RequestPageMessage {
  if (!isRecord(value)) return false;
  return (
    value.type === 'requestPage' &&
    Number.isSafeInteger(value.requestId) &&
    Number(value.requestId) >= 0 &&
    Number.isSafeInteger(value.cursor) &&
    Number(value.cursor) >= 0 &&
    isDirection(value.direction)
  );
}

function isOpenPath(value: unknown): value is OpenPathMessage {
  if (!isRecord(value)) return false;
  return (
    value.type === 'openPath' &&
    typeof value.path === 'string' &&
    value.path.length > 0 &&
    value.path.length < 16_384 &&
    (value.line === undefined || Number.isSafeInteger(value.line)) &&
    (value.column === undefined || Number.isSafeInteger(value.column))
  );
}

export class LogDocumentView {
  private static readonly openViews = new Set<LogDocumentView>();

  static active(): LogDocumentView | undefined {
    for (const view of LogDocumentView.openViews) {
      if (view.panel.active) return view;
    }
    return undefined;
  }

  private readonly disposables: vscode.Disposable[] = [];
  private requestSerial = 0;
  private responseId = 0;
  private lastPage: LogPage | undefined;
  private lastFileSize = -1;
  private tailTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly uri: vscode.Uri,
    private readonly extensionUri: vscode.Uri,
    private readonly panel: vscode.WebviewPanel
  ) {
    this.panel.title = `${path.basename(uri.fsPath)} — Log Viewer`;
    this.panel.webview.options = {
      enableScripts: true,
      enableCommandUris: false,
      localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'dist')],
    };
    this.panel.webview.onDidReceiveMessage(
      (message: unknown) => void this.onMessage(message),
      null,
      this.disposables
    );
    vscode.workspace.onDidChangeConfiguration(
      (event) => {
        if (event.affectsConfiguration('universalLogHighlighter.viewer', this.uri)) {
          void this.reloadCurrentPage();
        }
      },
      null,
      this.disposables
    );
    this.panel.webview.html = this.getHtml();
    LogDocumentView.openViews.add(this);
  }

  async reopenAsText(): Promise<void> {
    await vscode.commands.executeCommand('reopenActiveEditorWith', 'default');
    this.panel.dispose();
  }

  private async onMessage(value: unknown): Promise<void> {
    if (!isRecord(value) || typeof value.type !== 'string') return;

    if (value.type === 'ready') {
      await this.openInitialPage();
      return;
    }

    if (isPageRequest(value)) {
      await this.sendPage(value.requestId, value.cursor, value.direction);
      return;
    }

    if (value.type === 'setTail' && typeof value.enabled === 'boolean') {
      this.setTailing(value.enabled);
      if (value.enabled) await this.sendEndPage();
      return;
    }

    if (isOpenPath(value)) await this.openSourcePath(value);
  }

  private settings(): {
    openAt: 'start' | 'end';
    maxBytes: number;
    viewer: ViewerConfig;
  } {
    const settings = vscode.workspace.getConfiguration(
      'universalLogHighlighter.viewer',
      this.uri
    );
    const pageSizeKB = Math.min(2048, Math.max(64, settings.get('pageSizeKB', 256)));
    const tailSegments = Math.min(
      6,
      Math.max(1, Math.trunc(settings.get('pathTailSegments', 2)))
    );

    return {
      openAt: settings.get<'start' | 'end'>('openAt', 'end'),
      maxBytes: Math.trunc(pageSizeKB) * 1024,
      viewer: {
        compactPaths: settings.get('compactPaths', true),
        pathTailSegments: tailSegments,
      },
    };
  }

  private async openInitialPage(): Promise<void> {
    if (this.uri.scheme !== 'file') {
      this.postError(
        'The optimized viewer needs a filesystem-backed log. Use the top-right button to open this resource as text.'
      );
      return;
    }

    if (this.settings().openAt === 'start') {
      await this.sendPage(this.nextResponseId(), 0, 'forward');
    } else {
      await this.sendEndPage();
    }
  }

  private async sendEndPage(): Promise<void> {
    await this.sendPage(this.nextResponseId(), Number.MAX_SAFE_INTEGER, 'backward');
  }

  private async reloadCurrentPage(): Promise<void> {
    const page = this.lastPage;
    if (!page) return;
    await this.sendPage(this.nextResponseId(), page.startByte, 'forward');
  }

  private async sendPage(
    requestId: number,
    cursor: number,
    direction: PageDirection
  ): Promise<void> {
    if (this.uri.scheme !== 'file') return;
    const serial = ++this.requestSerial;
    const settings = this.settings();

    try {
      const page = await readLogPage(this.uri.fsPath, {
        cursor,
        direction,
        maxBytes: settings.maxBytes,
        maxLines: MAX_LINES,
      });
      if (serial !== this.requestSerial) return;

      this.lastPage = page;
      this.lastFileSize = page.fileSize;
      void this.panel.webview.postMessage({
        type: 'page',
        requestId,
        page,
        config: settings.viewer,
      });
    } catch (error) {
      if (serial !== this.requestSerial) return;
      const reason = error instanceof Error ? error.message : String(error);
      this.postError(`Could not read ${path.basename(this.uri.fsPath)}: ${reason}`, requestId);
    }
  }

  private async openSourcePath(message: OpenPathMessage): Promise<void> {
    const sourceUri = message.path.startsWith('file://')
      ? vscode.Uri.parse(message.path)
      : path.isAbsolute(message.path)
        ? vscode.Uri.file(message.path)
        : undefined;
    if (!sourceUri || sourceUri.scheme !== 'file') {
      void vscode.window.showInformationMessage(`Cannot resolve log path: ${message.path}`);
      return;
    }

    const line = Math.max(0, (message.line ?? 1) - 1);
    const column = Math.max(0, (message.column ?? 1) - 1);
    try {
      const document = await vscode.workspace.openTextDocument(sourceUri);
      await vscode.window.showTextDocument(document, {
        preview: false,
        viewColumn: vscode.ViewColumn.Active,
        selection: new vscode.Range(line, column, line, column),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      void vscode.window.showWarningMessage(`Could not open ${message.path}: ${reason}`);
    }
  }

  private setTailing(enabled: boolean): void {
    if (this.tailTimer) {
      clearInterval(this.tailTimer);
      this.tailTimer = undefined;
    }
    if (!enabled) return;

    this.tailTimer = setInterval(() => void this.refreshTail(), TAIL_INTERVAL_MS);
  }

  private async refreshTail(): Promise<void> {
    if (!this.panel.visible || this.uri.scheme !== 'file') return;
    try {
      const fileSize = (await stat(this.uri.fsPath)).size;
      if (fileSize === this.lastFileSize) return;
      void this.panel.webview.postMessage({ type: 'fileChanged', fileSize });
      await this.sendEndPage();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.postError(`Could not follow ${path.basename(this.uri.fsPath)}: ${reason}`);
    }
  }

  private postError(message: string, requestId?: number): void {
    void this.panel.webview.postMessage({
      type: 'error',
      message,
      ...(requestId === undefined ? {} : { requestId }),
    });
  }

  private nextResponseId(): number {
    this.responseId += 1;
    return this.responseId;
  }

  private webviewUri(...segments: string[]): string {
    return this.panel.webview
      .asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'dist', ...segments))
      .toString();
  }

  private getHtml(): string {
    const nonce = getNonce();
    const source = this.panel.webview.cspSource;
    const csp = [
      "default-src 'none'",
      `script-src 'nonce-${nonce}'`,
      `style-src ${source} 'nonce-${nonce}'`,
      `font-src ${source}`,
    ].join('; ');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp};">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="${this.webviewUri('webview', 'styles.css')}">
  <style id="runtime-styles" nonce="${nonce}"></style>
</head>
<body>
  <header id="toolbar" aria-label="Log navigation">
    <button id="start" type="button" title="First page">|&lt;</button>
    <button id="previous" type="button" title="Previous page">&lt;</button>
    <button id="next" type="button" title="Next page">&gt;</button>
    <button id="end" type="button" title="Latest page">&gt;|</button>
    <button id="refresh" type="button" title="Reload current page">↻</button>
    <label id="tail-label" title="Follow appended log entries">
      <input id="tail" type="checkbox"> Tail
    </label>
    <span id="status" role="status">Loading log…</span>
  </header>
  <div id="notice" role="status"></div>
  <main id="viewport" tabindex="0" aria-label="Log contents">
    <div id="spacer"><div id="rows"></div></div>
  </main>
  <script nonce="${nonce}" src="${this.webviewUri('webview', 'viewer.js')}"></script>
</body>
</html>`;
  }

  dispose(): void {
    LogDocumentView.openViews.delete(this);
    this.setTailing(false);
    this.requestSerial += 1;
    this.disposables.forEach((disposable) => disposable.dispose());
    this.disposables.length = 0;
  }
}
