import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildOpenApiDocument } from './build-openapi-document';

const OUTPUT = resolve(__dirname, '../../../docs/api/openapi.json');

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, child]) => [key, sortKeys(child)]),
    );
  }
  return value;
}

async function main(): Promise<number> {
  const document = await buildOpenApiDocument();
  const content = `${JSON.stringify(sortKeys(document), null, 2)}\n`;
  if (process.argv.includes('--check')) {
    let current = '';
    try {
      current = readFileSync(OUTPUT, 'utf8');
    } catch {
      current = '';
    }
    if (current !== content) {
      console.error('docs/api/openapi.json desfasado, corre pnpm --filter api openapi:export');
      return 1;
    }
    return 0;
  }
  writeFileSync(OUTPUT, content);
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
