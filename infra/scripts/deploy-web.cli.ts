import { resolve } from 'node:path';

import { STACK_NAME } from '../bin/app';
import { deployWeb } from './lib/deploy-web';
import { loadDeployEnv } from './lib/env';
import { runCommand } from './lib/run';

const REPO_ROOT = resolve(__dirname, '../..');
process.chdir(REPO_ROOT);

try {
  deployWeb(loadDeployEnv(REPO_ROOT), STACK_NAME, runCommand);
  console.log('web desplegada');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'deploy-web failed');
  process.exit(1);
}
