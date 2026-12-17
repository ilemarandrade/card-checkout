#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { BoardError, createBoard } from './board.mjs';
import { createGithub } from './github.mjs';
import { parseLinkedIssues } from './linked-issues.mjs';
import {
  MESSAGES,
  checkBranchPolicy,
  findMissingIssueLink,
  requiresLinkedIssue,
} from './pr-policy.mjs';
import { selectDeployedIssues } from './release.mjs';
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

/** Items on the board in `fromStatus` that have a merged PR, with that merge commit. */
async function itemsWithMerge({ board, github }, fromStatus) {
  const items = [];
  for (const item of await board.listItems(fromStatus)) {
    const pull = await github.mergedPrFor(item.issue);
    if (pull) items.push({ ...item, mergeSha: pull.mergeSha });
  }
  return items;
}

/**
 * Moves to QA every Todo or In Progress issue whose merge is included in the sha deployed to qa.
 * Todo catches cards that never reached In Progress (e.g. a PR opened before the board rule).
 */
async function onQaDeployed(deps, sha) {
  const status = statusFor({ type: 'qa_deployed' });
  for (const fromStatus of ['Todo', 'In Progress']) {
    const items = await itemsWithMerge(deps, fromStatus);
    const deployed = selectDeployedIssues(items, {
      fromStatus,
      isAncestor: (mergeSha) => deps.isAncestor(mergeSha, sha),
    });
    for (const number of deployed) {
      const item = items.find((candidate) => candidate.issue === number);
      await deps.board.setStatus(item.itemId, status);
    }
  }
}

async function onRelease(deps, sha) {
  const { board, github } = deps;
  const fromStatus = 'QA';
  const items = await itemsWithMerge(deps, fromStatus);
  const released = selectDeployedIssues(items, {
    fromStatus,
    isAncestor: (mergeSha) => deps.isAncestor(mergeSha, sha),
  });
  const status = statusFor({ type: 'release' });
  const comment = `Desplegado en producción (${sha.slice(0, 7)}).`;
  for (const number of released) {
    const item = items.find((candidate) => candidate.issue === number);
    await board.setStatus(item.itemId, status);
    await github.closeIssue(number, comment);
  }
}

/** Applies the branch and linked-issue rules to a PR; failures throw a PolicyError. */
class PolicyError extends Error {}

async function onCheckPr(deps, number) {
  const pull = await deps.github.pull(number);
  const refs = { baseRef: pull.base.ref, headRef: pull.head.ref };
  const reasons = [checkBranchPolicy(refs)];
  if (requiresLinkedIssue(refs)) {
    let boardIssues = null;
    if (deps.hasBoardToken) boardIssues = await deps.board.listIssueNumbers();
    else console.log('::warning::PROJECT_TOKEN no configurado; no se verifica el tablero');
    reasons.push(
      await findMissingIssueLink(pull.body, {
        getIssue: (issue) => deps.github.findIssue(issue),
        boardIssues,
      }),
    );
  }
  const failed = reasons.filter(Boolean);
  if (failed.length === 0) return;
  throw new PolicyError(failed.map((reason) => MESSAGES[reason]).join('\n'));
}

const COMMANDS = {
  '--check-pr': (deps, value) => onCheckPr(deps, Number(value)),
  '--on-issue-opened': (deps, value) => onIssueOpened(deps, Number(value)),
  '--on-pr-opened': (deps, value) => onPrOpened(deps, Number(value)),
  '--on-qa-deployed': onQaDeployed,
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
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    if (error instanceof PolicyError && deps.summaryFile) {
      appendFileSync(deps.summaryFile, `### pr-policy\n\n${message}\n`);
    }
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
  return {
    board: createBoard({ graphql }),
    github: createGithub({ rest, repo }),
    isAncestor,
    hasBoardToken: Boolean(env.PROJECT_TOKEN),
    summaryFile: env.GITHUB_STEP_SUMMARY,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await run(process.argv.slice(2), realDeps());
}
