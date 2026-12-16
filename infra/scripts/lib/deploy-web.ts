import type { CommandRunner } from './run';
import { parseStackOutputs } from './stack-outputs';
import { planWebDeploy } from './web-deploy';
import { REGION } from '../../lib/region';

/** Builds the web app with the `VITE_*` env and publishes it to S3 + CloudFront. */
export function deployWeb(
  env: Record<string, string | undefined>,
  stackName: string,
  run: CommandRunner,
): void {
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
    ['WebBucketName', 'DistributionId'],
  );
  run(['pnpm', '--filter', './apps/web', 'build'], { env: env as NodeJS.ProcessEnv });
  for (const command of planWebDeploy(outputs)) {
    run(command);
  }
}
