# Universal Log Highlighter

Make mixed-runtime `.log` files readable without loading multi-gigabyte files
into a text document. The default viewer reads bounded pages, virtualizes their
rows and shortens repetitive paths visually. A top-right action reopens the same
file in VS Code's normal text editor when editing or native TextMate behavior is
needed.

The normal editor keeps the framework-agnostic injection grammar for structured
metadata, framework headers and stack frames. The extension makes no network
request and collects no telemetry.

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
./install-local.sh
```

## Usage

Open a `.log` file to use **Universal Log Viewer** by default. It opens at the
latest page, reads at most 256 KiB per page and renders only the visible rows.
Use the toolbar to move to the first, previous, next or latest page, refresh the
current page, or enable **Tail** for appended entries.

Click the file-code button in the editor title to reopen the file as ordinary
text in the same editor group. In the normal editor, click the preview button to
return to the optimized viewer. **Reopen Editor With...** remains available as
the standard VS Code fallback in either direction.

Long paths such as
`/home/abreufilho/development/project/vendor/laravel/Database/Connection.php`
appear as `/home/.../Database/Connection.php`. Hover to see the complete path or
click it to open the referenced source and line. The source log is never changed.

### Large files

The optimized viewer uses byte offsets instead of building a line index for the
whole file. This keeps opening cost bounded for logs measured in gigabytes. A
pathological line larger than one page is shown as continued fragments so the
viewer always makes progress.

The byte budget, initial page and path presentation are configurable under
**Universal Log Highlighter** settings:

- `viewer.openAt`: start or end;
- `viewer.pageSizeKB`: 64–2048 KiB;
- `viewer.compactPaths`: visual path compaction;
- `viewer.pathTailSegments`: path segments retained after the ellipsis.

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

Colours follow the active VS Code theme in both views. The normal editor
contributes semantic scope names such as `constant.other.timestamp.log`,
`entity.name.namespace.channel.log` and `string.regexp.log.severity.error`;
it does not hard-code foreground or background colours.

## Design

VS Code already owns the `log` language id, the `.log` association and the
`text.log` grammar. Universal Log Highlighter preserves that language and
contributes an `injectTo: ["text.log"]` grammar for normal text editors.

The default desktop viewer uses a read-only custom document model. It performs
positioned filesystem reads, sends only one bounded page to the webview and
keeps only visible rows in the DOM. It does not call `openTextDocument`,
`getText` or `readFile` on the complete log.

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
5. Run `npm run qa` and `./install-local.sh`.

Prefer scopes already understood by themes. Keep expressions anchored to real
format structure whenever a generic word match could create false positives.

## Privacy

Reading and tokenization happen locally inside VS Code. The extension reads only
the log pages requested by its viewer, has no telemetry and makes no network
requests. Clicking a detected absolute path opens that local source file only
after the user action.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and checks.
Participation follows the [Code of Conduct](CODE_OF_CONDUCT.md). Report
vulnerabilities through the process in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © [Antonio Abreu Filho](https://abreufilho.com.br)
