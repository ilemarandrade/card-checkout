import { resolve } from 'node:path';

import { STACK_NAME } from '../bin/app';
import { loadDeployEnv } from './lib/env';
import { runCommand } from './lib/run';
import { setProviderSecret } from './lib/set-provider-secret';

const REPO_ROOT = resolve(__dirname, '../..');
process.chdir(REPO_ROOT);

try {
  setProviderSecret(loadDeployEnv(REPO_ROOT), STACK_NAME, runCommand);
  console.log('secreto actualizado');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'set-provider-secret failed');
  process.exit(1);
}
