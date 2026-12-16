import { REGION } from '../../lib/region';

const IMMUTABLE = 'public,max-age=31536000,immutable';

/** Ordered `aws` commands (argument arrays, no shell) that publish the web build. */
export function planWebDeploy(outputs: Record<string, string>): string[][] {
  const bucket = outputs['WebBucketName'];
  const distributionId = outputs['DistributionId'];
  if (!bucket) throw new Error('Missing stack output WebBucketName');
  if (!distributionId) throw new Error('Missing stack output DistributionId');
  return [
    [
      'aws',
      's3',
      'sync',
      'apps/web/dist',
      `s3://${bucket}`,
      '--delete',
      '--exclude',
      'index.html',
      '--cache-control',
      IMMUTABLE,
      '--region',
      REGION,
    ],
    [
      'aws',
      's3',
      'cp',
      'apps/web/dist/index.html',
      `s3://${bucket}/index.html`,
      '--cache-control',
      'no-cache',
      '--region',
      REGION,
    ],
    [
      'aws',
      'cloudfront',
      'create-invalidation',
      '--distribution-id',
      distributionId,
      '--paths',
      '/*',
      '--region',
      REGION,
    ],
  ];
}
