import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { listBlocks, normalizeEol, replaceBlock } from './blocks.mjs';
import { renderCoverage, renderEndpoints, renderEr, renderProgress } from './generators.mjs';
import { fetchIssues, readJsonOrNull, readTextOrNull } from './sources.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

export const defaultGenerators = (root = ROOT) => ({
  progress: { render: async () => renderProgress(await fetchIssues()), checked: false },
  coverage: {
    render: async () =>
      renderCoverage({
        api: await readJsonOrNull(resolve(root, 'apps/api/coverage/coverage-summary.json')),
        web: await readJsonOrNull(resolve(root, 'apps/web/coverage/coverage-summary.json')),
      }),
  },
  endpoints: {
    render: async () =>
      renderEndpoints(await readJsonOrNull(resolve(root, 'apps/api/openapi.json'))),
  },
  er: {
    render: async () =>
      renderEr(await readTextOrNull(resolve(root, 'apps/api/prisma/schema.prisma'))),
  },
});

/**
 * generators: { [block]: { render: () => string | Promise<string>, checked?: boolean } }
 * `checked: false` blocks are rewritten by --write but ignored by --check.
 */
export async function run({
  argv,
  generators = {},
  readme = {
    read: () => readFile(resolve(ROOT, 'README.md'), 'utf8'),
    write: (text) => writeFile(resolve(ROOT, 'README.md'), text),
  },
  log = console.log,
}) {
  const write = argv.includes('--write');
  const check = argv.includes('--check');
  if (write === check) {
    log('Uso: readme-sync (--write | --check) [--only <bloque,...>]');
    return 2;
  }
  const onlyIndex = argv.indexOf('--only');
  const only = onlyIndex >= 0 ? (argv[onlyIndex + 1] ?? '').split(',').filter(Boolean) : null;

  const original = normalizeEol(await readme.read());
  const present = listBlocks(original);
  const names = Object.keys(generators).filter((name) => !only || only.includes(name));
  for (const name of only ?? []) {
    if (!(name in generators)) throw new Error(`gen:${name}: no hay generador con ese nombre`);
  }
  const missing = names.filter((name) => !present.includes(name));
  if (missing.length > 0) {
    log(`Faltan bloques en README.md: ${missing.map((name) => `gen:${name}`).join(', ')}`);
    return 1;
  }

  let next = original;
  const stale = [];
  for (const name of names) {
    const { render, checked = true } = generators[name];
    if (check && !checked) continue;
    const updated = replaceBlock(next, name, await render());
    if (updated !== next && checked) stale.push(name);
    next = updated;
  }

  if (check) {
    if (stale.length === 0) return 0;
    log(
      `README.md desfasado en: ${stale.map((name) => `gen:${name}`).join(', ')}. Corre "pnpm readme:sync".`,
    );
    return 1;
  }
  if (next !== original) await readme.write(next);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await run({
    argv: process.argv.slice(2),
    generators: defaultGenerators(),
  }).catch((error) => {
    console.error(error.message);
    return 1;
  });
}
