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

The extension is declarative: it has no executable entry point, network access,
settings, telemetry or runtime dependencies. VS Code passes log text directly to
its TextMate tokenizer.

Reports involving catastrophic regular-expression performance, malformed grammar
data that destabilizes the editor, unexpected files in the VSIX, or a future
change that adds executable behavior are in scope.
