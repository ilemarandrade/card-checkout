/**
 * Deploy region. The account's organization denies workload services (CloudFormation, EC2, ECS,
 * RDS...) in us-east-1, so everything runs in us-east-2. CloudFront stays global.
 */
export const REGION = 'us-east-2';

/** CloudFront origin-facing managed prefix list for REGION (differs per region). */
export const CLOUDFRONT_PREFIX_LIST_ID = 'pl-b6a144df';
