# Universal Log Highlighter

Make mixed-runtime `.log` files readable without replacing VS Code's built-in
Log language. The extension injects focused TextMate scopes for structured
metadata, framework headers and stack frames while leaving unmatched text to the
native grammar.

It has no extension host, makes no network request and collects no telemetry.

![Universal Log Highlighter colouring timestamps, severity levels, structured data and stack traces](assets/preview.png)

## Requirements

VS Code 1.125 or later.

## Installation

Download the `.vsix` from the
[latest release](https://github.com/abreufilho/vscode-universal-log-highlighter/releases/latest)
and install it:

```bash
code --install-extension universal-log-highlighter-<version>.vsix
```

To install a package built locally:

```bash
npm ci
npm run package
code --install-extension universal-log-highlighter-<version>.vsix
```

## Usage

Open a `.log` file. VS Code already assigns the **Log** language mode, and this
extension enriches that mode automatically. For files with another extension,
run **Change Language Mode** and choose **Log**.

## What It Highlights

| Family            | Recognised structures                                                       |
| ----------------- | --------------------------------------------------------------------------- |
| Universal         | ISO, RFC 3339, syslog and runtime timestamps; severity levels; ANSI escapes |
| Structured        | JSON keys, `key=value`, booleans, durations, IP addresses and PID/TID       |
| Laravel / Monolog | channel and severity headers, SQLSTATE, PHP exceptions and `#N` frames      |
| Python / FastAPI  | logger headers, tracebacks and `File "...", line N` frames                  |
| Node              | JavaScript errors and `at function (file:line:column)` frames               |
| Flutter / Dart    | exception types, `#N` frames and `package:` locations                       |
| Android           | logcat timestamps, PID, TID, one-letter severity and tags                   |
| Go                | runtime timestamps, panic markers, goroutines and source locations          |
| Shell             | `[program] LEVEL:` prefixes, including the pc-setup format                  |
| Infrastructure    | Docker Compose prefixes, Nginx requests, PostgreSQL and syslog              |
| HTTP / SQL        | methods, request targets, protocol versions, status fields and SQL keywords |

Colours come from the active VS Code theme. The extension contributes semantic
scope names such as `constant.other.timestamp.log`,
`entity.name.namespace.channel.log` and `string.regexp.log.severity.error`;
it does not hard-code foreground or background colours.

## Design

VS Code already owns the `log` language id, the `.log` association and the
`text.log` grammar. Universal Log Highlighter contributes only an
`injectTo: ["text.log"]` grammar. It therefore preserves the native language
mode and also works in desktop and web extension hosts without executable code.

TextMate tokenization is line-based. This project highlights individual headers,
fields and frames; it does not parse, group, filter or correlate multi-line log
events.

## Adding a Format

1. Add a small rule under `repository` in
   `syntaxes/log.injection.tmLanguage.json`.
2. Reuse the universal `#timestamps`, `#levels`, `#paths`, `#http` and
   `#structured-data` includes instead of copying their expressions.
3. Add a representative fixture under `test/fixtures/`.
4. Assert the emitted scopes in `test/grammar.test.mjs`, including a relevant
   negative case.
5. Run `npm run qa` and `npm run package`.

Prefer scopes already understood by themes. Keep expressions anchored to real
format structure whenever a generic word match could create false positives.

## Privacy

Tokenization happens locally inside VS Code. The extension has no executable
entry point, settings, telemetry or network access.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and checks.
Participation follows the [Code of Conduct](CODE_OF_CONDUCT.md). Report
vulnerabilities through the process in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © [Antonio Abreu Filho](https://abreufilho.com.br)
