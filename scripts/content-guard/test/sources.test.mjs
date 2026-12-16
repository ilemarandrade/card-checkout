import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { main } from '../src/cli.mjs';

// Fake term: the real list never appears in the repository.
const TERM = 'forbidden';
const env = { GUARD_TERMS: TERM };

let repoDir;
let output;
let originalError;

const git = (...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.test', ...args], {
    cwd: repoDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
const runInRepo = (command, args) =>
  execFileSync(command, args, {
    cwd: repoDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
const commit = (message, files = { 'a.txt': 'clean\n' }) => {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(repoDir, name, '..'), { recursive: true });
    writeFileSync(join(repoDir, name), content);
  }
  git('add', '-A');
  git('commit', '-q', '-m', message);
};

beforeEach(() => {
  repoDir = mkdtempSync(join(tmpdir(), 'guard-'));
  git('init', '-q', '-b', 'main');
  output = [];
  originalError = console.error;
  console.error = (message) => output.push(String(message));
});

afterEach(() => {
  console.error = originalError;
  rmSync(repoDir, { recursive: true, force: true });
  for (const line of output)
    assert.ok(!line.toLowerCase().includes(TERM), 'output must not contain the term');
});

test('--history is clean for a clean repo', () => {
  commit('feat: first');
  assert.equal(main(['--history'], { run: runInRepo, env }), 0);
});

test('--history finds a term in a file of an old, later deleted commit', () => {
  commit('feat: first', { 'a.txt': `this is ${TERM}\n` });
  git('rm', '-q', 'a.txt');
  git('commit', '-q', '-m', 'chore: remove');
  assert.equal(main(['--history'], { run: runInRepo, env }), 1);
});

test('--history finds a term in an old commit message', () => {
  commit(`feat: mention ${TERM}`);
  assert.equal(main(['--history'], { run: runInRepo, env }), 1);
  assert.match(output.join('\n'), /commit [0-9a-f]{7} message/);
});

test('--history finds a term in a branch name and prints it redacted', () => {
  commit('feat: first');
  git('branch', `feat/${TERM}-x`);
  assert.equal(main(['--history'], { run: runInRepo, env }), 1);
  assert.match(output.join('\n'), /feat\/\*\*\*-x/);
});

test('--history finds a term in the path of a deleted file', () => {
  commit('feat: first', { [`${TERM}.txt`]: 'clean\n' });
  git('rm', '-q', `${TERM}.txt`);
  git('commit', '-q', '-m', 'chore: remove');
  assert.equal(main(['--history'], { run: runInRepo, env }), 1);
});

test('--history ignores removed lines and diff-like content', () => {
  commit('feat: first', { 'a.txt': '++ not a header\n' });
  assert.equal(main(['--history'], { run: runInRepo, env }), 0);
});

function fakeGh(overrides = {}) {
  const data = {
    'issues?state=all': [
      [
        { number: 12, title: 'clean', body: 'clean' },
        { number: 13, title: 'pr', body: null, pull_request: {} },
      ],
    ],
    'issues/comments': [[{ id: 5, body: 'clean', issue_url: 'https://x/issues/12' }]],
    'pulls/comments': [[{ id: 6, body: 'clean', pull_request_url: 'https://x/pulls/13' }]],
    'pulls?state=all': [[{ number: 13 }]],
    'pulls/13/reviews': [[{ id: 7, body: 'clean' }]],
    labels: [[{ id: 1, name: 'bug', description: 'clean' }]],
    'milestones?state=all': [[{ number: 1, title: 'S0', description: 'clean' }]],
    releases: [[{ id: 9, name: 'v1', body: 'clean' }]],
    ...overrides,
  };
  const repoInfo = overrides.repoInfo ?? { description: 'clean', homepage: '', topics: ['one'] };
  return (command, args) => {
    assert.equal(command, 'gh');
    if (args[0] === 'repo') return 'o/r\n';
    const path = args.at(-1);
    if (path === 'repos/o/r') return JSON.stringify(repoInfo);
    const key = Object.keys(data).find((candidate) => path.startsWith(`repos/o/r/${candidate}`));
    if (!key) throw new Error(`unexpected ${path}`);
    return JSON.stringify(data[key]);
  };
}

test('--github is clean for clean data', () => {
  assert.equal(main(['--github'], { run: fakeGh(), env, repo: 'o/r' }), 0);
});

test('--github resolves the repo through gh when none is given', () => {
  const saved = process.env.GITHUB_REPOSITORY;
  delete process.env.GITHUB_REPOSITORY;
  try {
    assert.equal(main(['--github'], { run: fakeGh(), env }), 0);
  } finally {
    if (saved !== undefined) process.env.GITHUB_REPOSITORY = saved;
  }
});

test('--github finds a term in an issue title', () => {
  const run = fakeGh({ 'issues?state=all': [[{ number: 12, title: `about ${TERM}`, body: '' }]] });
  assert.equal(main(['--github'], { run, env, repo: 'o/r' }), 1);
  assert.match(output.join('\n'), /issue #12 title/);
});

test('--github finds a term in a label description, comments, reviews and releases', () => {
  const bad = `x ${TERM}`;
  for (const overrides of [
    { labels: [[{ id: 1, name: 'bug', description: bad }]] },
    { 'issues/comments': [[{ id: 5, body: bad, issue_url: 'https://x/issues/12' }]] },
    { 'pulls/comments': [[{ id: 6, body: bad, pull_request_url: 'https://x/pulls/13' }]] },
    { 'pulls/13/reviews': [[{ id: 7, body: bad }]] },
    { 'milestones?state=all': [[{ number: 1, title: bad, description: '' }]] },
    { releases: [[{ id: 9, name: 'v1', body: bad }]] },
  ]) {
    assert.equal(main(['--github'], { run: fakeGh(overrides), env, repo: 'o/r' }), 1);
  }
});

test('--github finds a term in the repo topics', () => {
  const run = fakeGh({ repoInfo: { description: '', homepage: '', topics: [TERM] } });
  assert.equal(main(['--github'], { run, env, repo: 'o/r' }), 1);
  assert.match(output.join('\n'), /repo topics/);
});

test('--github fails closed (code 2) when gh fails', () => {
  const run = () => {
    throw new Error('gh: not logged in');
  };
  assert.equal(main(['--github'], { run, env, repo: 'o/r' }), 2);
});

test('--history fails closed (code 2) when git fails', () => {
  const run = () => {
    throw new Error('not a git repository');
  };
  assert.equal(main(['--history'], { run, env }), 2);
});

test('unknown flags and missing terms exit 2', () => {
  assert.equal(main(['--nope'], { env }), 2);
  assert.equal(main(['--history'], { env: {}, run: runInRepo }), 2);
});
