#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { BoardError, createBoard } from './board.mjs';
import { createGithub } from './github.mjs';
import { parseLinkedIssues } from './linked-issues.mjs';
import { selectReleasedIssues } from './release.mjs';
import { statusFor } from './transitions.mjs';

async function moveIssues({ board, github }, issues, status) {
  for (const number of issues) {
    const issue = await github.issue(number);
    const itemId = await board.ensureItem(issue.node_id);
    await board.setStatus(itemId, status);
  }
}

async function onIssueOpened(deps, number) {
  await moveIssues(deps, [number], statusFor({ type: 'issue_opened' }));
}

async function onPrOpened(deps, number) {
  const pull = await deps.github.pull(number);
  const status = statusFor({ type: 'pr_opened', baseRef: pull.base.ref });
  if (!status) return;
  await moveIssues(deps, parseLinkedIssues(pull.body), status);
}

async function onMergedToQa(deps, sha) {
  const pulls = await deps.github.prsForCommit(sha);
  const status = statusFor({ type: 'merged_to_qa' });
  for (const pull of pulls.filter(
    (candidate) => candidate.base.ref === 'qa' && candidate.merged_at,
  )) {
    await moveIssues(deps, parseLinkedIssues(pull.body), status);
  }
}

async function onRelease(deps, sha) {
  const { board, github, isAncestor } = deps;
  const inQa = await board.listItems('QA');
  const items = [];
  for (const item of inQa) {
    const pull = await github.mergedQaPrFor(item.issue);
    if (pull) items.push({ ...item, mergeSha: pull.mergeSha });
  }
  const released = selectReleasedIssues(items, (mergeSha) => isAncestor(mergeSha, sha));
  const status = statusFor({ type: 'release' });
  const comment = `Desplegado en producción (${sha.slice(0, 7)}).`;
  for (const number of released) {
    const item = items.find((candidate) => candidate.issue === number);
    await board.setStatus(item.itemId, status);
    await github.closeIssue(number, comment);
  }
}

const COMMANDS = {
  '--on-issue-opened': (deps, value) => onIssueOpened(deps, Number(value)),
  '--on-pr-opened': (deps, value) => onPrOpened(deps, Number(value)),
  '--on-merged-to-qa': onMergedToQa,
  '--on-release': onRelease,
};

/** Runs one command; returns the exit code (0 ok, 1 usage or failure, 2 board misconfigured). */
export async function run(argv, deps) {
  const [flag, value] = argv;
  const command = COMMANDS[flag];
  if (!command || !value) {
    console.error(`Usage: cli.mjs ${Object.keys(COMMANDS).join('|')} <value>`);
    return 1;
  }
  try {
    await command(deps, value);
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return error instanceof BoardError ? 2 : 1;
  }
}

function realDeps(env = process.env) {
  const repo = env.GITHUB_REPOSITORY;
  const call = async (token, url, init) => {
    const response = await fetch(url, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'content-type': 'application/json',
      },
    });
    if (!response.ok) throw new Error(`GitHub request failed: ${response.status} ${url}`);
    return response.json();
  };
  const rest = (method, path, body) =>
    call(env.GITHUB_TOKEN, `https://api.github.com${path}`, {
      method,
      body: body ? JSON.stringify(body) : undefined,
    });
  const graphql = async (query, variables) => {
    const result = await call(env.PROJECT_TOKEN, 'https://api.github.com/graphql', {
      method: 'POST',
      body: JSON.stringify({ query, variables }),
    });
    if (result.errors)
      throw new Error(`GraphQL error: ${result.errors.map((e) => e.message).join('; ')}`);
    return result.data;
  };
  const isAncestor = (ancestor, descendant) =>
    spawnSync('git', ['merge-base', '--is-ancestor', ancestor, descendant]).status === 0;
  return { board: createBoard({ graphql }), github: createGithub({ rest, repo }), isAncestor };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await run(process.argv.slice(2), realDeps());
}
