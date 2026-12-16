import assert from 'node:assert/strict';
import { test } from 'node:test';

import { listBlocks, normalizeEol, replaceBlock } from '../src/blocks.mjs';

const readme = [
  '# Title',
  '<!-- gen:coverage -->',
  'old coverage',
  '<!-- /gen:coverage -->',
  'prose',
  '<!-- gen:er -->',
  'old er',
  '<!-- /gen:er -->',
  '',
].join('\n');

test('replaceBlock replaces only the named block body', () => {
  const next = replaceBlock(readme, 'coverage', 'new coverage');
  assert.match(next, /<!-- gen:coverage -->\n\nnew coverage\n\n<!-- \/gen:coverage -->/);
  assert.match(next, /old er/);
  assert.match(next, /prose/);
});

test('replaceBlock is idempotent when applied twice', () => {
  const once = replaceBlock(readme, 'er', 'a\nb');
  assert.equal(replaceBlock(once, 'er', 'a\nb'), once);
});

test('replaceBlock throws naming the block when the closing marker is missing', () => {
  const broken = '<!-- gen:er -->\nbody\n';
  assert.throws(() => replaceBlock(broken, 'er', 'x'), /gen:er: falta el marcador de cierre/);
});

test('replaceBlock throws on nested markers', () => {
  const nested = '<!-- gen:a -->\n<!-- gen:b -->\n<!-- /gen:b -->\n<!-- /gen:a -->\n';
  assert.throws(() => replaceBlock(nested, 'a', 'x'), /gen:b: marcador anidado/);
});

test('replaceBlock throws when a closing marker has no opening', () => {
  assert.throws(() => listBlocks('<!-- /gen:a -->\n'), /gen:a: cierre sin apertura/);
});

test('replaceBlock throws when the block does not exist', () => {
  assert.throws(() => replaceBlock(readme, 'endpoints', 'x'), /gen:endpoints: el bloque no existe/);
});

test('listBlocks returns block names in document order', () => {
  assert.deepEqual(listBlocks(readme), ['coverage', 'er']);
});

test('normalizeEol converts CRLF to LF', () => {
  assert.equal(normalizeEol('a\r\nb\r\n'), 'a\nb\n');
});
