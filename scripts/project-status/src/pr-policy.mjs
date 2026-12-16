import { parseLinkedIssues } from './linked-issues.mjs';

/** `'branch-not-allowed'` when a PR into `main` does not come from `qa` or `hotfix/*`. */
export function checkBranchPolicy({ baseRef, headRef }) {
  if (baseRef !== 'main') return null;
  return headRef === 'qa' || headRef.startsWith('hotfix/') ? null : 'branch-not-allowed';
}

/** Work PRs must close an issue (also stacked ones, based on a work branch); the `qa` → `main` release is exempt. */
export function requiresLinkedIssue({ baseRef, headRef }) {
  if (baseRef !== 'main') return true;
  return headRef.startsWith('hotfix/');
}

/**
 * First reason why the PR body does not close a valid issue, or `null`.
 * `getIssue(number)` resolves to the issue or `null`; `boardIssues` is a list of issue
 * numbers on the board, or `null` when the board cannot be read (the board rule is skipped).
 */
export async function findMissingIssueLink(body, { getIssue, boardIssues }) {
  const [number] = parseLinkedIssues(body);
  if (number === undefined) return 'no-linked-issue';
  const issue = await getIssue(number);
  if (!issue) return 'issue-not-found';
  if (issue.state === 'closed') return 'issue-closed';
  if (boardIssues && !boardIssues.includes(number)) return 'issue-not-on-board';
  return null;
}

export const MESSAGES = {
  'branch-not-allowed': 'A `main` solo llegan PRs desde `qa` o desde ramas `hotfix/*`.',
  'no-linked-issue':
    'Este PR debe incluir `Closes #n` con una issue abierta del tablero (sin issue no hay código).',
  'issue-not-found': 'La issue referenciada con `Closes #n` no existe.',
  'issue-closed': 'La issue referenciada con `Closes #n` ya está cerrada.',
  'issue-not-on-board': 'La issue referenciada con `Closes #n` no está en el tablero del proyecto.',
};
