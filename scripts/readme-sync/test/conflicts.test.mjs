import assert from 'node:assert/strict';
import { test } from 'node:test';

import { resolveGeneratedConflicts } from '../src/conflicts.mjs';

const conflict = (ours, theirs, base) =>
  [
    '<<<<<<< HEAD',
    ours,
    ...(base === undefined ? [] : ['||||||| merged common ancestors', base]),
    '=======',
    theirs,
    '>>>>>>> origin/qa',
  ].join('\n');

const block = (name, body) => `<!-- gen:${name} -->\n${body}\n<!-- /gen:${name} -->`;

test('resolves a conflict inside gen:coverage with the incoming side', () => {
  const input = `intro\n${block('coverage', conflict('ours-cov', 'theirs-cov'))}\noutro\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, `intro\n${block('coverage', 'theirs-cov')}\noutro\n`);
  assert.deepEqual(result.resolved, ['coverage']);
  assert.equal(result.unresolved, 0);
});

test('leaves a conflict in the narrative untouched', () => {
  const input = `${conflict('ours', 'theirs')}\n${block('coverage', 'cov')}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, input);
  assert.deepEqual(result.resolved, []);
  assert.equal(result.unresolved, 1);
});

test('resolves conflicts in two different blocks', () => {
  const input = `${block('coverage', conflict('a', 'b'))}\n${block('er', conflict('c', 'd'))}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, `${block('coverage', 'b')}\n${block('er', 'd')}\n`);
  assert.deepEqual(result.resolved, ['coverage', 'er']);
  assert.equal(result.unresolved, 0);
});

test('drops the diff3 base section', () => {
  const input = `${block('coverage', conflict('ours-cov', 'theirs-cov', 'base-cov'))}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, `${block('coverage', 'theirs-cov')}\n`);
  assert.doesNotMatch(result.text, /base-cov|\|\|\|\|\|\|\|/);
});

test('leaves a hunk that contains a gen marker unresolved', () => {
  const input = `<!-- gen:coverage -->\n${conflict('ours', 'theirs\n<!-- /gen:coverage -->')}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, input);
  assert.deepEqual(result.resolved, []);
  assert.equal(result.unresolved, 1);
});

test('resolves conflicts in CRLF text', () => {
  const input = `${block('coverage', conflict('ours-cov', 'theirs-cov'))}\n`.replace(/\n/g, '\r\n');
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, `${block('coverage', 'theirs-cov')}\n`);
  assert.deepEqual(result.resolved, ['coverage']);
});

test('returns the text unchanged when there are no conflicts', () => {
  const input = `${block('coverage', 'cov')}\nplain\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, input);
  assert.deepEqual(result.resolved, []);
  assert.equal(result.unresolved, 0);
});

test('leaves an unterminated conflict untouched and still resolves a later complete one', () => {
  const broken = ['<<<<<<< HEAD', 'a', '=======', 'b'].join('\n');
  const input = `${block('coverage', `${broken}\n${conflict('c', 'd')}`)}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.unresolved, 1);
  assert.deepEqual(result.resolved, ['coverage']);
  assert.match(result.text, /<<<<<<< HEAD\na\n=======\nb\nd\n/);
});

test('leaves a conflict without a separator unresolved', () => {
  const input = `${block('coverage', '<<<<<<< HEAD\na\n>>>>>>> origin/qa')}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, input);
  assert.equal(result.unresolved, 1);
});

test('does not resolve conflicts after a block that was never closed', () => {
  const input = `<!-- gen:coverage -->\ncov\n${conflict('ours', 'theirs')}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.text, input);
  assert.equal(result.unresolved, 1);
});

test('does not resolve conflicts after nested or mismatched markers', () => {
  const nested = `<!-- gen:a -->\n<!-- gen:b -->\n<!-- /gen:b -->\n${conflict('x', 'y')}\n`;
  const mismatched = `<!-- gen:a -->\n<!-- /gen:b -->\n${conflict('x', 'y')}\n`;
  for (const input of [nested, mismatched]) {
    const result = resolveGeneratedConflicts(input);
    assert.equal(result.text, input);
    assert.equal(result.unresolved, 1);
  }
});

test('keeps tracking blocks across an unresolved hunk that closes one', () => {
  const hunk = conflict('ours', 'theirs\n<!-- /gen:coverage -->');
  const input = `<!-- gen:coverage -->\n${hunk}\nnarrative\n${conflict('p', 'q')}\n`;
  const result = resolveGeneratedConflicts(input);
  assert.equal(result.unresolved, 2);
  assert.equal(result.text, input);
});
