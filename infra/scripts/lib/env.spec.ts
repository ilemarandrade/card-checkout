import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { loadDeployEnv } from './env';

describe('loadDeployEnv', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'env-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('lets process variables win over .env', () => {
    writeFileSync(join(dir, '.env'), 'A=file\nB=file\n');
    expect(loadDeployEnv(dir, { A: 'process' })).toEqual({ A: 'process', B: 'file' });
  });

  it('defaults to the process env', () => {
    process.env['ENV_SPEC_VAR'] = 'x';
    expect(loadDeployEnv(dir)['ENV_SPEC_VAR']).toBe('x');
    delete process.env['ENV_SPEC_VAR'];
  });

  it('does not fail without .env', () => {
    expect(loadDeployEnv(dir, { A: '1' })).toEqual({ A: '1' });
  });
});
