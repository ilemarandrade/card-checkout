import assert from 'node:assert/strict';
import { test } from 'node:test';

import { run } from '../src/cli.mjs';
import { checkBranchPolicy, findMissingIssueLink, requiresLinkedIssue } from '../src/pr-policy.mjs';

test('checkBranchPolicy only lets qa and hotfix branches into main', () => {
  assert.equal(checkBranchPolicy({ baseRef: 'main', headRef: 'feat/12-x' }), 'branch-not-allowed');
  assert.equal(checkBranchPolicy({ baseRef: 'main', headRef: 'qa' }), null);
  assert.equal(checkBranchPolicy({ baseRef: 'main', headRef: 'hotfix/9-y' }), null);
  assert.equal(checkBranchPolicy({ baseRef: 'qa', headRef: 'feat/12-x' }), null);
});

test('requiresLinkedIssue exempts the qa to main release', () => {
  assert.equal(requiresLinkedIssue({ baseRef: 'main', headRef: 'qa' }), false);
  assert.equal(requiresLinkedIssue({ baseRef: 'main', headRef: 'hotfix/9-y' }), true);
  assert.equal(requiresLinkedIssue({ baseRef: 'qa', headRef: 'feat/12-x' }), true);
  assert.equal(requiresLinkedIssue({ baseRef: 'feat/12-x', headRef: 'feat/13-y' }), true);
});

const issues = { 5: { state: 'open' }, 6: { state: 'closed' }, 7: { state: 'open' } };
const getIssue = async (n) => issues[n] ?? null;

test('findMissingIssueLink reports each failure reason', async () => {
  const deps = { getIssue, boardIssues: [5, 6] };
  assert.equal(await findMissingIssueLink('sin enlace', deps), 'no-linked-issue');
  assert.equal(await findMissingIssueLink('Closes #99', deps), 'issue-not-found');
  assert.equal(await findMissingIssueLink('Closes #6', deps), 'issue-closed');
  assert.equal(await findMissingIssueLink('Closes #7', deps), 'issue-not-on-board');
  assert.equal(await findMissingIssueLink('Closes #5', deps), null);
});

test('findMissingIssueLink skips the board rule without a board', async () => {
  assert.equal(await findMissingIssueLink('Closes #7', { getIssue, boardIssues: null }), null);
});

function setup({ base, head, body, token = true }) {
  const board = { listIssueNumbers: async () => [5] };
  const github = {
    pull: async () => ({ base: { ref: base }, head: { ref: head }, body }),
    findIssue: getIssue,
  };
  return { board, github, hasBoardToken: token };
}

test('--check-pr passes a valid work PR', async () => {
  const deps = setup({ base: 'qa', head: 'feat/5-x', body: 'Closes #5' });
  assert.equal(await run(['--check-pr', '1'], deps), 0);
});

test('--check-pr fails a PR without a linked issue', async () => {
  const deps = setup({ base: 'qa', head: 'feat/5-x', body: '' });
  assert.equal(await run(['--check-pr', '1'], deps), 1);
});

test('--check-pr fails a feature branch aimed at main', async () => {
  const deps = setup({ base: 'main', head: 'feat/5-x', body: 'Closes #5' });
  assert.equal(await run(['--check-pr', '1'], deps), 1);
});

test('--check-pr lets the qa release into main without an issue', async () => {
  const deps = setup({ base: 'main', head: 'qa', body: 'release' });
  assert.equal(await run(['--check-pr', '1'], deps), 0);
});

test('--check-pr without a token only checks that the issue is open', async () => {
  const deps = setup({ base: 'qa', head: 'feat/7-x', body: 'Closes #7', token: false });
  assert.equal(await run(['--check-pr', '1'], deps), 0);
});
