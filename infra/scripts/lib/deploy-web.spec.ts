import { deployWeb } from './deploy-web';

describe('deployWeb', () => {
  it('builds the web app with the env and then runs the deploy plan', () => {
    const calls: { args: string[]; env?: NodeJS.ProcessEnv }[] = [];
    deployWeb({ VITE_X: '1' }, 'Stack', (args, options) => {
      calls.push({ args: [...args], env: options?.env });
      return JSON.stringify({
        Stacks: [
          {
            Outputs: [
              { OutputKey: 'WebBucketName', OutputValue: 'bkt' },
              { OutputKey: 'DistributionId', OutputValue: 'E1' },
            ],
          },
        ],
      });
    });
    expect(calls.map((c) => c.args.slice(0, 3).join(' '))).toEqual([
      'aws cloudformation describe-stacks',
      'pnpm --filter ./apps/web',
      'aws s3 sync',
      'aws s3 cp',
      'aws cloudfront create-invalidation',
    ]);
    expect(calls[1]?.env).toEqual({ VITE_X: '1' });
  });
});
