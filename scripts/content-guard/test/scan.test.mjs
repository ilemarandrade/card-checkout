import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatFinding, scanText } from '../src/scan.mjs';

test('scanText finds terms case-insensitively with 1-based term index and line', () => {
  assert.deepEqual(scanText('x\nFoo bar', ['zzz', 'foo']), [{ termIndex: 2, line: 2 }]);
});

test('scanText reports every line where a term appears', () => {
  assert.deepEqual(scanText('foo\nok\nFOO', ['foo']), [
    { termIndex: 1, line: 1 },
    { termIndex: 1, line: 3 },
  ]);
});

test('scanText returns nothing for clean text', () => {
  assert.deepEqual(scanText('all clean', ['foo']), []);
});

test('formatFinding never includes the term, even when it is part of the path', () => {
  const out = formatFinding({ termIndex: 1, line: 2 }, 'src/Foo-file.ts', ['foo']);
  assert.equal(out, 'content-guard: protected term #1 found in src/***-file.ts:2');
});

test('formatFinding works for locations without terms', () => {
  assert.equal(
    formatFinding({ termIndex: 2, line: 1 }, 'commit message', ['foo', 'bar']),
    'content-guard: protected term #2 found in commit message:1',
  );
});
