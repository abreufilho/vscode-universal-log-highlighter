#!/usr/bin/env bash
set -euo pipefail

repo_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
cd "$repo_root"

npm ci
npm run build
npm run qa
npm run package
extension_version=$(node --print "require('./package.json').version")
code --install-extension "universal-log-highlighter-${extension_version}.vsix" --force
