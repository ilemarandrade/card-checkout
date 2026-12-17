import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseLinkedIssues } from '../src/linked-issues.mjs';
import { selectDeployedIssues } from '../src/release.mjs';
import { statusFor } from '../src/transitions.mjs';

test('parseLinkedIssues finds keywords without duplicates, in order', () => {
  assert.deepEqual(parseLinkedIssues('Closes #3 and fixes #12, refs #9. closes #3'), [3, 12]);
  assert.deepEqual(parseLinkedIssues('RESOLVED #7'), [7]);
  assert.deepEqual(parseLinkedIssues(null), []);
});

test('statusFor maps events to board columns', () => {
  assert.equal(statusFor({ type: 'issue_opened' }), 'Todo');
  assert.equal(statusFor({ type: 'pr_opened', baseRef: 'qa' }), 'In Progress');
  assert.equal(
    statusFor({ type: 'pr_opened', baseRef: 'feat/83-catalog-molecules' }),
    'In Progress',
  );
  assert.equal(statusFor({ type: 'pr_opened', baseRef: 'main' }), null);
  assert.equal(statusFor({ type: 'qa_deployed' }), 'QA');
  assert.equal(statusFor({ type: 'release' }), 'Done');
  assert.equal(statusFor({ type: 'other' }), null);
});

test('selectDeployedIssues keeps only items in fromStatus already in the deployed commit', () => {
  const items = [
    { issue: 3, status: 'In Progress', mergeSha: 'a' },
    { issue: 4, status: 'In Progress', mergeSha: 'b' },
    { issue: 5, status: 'QA', mergeSha: 'c' },
  ];
  const isAncestor = (sha) => sha !== 'b';
  assert.deepEqual(selectDeployedIssues(items, { fromStatus: 'In Progress', isAncestor }), [3]);
  assert.deepEqual(selectDeployedIssues(items, { fromStatus: 'QA', isAncestor }), [5]);
});
