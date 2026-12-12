#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
cp -r index.html manifest.webmanifest sw.js css js icons dist/
echo "dist/ 內容："
find dist -type f | sort
