import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseLinkedIssues } from '../src/linked-issues.mjs';
import { selectReleasedIssues } from '../src/release.mjs';
import { statusFor } from '../src/transitions.mjs';

test('parseLinkedIssues finds keywords without duplicates, in order', () => {
  assert.deepEqual(parseLinkedIssues('Closes #3 and fixes #12, refs #9. closes #3'), [3, 12]);
  assert.deepEqual(parseLinkedIssues('RESOLVED #7'), [7]);
  assert.deepEqual(parseLinkedIssues(null), []);
});

test('statusFor maps events to board columns', () => {
  assert.equal(statusFor({ type: 'issue_opened' }), 'Todo');
  assert.equal(statusFor({ type: 'pr_opened', baseRef: 'qa' }), 'In Progress');
  assert.equal(statusFor({ type: 'pr_opened', baseRef: 'main' }), null);
  assert.equal(statusFor({ type: 'merged_to_qa' }), 'QA');
  assert.equal(statusFor({ type: 'release' }), 'Done');
  assert.equal(statusFor({ type: 'other' }), null);
});

test('selectReleasedIssues keeps only QA items already in main', () => {
  const items = [
    { issue: 3, status: 'QA', mergeSha: 'a' },
    { issue: 4, status: 'QA', mergeSha: 'b' },
    { issue: 5, status: 'In Progress', mergeSha: 'c' },
  ];
  assert.deepEqual(
    selectReleasedIssues(items, (sha) => sha !== 'b'),
    [3],
  );
});
