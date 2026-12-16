#!/bin/sh
set -e
DATABASE_URL="$(node dist/cli/print-database-url.js)"
export DATABASE_URL
exec node dist/main.js
