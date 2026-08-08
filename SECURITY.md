# Security Policy

## Supported Versions

The latest release receives fixes. Older versions do not.

## Reporting a Vulnerability

Report privately through
[GitHub Security Advisories](https://github.com/abreufilho/vscode-universal-log-highlighter/security/advisories/new).
Please do not open a public issue for a vulnerability.

This is a personal project maintained on a best-effort basis. There is no
response time commitment.

## Scope

The extension has no network access, telemetry or runtime package dependencies.
Its optimized viewer reads bounded byte ranges from the explicitly opened local
log, renders text with DOM nodes instead of HTML strings and uses a nonce-based
content security policy. Source-path navigation happens only after a click.

Reports involving catastrophic regular-expression performance, malformed grammar
data that destabilizes the editor, unbounded file reads, unsafe webview content,
unexpected files in the VSIX or path-navigation flaws are in scope.
