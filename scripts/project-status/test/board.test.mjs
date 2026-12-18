import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BoardError, createBoard } from '../src/board.mjs';
import { createGithub } from '../src/github.mjs';

function fakeGraphql(options) {
  const calls = [];
  const graphql = async (query, variables) => {
    calls.push({ query, variables });
    if (query.includes('projectV2(number')) {
      return { user: { projectV2: { id: 'P1', field: { id: 'F1', options } } } };
    }
    if (query.includes('addProjectV2ItemById'))
      return { addProjectV2ItemById: { item: { id: 'I1' } } };
    if (query.includes('items(first')) {
      return {
        node: {
          items: {
            nodes: [
              { id: 'I1', fieldValueByName: { name: 'QA' }, content: { number: 3 } },
              { id: 'I2', fieldValueByName: { name: 'Todo' }, content: { number: 4 } },
              { id: 'I3', fieldValueByName: { name: 'QA' }, content: {} },
            ],
          },
        },
      };
    }
    return {};
  };
  return { graphql, calls };
}

const ALL = ['Todo', 'In Progress', 'QA', 'Done'].map((name) => ({ id: `opt-${name}`, name }));

test('setStatus sends the id of the right option', async () => {
  const { graphql, calls } = fakeGraphql(ALL);
  const board = createBoard({ graphql });
  const item = await board.ensureItem('NODE');
  await board.setStatus(item, 'QA');
  const mutation = calls.at(-1);
  assert.equal(mutation.variables.option, 'opt-QA');
  assert.equal(mutation.variables.item, 'I1');
});

test('setStatus names the missing option', async () => {
  const { graphql } = fakeGraphql(ALL.filter((option) => option.name !== 'QA'));
  const board = createBoard({ graphql });
  await assert.rejects(board.setStatus('I1', 'QA'), (error) => {
    assert.ok(error instanceof BoardError);
    assert.match(error.message, /QA/);
    return true;
  });
});

test('loadBoard fails when the project is missing', async () => {
  const board = createBoard({ graphql: async () => ({ user: null }) });
  await assert.rejects(board.loadBoard(), BoardError);
});

test('listItems returns only issues in the given status', async () => {
  const { graphql } = fakeGraphql(ALL);
  const items = await createBoard({ graphql }).listItems('QA');
  assert.deepEqual(items, [{ itemId: 'I1', issue: 3, status: 'QA' }]);
});

test('listIssueNumbers follows the cursor across pages', async () => {
  const pages = {
    null: {
      nodes: [{ id: 'I1', content: { number: 3 } }],
      pageInfo: { hasNextPage: true, endCursor: 'C1' },
    },
    C1: {
      nodes: [{ id: 'I2', content: { number: 4 } }],
      pageInfo: { hasNextPage: false, endCursor: null },
    },
  };
  const graphql = async (query, variables) => {
    if (query.includes('projectV2(number'))
      return { user: { projectV2: { id: 'P1', field: { id: 'F1', options: ALL } } } };
    return { node: { items: pages[variables.after] } };
  };
  assert.deepEqual(await createBoard({ graphql }).listIssueNumbers(), [3, 4]);
});

test('github helpers build the right requests', async () => {
  const calls = [];
  const state = { state: 'open' };
  const rest = async (method, path, body) => {
    calls.push([method, path, body]);
    if (path.includes('pulls?state=closed')) {
      return [
        { number: 9, merged_at: null, body: 'Closes #3', merge_commit_sha: 'x' },
        { number: 10, merged_at: 'now', body: 'Closes #3', merge_commit_sha: 'abc' },
      ];
    }
    if (method === 'GET' && path.endsWith('/issues/3')) return state;
    return {};
  };
  const github = createGithub({ rest, repo: 'o/r' });
  assert.deepEqual(await github.mergedPrFor(3), { number: 10, mergeSha: 'abc' });
  assert.equal(await github.mergedPrFor(99), null);
  const listCall = calls.find(([, path]) => path.includes('pulls?state=closed'));
  assert.equal(listCall[1], '/repos/o/r/pulls?state=closed&per_page=100');
  assert.equal(await github.closeIssue(3, 'hola'), true);
  state.state = 'closed';
  assert.equal(await github.closeIssue(3, 'hola'), false);
  await github.issue(3);
  await github.pull(5);
  await github.prsForCommit('abc');
  assert.equal(calls.filter(([m, p]) => m === 'POST' && p.endsWith('/comments')).length, 1);
});
