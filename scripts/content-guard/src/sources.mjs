import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const git = (args) => execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024 });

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
