#!/bin/sh
set -e
DATABASE_URL="$(node dist/cli/print-database-url.js)"
export DATABASE_URL
node_modules/.bin/prisma migrate deploy
node dist/cli/seed.js
exec node dist/main.js
