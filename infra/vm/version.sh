#!/usr/bin/env bash
# Writes the version the page shows. Run after every update, even one that leaves the servers alone.
set -euo pipefail
cd /opt/mars/app
file=/etc/mars/public/version.json
node tools/version.js --release >$file.new
chmod 644 $file.new
mv $file.new $file
