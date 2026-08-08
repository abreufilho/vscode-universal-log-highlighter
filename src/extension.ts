import * as vscode from 'vscode';
import { LogEditorProvider } from './logEditor';
import { LogDocumentView } from './logDocumentView';
import { selectTargetUri } from './lib/target';

function activeTabUri(): vscode.Uri | undefined {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input as
    { uri?: vscode.Uri } | undefined;
  return input?.uri;
}

async function openViewer(explicitUri: vscode.Uri | undefined): Promise<void> {
  const tabUri = activeTabUri();
  const uri = selectTargetUri(
    explicitUri,
    vscode.window.activeTextEditor?.document.uri,
    tabUri ? { uri: tabUri } : undefined
  );
  if (!uri || !uri.path.toLowerCase().endsWith('.log')) return;

  if (vscode.window.activeTextEditor?.document.uri.toString() === uri.toString()) {
    await vscode.commands.executeCommand('reopenActiveEditorWith', LogEditorProvider.viewType);
    return;
  }

  await vscode.commands.executeCommand(
    'vscode.openWith',
    uri,
    LogEditorProvider.viewType,
    vscode.ViewColumn.Active
  );
}

async function openAsText(): Promise<void> {
  const active = LogDocumentView.active();
  if (active) {
    await active.reopenAsText();
  } else {
    await vscode.commands.executeCommand('reopenActiveEditorWith', 'default');
  }
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    LogEditorProvider.register(context),
    vscode.commands.registerCommand('universalLogHighlighter.openViewer', (uri?: vscode.Uri) =>
      openViewer(uri)
    ),
    vscode.commands.registerCommand('universalLogHighlighter.openAsText', openAsText)
  );
}

export function deactivate(): void {}
