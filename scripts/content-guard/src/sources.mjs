import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAX_BUFFER = 256 * 1024 * 1024;
const git = (args) => execFileSync('git', args, { maxBuffer: MAX_BUFFER });

/** Default command runner: returns stdout as text and throws when the command fails. */
export const defaultRun = (command, args) =>
  execFileSync(command, args, {
    maxBuffer: MAX_BUFFER,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });

const isBinary = (buffer) => buffer.includes(0);

/**
 * Staged files as { location, text }. The path itself is scanned as its own entry so a file
 * named after a protected term is caught too. Binary blobs are skipped.
 */
export function stagedSources() {
  const names = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'])
    .toString('utf8')
    .split('\0')
    .filter(Boolean);

  return names.flatMap((name) => {
    const blob = git(['show', `:${name}`]);
    const pathEntry = { location: `path of ${name}`, text: name };
    return isBinary(blob)
      ? [pathEntry]
      : [pathEntry, { location: name, text: blob.toString('utf8') }];
  });
}

/** The commit message being written, without git's `#` comment lines. */
export function messageSource(file) {
  const text = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((line) => (line.startsWith('#') ? '' : line))
    .join('\n');
  return [{ location: 'commit message', text }];
}

const short = (sha) => sha.slice(0, 7);

function commitMessages(run) {
  const parts = run('git', ['log', '--all', '--format=%H%x00%B%x00']).split('\0');
  const entries = [];
  for (let index = 0; index + 1 < parts.length; index += 2) {
    const sha = parts[index].trim();
    if (sha) entries.push({ location: `commit ${short(sha)} message`, text: parts[index + 1] });
  }
  return entries;
}

/** Added lines per (commit, file), taken from `git log -p`. */
function addedLines(run) {
  const output = run('git', [
    '-c',
    'core.quotepath=off',
    'log',
    '--all',
    '-p',
    '--format=commit:%H',
  ]);
  const grouped = new Map();
  let sha = '';
  let file = '';
  let inHunk = false;
  for (const line of output.split(/\r?\n/)) {
    if (line.startsWith('commit:')) {
      sha = line.slice('commit:'.length);
      inHunk = false;
    } else if (line.startsWith('diff --git ')) {
      inHunk = false;
      file = '';
    } else if (!inHunk && line.startsWith('+++ ')) {
      file = line.startsWith('+++ b/') ? line.slice('+++ b/'.length) : '';
    } else if (line.startsWith('@@')) {
      inHunk = true;
    } else if (inHunk && line.startsWith('+') && file) {
      const key = `${short(sha)}:${file}`;
      grouped.set(key, [...(grouped.get(key) ?? []), line.slice(1)]);
    }
  }
  return [...grouped].map(([location, lines]) => ({ location, text: lines.join('\n') }));
}

/** Every path that ever existed in the history, deleted files included. */
function historyPaths(run) {
  const output = run('git', [
    '-c',
    'core.quotepath=off',
    'log',
    '--all',
    '--name-only',
    '--format=',
  ]);
  const paths = new Set(output.split(/\r?\n/).filter(Boolean));
  return [...paths].map((path) => ({ location: `path of ${path}`, text: path }));
}

function refNames(run) {
  const output = run('git', [
    'for-each-ref',
    '--format=%(refname)',
    'refs/heads',
    'refs/remotes',
    'refs/tags',
  ]);
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .map((ref) => ({ location: `ref ${ref}`, text: ref }));
}

/** Whole-history sources: messages, added lines, historical paths, branch and tag names. */
export function historySources({ run = defaultRun } = {}) {
  return [...commitMessages(run), ...addedLines(run), ...historyPaths(run), ...refNames(run)];
}

const entry = (location, text) => ({ location, text: text ?? '' });

/** Fetches every page of a GitHub REST collection (`gh api --paginate --slurp`) as one array. */
function ghList(run, path) {
  const pages = JSON.parse(run('gh', ['api', '--paginate', '--slurp', path]));
  return pages.flat();
}

const numberFrom = (url) =>
  String(url ?? '')
    .split('/')
    .pop();

/** Text GitHub holds about the repo: issues, PRs, comments, reviews, labels, milestones, releases. */
export function githubSources({ run = defaultRun, repo } = {}) {
  const name =
    repo ??
    process.env.GITHUB_REPOSITORY ??
    run('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']).trim();
  const api = (path) => `repos/${name}/${path}`;
  const sources = [];

  for (const item of ghList(run, api('issues?state=all&per_page=100'))) {
    const kind = item.pull_request ? 'pr' : 'issue';
    sources.push(entry(`${kind} #${item.number} title`, item.title));
    sources.push(entry(`${kind} #${item.number} body`, item.body));
  }
  for (const comment of ghList(run, api('issues/comments?per_page=100'))) {
    sources.push(entry(`comment ${comment.id} on #${numberFrom(comment.issue_url)}`, comment.body));
  }
  for (const comment of ghList(run, api('pulls/comments?per_page=100'))) {
    sources.push(
      entry(
        `review comment ${comment.id} on #${numberFrom(comment.pull_request_url)}`,
        comment.body,
      ),
    );
  }
  for (const pull of ghList(run, api('pulls?state=all&per_page=100'))) {
    for (const review of ghList(run, api(`pulls/${pull.number}/reviews?per_page=100`))) {
      sources.push(entry(`review ${review.id} on #${pull.number}`, review.body));
    }
  }
  for (const label of ghList(run, api('labels?per_page=100'))) {
    sources.push(entry(`label ${label.id} name`, label.name));
    sources.push(entry(`label ${label.id} description`, label.description));
  }
  for (const milestone of ghList(run, api('milestones?state=all&per_page=100'))) {
    sources.push(entry(`milestone ${milestone.number} title`, milestone.title));
    sources.push(entry(`milestone ${milestone.number} description`, milestone.description));
  }
  for (const release of ghList(run, api('releases?per_page=100'))) {
    sources.push(entry(`release ${release.id} name`, release.name));
    sources.push(entry(`release ${release.id} body`, release.body));
  }
  const info = JSON.parse(run('gh', ['api', `repos/${name}`]));
  sources.push(entry('repo description', info.description));
  sources.push(entry('repo homepage', info.homepage));
  sources.push(entry('repo topics', (info.topics ?? []).join('\n')));
  return sources;
}
