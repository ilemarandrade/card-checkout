import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { defaultGenerators, prettierMarkdown, run } from '../src/cli.mjs';
import { PLACEHOLDER } from '../src/generators.mjs';

function setup(initial, generators) {
  const state = { text: initial, logs: [], writes: 0 };
  const options = {
    generators,
    readme: {
      read: async () => state.text,
      write: async (text) => {
        state.text = text;
        state.writes += 1;
      },
    },
    log: (line) => state.logs.push(line),
  };
  return { state, options };
}

const doc =
  '<!-- gen:er -->\n\nold\n\n<!-- /gen:er -->\n<!-- gen:progress -->\n\nold\n\n<!-- /gen:progress -->\n';
const gens = {
  er: { render: () => 'new er' },
  progress: { render: async () => 'new progress', checked: false },
};

test('--write rewrites every generated block and is idempotent', async () => {
  const { state, options } = setup(doc, gens);
  assert.equal(await run({ ...options, argv: ['--write'] }), 0);
  assert.match(state.text, /new er/);
  assert.match(state.text, /new progress/);
  assert.equal(await run({ ...options, argv: ['--write'] }), 0);
  assert.equal(state.writes, 1);
});

test('--check fails naming the stale blocks and never prints their content', async () => {
  const { state, options } = setup(doc, gens);
  assert.equal(await run({ ...options, argv: ['--check'] }), 1);
  assert.match(state.logs.join('\n'), /gen:er/);
  assert.doesNotMatch(state.logs.join('\n'), /new er/);
});

test('--check ignores blocks marked checked: false', async () => {
  const { options } = setup(doc.replace('old\n\n<!-- /gen:er', 'new er\n\n<!-- /gen:er'), gens);
  assert.equal(await run({ ...options, argv: ['--check'] }), 0);
});

test('--check passes with CRLF line endings', async () => {
  const synced = '<!-- gen:er -->\n\nnew er\n\n<!-- /gen:er -->\n'.replace(/\n/g, '\r\n');
  const { options } = setup(synced, { er: { render: () => 'new er' } });
  assert.equal(await run({ ...options, argv: ['--check'] }), 0);
});

test('--only limits the blocks that are processed', async () => {
  const { state, options } = setup(doc, gens);
  assert.equal(await run({ ...options, argv: ['--write', '--only', 'er'] }), 0);
  assert.match(state.text, /new er/);
  assert.match(state.text, /old\n\n<!-- \/gen:progress/);
});

test('--only with an unknown block throws', async () => {
  const { options } = setup(doc, gens);
  await assert.rejects(run({ ...options, argv: ['--write', '--only', 'nope'] }), /gen:nope/);
});

test('fails when a generator has no block in the README', async () => {
  const { state, options } = setup('# no blocks\n', gens);
  assert.equal(await run({ ...options, argv: ['--check'] }), 1);
  assert.match(state.logs.join('\n'), /Faltan bloques.*gen:er/);
});

test('requires exactly one of --write or --check', async () => {
  const { options } = setup(doc, gens);
  assert.equal(await run({ ...options, argv: [] }), 2);
  assert.equal(await run({ ...options, argv: ['--write', '--check'] }), 2);
});

test('--check passes for a README without markers and no generators', async () => {
  const { options } = setup('# plain\n', {});
  assert.equal(await run({ ...options, argv: ['--check'] }), 0);
});

test('defaultGenerators render placeholders when the sources do not exist yet', async () => {
  const root = await mkdtemp(join(tmpdir(), 'readme-sync-'));
  const generators = defaultGenerators(root);
  assert.equal(generators.progress.checked, false);
  assert.match(await generators.coverage.render(), new RegExp(PLACEHOLDER));
  assert.equal(await generators.endpoints.render(), PLACEHOLDER);
  assert.equal(await generators.er.render(), PLACEHOLDER);
});

test('defaultGenerators read the api sources when they exist', async () => {
  const root = await mkdtemp(join(tmpdir(), 'readme-sync-'));
  await mkdir(join(root, 'apps/api/prisma'), { recursive: true });
  await mkdir(join(root, 'docs/api'), { recursive: true });
  await writeFile(
    join(root, 'docs/api/openapi.json'),
    JSON.stringify({ paths: { '/api/health': { get: { summary: 'Salud' } } } }),
  );
  await writeFile(join(root, 'apps/api/prisma/schema.prisma'), 'model A {\n  id String @id\n}\n');
  const generators = defaultGenerators(root);
  assert.match(await generators.endpoints.render(), /\/api\/health/);
  assert.match(await generators.er.render(), /\| Columna \| Tipo \|/);
});

test('--check does not render unchecked generators', async () => {
  let rendered = false;
  const { options } = setup('<!-- gen:progress -->\nx\n<!-- /gen:progress -->\n', {
    progress: {
      render: () => {
        rendered = true;
        return 'y';
      },
      checked: false,
    },
  });
  assert.equal(await run({ ...options, argv: ['--check'] }), 0);
  assert.equal(rendered, false);
});

test('--check fails naming the missing required sections', async () => {
  const { state, options } = setup('## Seguridad\n', {});
  assert.equal(
    await run({ ...options, argv: ['--check'], requiredSections: ['Seguridad', 'Swagger'] }),
    1,
  );
  assert.match(state.logs.join('\n'), /Faltan secciones.*Swagger/);
  assert.doesNotMatch(state.logs.join('\n'), /Seguridad/);
});

test('prettierMarkdown aligns tables like the repository formatter', async () => {
  const out = await prettierMarkdown('| a | b |\n| --- | --- |\n| longer cell | x |\n');
  assert.match(out, /\| a {11}\| b {3}\|/);
});

test('run formats rendered blocks with the injected formatter', async () => {
  const { state, options } = setup('<!-- gen:er -->\n<!-- /gen:er -->\n', {
    er: { render: () => 'x' },
  });
  await run({ ...options, argv: ['--write'], format: async (text) => `[${text}]` });
  assert.match(state.text, /\[x\]/);
});

const conflictDoc = (inside, outside = false) =>
  [
    ...(outside
      ? ['<<<<<<< HEAD', 'narr-ours', '=======', 'narr-theirs', '>>>>>>> origin/qa']
      : []),
    '<!-- gen:coverage -->',
    ...(inside ? ['<<<<<<< HEAD', 'ours', '=======', 'theirs', '>>>>>>> origin/qa'] : ['cov']),
    '<!-- /gen:coverage -->',
    '',
  ].join('\n');

test('--resolve fixes conflicts inside blocks and writes once', async () => {
  const { state, options } = setup(conflictDoc(true), {});
  assert.equal(await run({ ...options, argv: ['--resolve'] }), 0);
  assert.equal(state.writes, 1);
  assert.doesNotMatch(state.text, /<<<<<<<|>>>>>>>/);
  assert.match(state.text, /theirs/);
  assert.match(state.logs.join('\n'), /gen:coverage/);
});

test('--resolve refuses to write when any hunk is outside a block', async () => {
  const { state, options } = setup(conflictDoc(true, true), {});
  assert.equal(await run({ ...options, argv: ['--resolve'] }), 1);
  assert.equal(state.writes, 0);
  assert.match(state.logs.join('\n'), /1 conflicto/);
});

test('--resolve without conflicts is a no-op', async () => {
  const { state, options } = setup(conflictDoc(false), {});
  assert.equal(await run({ ...options, argv: ['--resolve'] }), 0);
  assert.equal(state.writes, 0);
  assert.deepEqual(state.logs, []);
});

test('rejects --resolve combined with --write', async () => {
  const { state, options } = setup(conflictDoc(true), {});
  assert.equal(await run({ ...options, argv: ['--resolve', '--write'] }), 2);
  assert.match(state.logs.join('\n'), /Uso:/);
});
