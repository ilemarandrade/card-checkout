import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { buildProviderSecret } from './provider-secret';
import type { CommandRunner } from './run';
import { parseStackOutputs } from './stack-outputs';
import { REGION } from '../../lib/region';

/** Writes the provider secret via a temp file (`file://`) so the value never appears in argv. */
export function setProviderSecret(
  env: Record<string, string | undefined>,
  stackName: string,
  run: CommandRunner,
): void {
  const secret = buildProviderSecret(env);
  const outputs = parseStackOutputs(
    run([
      'aws',
      'cloudformation',
      'describe-stacks',
      '--stack-name',
      stackName,
      '--region',
      REGION,
    ]),
    ['ProviderSecretArn', 'ClusterName', 'ApiServiceName'],
  );
  const dir = mkdtempSync(join(tmpdir(), 'provider-secret-'));
  try {
    const file = join(dir, 'secret.json');
    writeFileSync(file, JSON.stringify(secret), { mode: 0o600 });
    run([
      'aws',
      'secretsmanager',
      'put-secret-value',
      '--secret-id',
      outputs['ProviderSecretArn'] as string,
      '--secret-string',
      `file://${file}`,
      '--region',
      REGION,
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  run([
    'aws',
    'ecs',
    'update-service',
    '--cluster',
    outputs['ClusterName'] as string,
    '--service',
    outputs['ApiServiceName'] as string,
    '--force-new-deployment',
    '--region',
    REGION,
  ]);
}
