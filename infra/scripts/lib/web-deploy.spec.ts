import { planWebDeploy } from './web-deploy';

describe('planWebDeploy', () => {
  const plan = planWebDeploy({ WebBucketName: 'bkt', DistributionId: 'E1' });

  it('returns the three commands in order, all in us-east-2', () => {
    expect(plan.map((c) => c.slice(0, 3).join(' '))).toEqual([
      'aws s3 sync',
      'aws s3 cp',
      'aws cloudfront create-invalidation',
    ]);
    for (const command of plan) {
      expect(command.join(' ')).toContain('--region us-east-2');
    }
  });

  it('syncs everything but index.html with immutable caching and deletes stale files', () => {
    const sync = plan[0] as string[];
    expect(sync).toEqual(
      expect.arrayContaining(['s3://bkt', '--delete', '--exclude', 'index.html']),
    );
    expect(sync).toContain('public,max-age=31536000,immutable');
  });

  it('uploads index.html with no-cache and invalidates all paths', () => {
    expect(plan[1]).toEqual(expect.arrayContaining(['s3://bkt/index.html', 'no-cache']));
    expect(plan[2]).toEqual(expect.arrayContaining(['E1', '/*']));
  });

  it('names a missing output', () => {
    expect(() => planWebDeploy({ DistributionId: 'E1' })).toThrow('WebBucketName');
    expect(() => planWebDeploy({ WebBucketName: 'b' })).toThrow('DistributionId');
  });
});
