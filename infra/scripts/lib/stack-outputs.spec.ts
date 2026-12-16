import { parseStackOutputs } from './stack-outputs';

const sample = JSON.stringify({
  Stacks: [
    {
      Outputs: [
        { OutputKey: 'WebBucketName', OutputValue: 'bucket-1' },
        { OutputKey: 'DistributionId', OutputValue: 'E123' },
      ],
    },
  ],
});

describe('parseStackOutputs', () => {
  it('returns the outputs as a map', () => {
    expect(parseStackOutputs(sample, ['WebBucketName', 'DistributionId'])).toEqual({
      WebBucketName: 'bucket-1',
      DistributionId: 'E123',
    });
  });

  it('names the missing output', () => {
    const without = JSON.stringify({
      Stacks: [{ Outputs: [{ OutputKey: 'WebBucketName', OutputValue: 'b' }] }],
    });
    expect(() => parseStackOutputs(without, ['DistributionId'])).toThrow('DistributionId');
  });

  it('fails when the stack has no outputs', () => {
    expect(() => parseStackOutputs('{}', ['DistributionId'])).toThrow('DistributionId');
  });
});
