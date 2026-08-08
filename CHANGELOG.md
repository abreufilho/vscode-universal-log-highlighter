# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-08-08

First release.

### Added

- Framework-agnostic TextMate injection grammar for VS Code's native Log mode.
- Universal scopes for timestamps, severity, structured fields, HTTP, SQL,
  paths, process metadata and ANSI escapes.
- Format-aware highlighting for Laravel/Monolog, Python/FastAPI, Node,
  Flutter/Dart, Android logcat, Go, shell and common infrastructure logs.
- Deterministic tokenization fixtures and negative cases using the same native
  Log grammar shipped by the installed VS Code.
- Local-only QA and VSIX packaging.
