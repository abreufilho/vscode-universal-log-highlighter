# Contributing

## Maintenance Status

This is a personal project. Issues and pull requests are welcome, and I read
them, but I answer when I have time. Treat a fork as a valid outcome rather than
a last resort.

## Local Setup

```bash
npm ci
npm run qa
./install-local.sh
```

The build bundles a small extension host and browser webview. Unit tests cover
bounded page reads, offsets above 2 GiB, UTF-8 boundaries, path compaction and
command routing. Grammar tests also load VS Code's native `text.log` grammar
together with this project's injection grammar and assert emitted scopes.

The default native grammar path is:

```text
/usr/share/code/resources/app/extensions/log/syntaxes/log.tmLanguage.json
```

Set `VSCODE_LOG_GRAMMAR` when testing against another VS Code installation.

## Testing a Change

Add or update all three:

1. a focused repository rule in
   `syntaxes/log.injection.tmLanguage.json`;
2. a representative `test/fixtures/*.log` sample;
3. a positive scope assertion and, where relevant, a negative case.

Run `npm run qa`. Then run `./install-local.sh` and inspect the generated VSIX
when changing the manifest, ignores, viewer or assets.

Commits follow [Conventional Commits](https://www.conventionalcommits.org/).
Explain in the body why the change is needed, not what the diff already shows.

## Scope

The extension adds syntax scopes to VS Code's native Log language and provides a
local, read-only, paged viewer. Editing remains the responsibility of VS Code's
normal text editor. Telemetry, network access and rewriting source logs remain
outside the project scope.
