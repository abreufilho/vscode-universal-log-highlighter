import * as vscode from 'vscode';
import { LogDocumentView } from './logDocumentView';

class LogDocument implements vscode.CustomDocument {
  constructor(readonly uri: vscode.Uri) {}

  dispose(): void {}
}

export class LogEditorProvider implements vscode.CustomReadonlyEditorProvider<LogDocument> {
  static readonly viewType = 'universal-log-highlighter.viewer';

  constructor(private readonly context: vscode.ExtensionContext) {}

  openCustomDocument(uri: vscode.Uri): LogDocument {
    return new LogDocument(uri);
  }

  resolveCustomEditor(document: LogDocument, panel: vscode.WebviewPanel): void {
    const view = new LogDocumentView(document.uri, this.context.extensionUri, panel);
    panel.onDidDispose(() => view.dispose());
  }

  static register(context: vscode.ExtensionContext): vscode.Disposable {
    return vscode.window.registerCustomEditorProvider(
      LogEditorProvider.viewType,
      new LogEditorProvider(context),
      {
        webviewOptions: { retainContextWhenHidden: false },
        supportsMultipleEditorsPerDocument: false,
      }
    );
  }
}
