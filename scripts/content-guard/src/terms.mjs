import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const TERMS_FILE = join('.local', 'guard-terms.txt');

/** Raised when no protected-terms list is available: the guard fails closed. */
export class GuardConfigError extends Error {
  constructor() {
    super(
      `No protected terms configured. Set GUARD_TERMS or create ${TERMS_FILE} (one term per line).`,
    );
    this.name = 'GuardConfigError';
  }
}

const clean = (items) => items.map((item) => item.trim()).filter((item) => item.length > 0);

/**
 * Loads the protected terms from outside the repository: GUARD_TERMS (comma separated) first,
 * then .local/guard-terms.txt (one per line, `#` comments allowed).
 */
export function loadTerms({ env = process.env, cwd = process.cwd() } = {}) {
  const fromEnv = clean((env.GUARD_TERMS ?? '').split(','));
  if (fromEnv.length > 0) return fromEnv;

  const file = join(cwd, TERMS_FILE);
  if (existsSync(file)) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    const fromFile = clean(lines.filter((line) => !line.trim().startsWith('#')));
    if (fromFile.length > 0) return fromFile;
  }

  throw new GuardConfigError();
}
