import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { GuardConfigError, loadTerms } from '../src/terms.mjs';

const emptyDir = () => mkdtempSync(join(tmpdir(), 'guard-'));

test('loadTerms prefers the GUARD_TERMS env var', () => {
  assert.deepEqual(loadTerms({ env: { GUARD_TERMS: ' a, b ,,' }, cwd: emptyDir() }), ['a', 'b']);
});

test('loadTerms falls back to .local/guard-terms.txt, skipping blanks and comments', () => {
  const cwd = emptyDir();
  mkdirSync(join(cwd, '.local'));
  writeFileSync(join(cwd, '.local', 'guard-terms.txt'), '# comment\n\n  alpha \nbeta\n');
  assert.deepEqual(loadTerms({ env: {}, cwd }), ['alpha', 'beta']);
});

test('loadTerms fails closed when no list is available', () => {
  assert.throws(() => loadTerms({ env: {}, cwd: emptyDir() }), GuardConfigError);
});

test('loadTerms fails closed when the list is empty', () => {
  assert.throws(
    () => loadTerms({ env: { GUARD_TERMS: ' , ' }, cwd: emptyDir() }),
    GuardConfigError,
  );
});
