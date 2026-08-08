# Contributing

## Maintenance Status

This is a personal project. Issues and pull requests are welcome, and I read
them, but I answer when I have time. Treat a fork as a valid outcome rather than
a last resort.

## Local Setup

```bash
npm ci
npm run qa
npm run package
```

There is no build step or executable extension host. The tests load VS Code's
native `text.log` grammar together with this project's injection grammar,
tokenize every fixture and assert the resulting scopes.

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

Run `npm run qa`. Then run `npm run package` and inspect the generated VSIX
when changing the manifest, ignores or assets.

Commits follow [Conventional Commits](https://www.conventionalcommits.org/).
Explain in the body why the change is needed, not what the diff already shows.

## Scope

The extension adds syntax scopes to VS Code's native Log language. A log viewer,
event parser, filtering interface, telemetry or network access falls outside
this project's declarative scope.
