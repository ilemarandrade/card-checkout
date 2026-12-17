import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BoardError } from '../src/board.mjs';
import { run } from '../src/cli.mjs';

function setup({
  todoItems = [],
  qaItems = [],
  progressItems = [],
  pulls = {},
  ancestors = [],
  unmerged = [],
  missingOption = false,
} = {}) {
  const log = { moved: [], closed: [] };
  const closedIssues = new Set();
  const board = {
    ensureItem: async (node) => `item-${node}`,
    setStatus: async (item, status) => {
      if (missingOption && status === 'QA')
        throw new BoardError('The Status option "QA" does not exist');
      log.moved.push([item, status]);
    },
    listItems: async (status) =>
      (({ Todo: todoItems, QA: qaItems })[status] ?? progressItems).filter(
        (item) => !log.moved.some(([id]) => id === item.itemId),
      ),
  };
  const github = {
    issue: async (number) => ({ node_id: `n${number}` }),
    pull: async (number) => pulls[number],
    prsForCommit: async () => Object.values(pulls),
    mergedPrFor: async (issue) =>
      unmerged.includes(issue) ? null : { number: 1, mergeSha: `sha-${issue}` },
    closeIssue: async (number, comment) => {
      if (closedIssues.has(number)) return false;
      closedIssues.add(number);
      log.closed.push([number, comment]);
      return true;
    },
  };
  const isAncestor = (sha) => ancestors.includes(sha);
  return { deps: { board, github, isAncestor }, log };
}

test('--on-issue-opened puts the issue in Todo', async () => {
  const { deps, log } = setup();
  assert.equal(await run(['--on-issue-opened', '7'], deps), 0);
  assert.deepEqual(log.moved, [['item-n7', 'Todo']]);
});

test('--on-pr-opened moves linked issues for any base except main', async () => {
  const { deps, log } = setup({
    pulls: {
      1: { base: { ref: 'qa' }, body: 'Closes #5' },
      2: { base: { ref: 'main' }, body: 'Closes #6' },
      3: { base: { ref: 'feat/83-catalog-molecules' }, body: 'Closes #7' },
    },
  });
  await run(['--on-pr-opened', '1'], deps);
  await run(['--on-pr-opened', '2'], deps);
  await run(['--on-pr-opened', '3'], deps);
  assert.deepEqual(log.moved, [
    ['item-n5', 'In Progress'],
    ['item-n7', 'In Progress'],
  ]);
});

test('--on-qa-deployed moves every deployed In Progress issue to QA, idempotently', async () => {
  const { deps, log } = setup({
    progressItems: [
      { itemId: 'i3', issue: 3, status: 'In Progress' },
      { itemId: 'i4', issue: 4, status: 'In Progress' },
      { itemId: 'i5', issue: 5, status: 'In Progress' },
      { itemId: 'i6', issue: 6, status: 'In Progress' },
    ],
    ancestors: ['sha-3', 'sha-4', 'sha-5'],
  });
  assert.equal(await run(['--on-qa-deployed', 'abcdef123456'], deps), 0);
  assert.deepEqual(log.moved, [
    ['i3', 'QA'],
    ['i4', 'QA'],
    ['i5', 'QA'],
  ]);
  assert.equal(await run(['--on-qa-deployed', 'abcdef123456'], deps), 0);
  assert.equal(log.moved.length, 3);
});

test('--on-qa-deployed also moves deployed Todo issues to QA', async () => {
  const { deps, log } = setup({
    todoItems: [
      { itemId: 't8', issue: 8, status: 'Todo' },
      { itemId: 't9', issue: 9, status: 'Todo' },
    ],
    progressItems: [{ itemId: 'i3', issue: 3, status: 'In Progress' }],
    ancestors: ['sha-8', 'sha-3'],
  });
  assert.equal(await run(['--on-qa-deployed', 'abcdef123456'], deps), 0);
  assert.deepEqual(log.moved, [
    ['t8', 'QA'],
    ['i3', 'QA'],
  ]);
});

test('--on-qa-deployed leaves Todo issues without a merged PR alone', async () => {
  const { deps, log } = setup({
    todoItems: [{ itemId: 't10', issue: 10, status: 'Todo' }],
    unmerged: [10],
    ancestors: ['sha-10'],
  });
  assert.equal(await run(['--on-qa-deployed', 'abcdef123456'], deps), 0);
  assert.deepEqual(log.moved, []);
});

test('--on-release closes only released issues and is idempotent', async () => {
  const { deps, log } = setup({
    qaItems: [
      { itemId: 'i3', issue: 3, status: 'QA' },
      { itemId: 'i4', issue: 4, status: 'QA' },
    ],
    ancestors: ['sha-3'],
  });
  assert.equal(await run(['--on-release', 'abcdef123456'], deps), 0);
  assert.deepEqual(log.closed, [[3, 'Desplegado en producción (abcdef1).']]);
  assert.deepEqual(log.moved, [['i3', 'Done']]);
  await run(['--on-release', 'abcdef123456'], deps);
  assert.equal(log.closed.length, 1);
});

test('exits 2 when the board lacks a Status option', async () => {
  const { deps } = setup({
    missingOption: true,
    progressItems: [{ itemId: 'i5', issue: 5, status: 'In Progress' }],
    ancestors: ['sha-5'],
  });
  const errors = [];
  const original = console.error;
  console.error = (message) => errors.push(message);
  try {
    assert.equal(await run(['--on-qa-deployed', 'abc'], deps), 2);
  } finally {
    console.error = original;
  }
  assert.match(errors[0], /QA/);
});

test('exits 1 on usage errors and on unexpected failures', async () => {
  const { deps } = setup();
  const original = console.error;
  console.error = () => {};
  try {
    assert.equal(await run([], deps), 1);
    assert.equal(await run(['--on-pr-opened', '99'], deps), 1);
  } finally {
    console.error = original;
  }
});
