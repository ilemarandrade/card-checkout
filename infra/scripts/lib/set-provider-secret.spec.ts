import { existsSync } from 'node:fs';

import { setProviderSecret } from './set-provider-secret';

const env = {
  PAYMENT_PROVIDER_PUBLIC_KEY: 'pub-value',
  PAYMENT_PROVIDER_PRIVATE_KEY: 'super-private-value',
  PAYMENT_PROVIDER_INTEGRITY_SECRET: 'integ-value',
  PAYMENT_PROVIDER_API_URL: 'https://api.example.test',
};
const describeJson = JSON.stringify({
  Stacks: [
    {
      Outputs: [
        { OutputKey: 'ProviderSecretArn', OutputValue: 'arn:secret' },
        { OutputKey: 'ClusterName', OutputValue: 'cluster' },
        { OutputKey: 'ApiServiceName', OutputValue: 'service' },
      ],
    },
  ],
});

describe('setProviderSecret', () => {
  it('never puts the private key in argv and removes the temp file', () => {
    const calls: string[][] = [];
    let tempFile = '';
    setProviderSecret(env, 'Stack', (args) => {
      calls.push([...args]);
      const arg = args.find((a) => a.startsWith('file://'));
      if (arg) tempFile = arg.slice('file://'.length);
      return args[2] === 'describe-stacks' ? describeJson : '';
    });
    expect(calls.flat().join(' ')).not.toContain('super-private-value');
    expect(tempFile).not.toBe('');
    expect(existsSync(tempFile)).toBe(false);
    expect(calls.at(-1)).toEqual(
      expect.arrayContaining(['ecs', 'update-service', '--force-new-deployment']),
    );
  });

  it('removes the temp file even when the command fails', () => {
    let tempFile = '';
    expect(() =>
      setProviderSecret(env, 'Stack', (args) => {
        if (args[2] === 'describe-stacks') return describeJson;
        tempFile = (args.find((a) => a.startsWith('file://')) as string).slice(7);
        throw new Error('aws failed');
      }),
    ).toThrow('aws failed');
    expect(existsSync(tempFile)).toBe(false);
  });
});
