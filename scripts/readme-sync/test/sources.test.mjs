import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { fetchIssues, readJsonOrNull, readTextOrNull } from '../src/sources.mjs';

test('readJsonOrNull and readTextOrNull return null when the file is missing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'readme-sync-'));
  assert.equal(await readJsonOrNull(join(dir, 'nope.json')), null);
  assert.equal(await readTextOrNull(join(dir, 'nope.txt')), null);
});

test('readJsonOrNull parses an existing file and rethrows other errors', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'readme-sync-'));
  await writeFile(join(dir, 'a.json'), '{"a":1}');
  assert.deepEqual(await readJsonOrNull(join(dir, 'a.json')), { a: 1 });
  await writeFile(join(dir, 'bad.json'), '{');
  await assert.rejects(readJsonOrNull(join(dir, 'bad.json')), SyntaxError);
  assert.equal(await readTextOrNull(join(dir, 'a.json')), '{"a":1}');
});

test('fetchIssues asks gh for all issues as json', async () => {
  const calls = [];
  const exec = async (...args) => {
    calls.push(args);
    return { stdout: '[{"number":1}]' };
  };
  assert.deepEqual(await fetchIssues(exec), [{ number: 1 }]);
  assert.equal(calls[0][0], 'gh');
  assert.ok(calls[0][1].includes('--json'));
});
