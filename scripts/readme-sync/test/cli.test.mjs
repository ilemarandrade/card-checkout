import assert from 'node:assert/strict';
import { test } from 'node:test';

import { run } from '../src/cli.mjs';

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
  '<!-- gen:er -->\nold\n<!-- /gen:er -->\n<!-- gen:progress -->\nold\n<!-- /gen:progress -->\n';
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
  const { options } = setup(doc.replace('old\n<!-- /gen:er', 'new er\n<!-- /gen:er'), gens);
  assert.equal(await run({ ...options, argv: ['--check'] }), 0);
});

test('--check passes with CRLF line endings', async () => {
  const synced = '<!-- gen:er -->\nnew er\n<!-- /gen:er -->\n'.replace(/\n/g, '\r\n');
  const { options } = setup(synced, { er: { render: () => 'new er' } });
  assert.equal(await run({ ...options, argv: ['--check'] }), 0);
});

test('--only limits the blocks that are processed', async () => {
  const { state, options } = setup(doc, gens);
  assert.equal(await run({ ...options, argv: ['--write', '--only', 'er'] }), 0);
  assert.match(state.text, /new er/);
  assert.match(state.text, /old\n<!-- \/gen:progress/);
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
