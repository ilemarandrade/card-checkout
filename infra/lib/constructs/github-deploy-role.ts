import { Duration, Stack } from 'aws-cdk-lib';
import type { IDistribution } from 'aws-cdk-lib/aws-cloudfront';
import {
  Effect,
  OidcProviderNative,
  PolicyStatement,
  Role,
  WebIdentityPrincipal,
} from 'aws-cdk-lib/aws-iam';
import type { IBucket } from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

import { REGION } from '../region';

const GITHUB_OIDC_URL = 'https://token.actions.githubusercontent.com';
const GITHUB_OIDC_HOST = 'token.actions.githubusercontent.com';
const STS_AUDIENCE = 'sts.amazonaws.com';
const CDK_BOOTSTRAP_QUALIFIER = 'hnb659fds';

export interface GitHubDeployRoleProps {
  /**
   * OIDC subject prefix of the repo (its `sub_claim_prefix`, from the `githubSubjectPrefix`
   * context). The repo uses GitHub's immutable subject, so it carries owner and repo ids.
   */
  subjectPrefix: string;
  webBucket: IBucket;
  distribution: IDistribution;
}

/**
 * OIDC provider and role that the `deploy` workflow assumes. The job runs with
 * `environment: production`, so GitHub signs the token with that environment as the subject;
 * the "only from main" rule lives in the environment's deployment branch policy.
 */
export class GitHubDeployRoleConstruct extends Construct {
  readonly role: Role;

  constructor(scope: Construct, id: string, props: GitHubDeployRoleProps) {
    super(scope, id);
    const stack = Stack.of(this);

    const provider = new OidcProviderNative(this, 'Provider', {
      url: GITHUB_OIDC_URL,
      clientIds: [STS_AUDIENCE],
    });

    this.role = new Role(this, 'Role', {
      roleName: 'GitHubDeployRole',
      maxSessionDuration: Duration.hours(1),
      assumedBy: new WebIdentityPrincipal(provider.oidcProviderArn, {
        StringEquals: {
          [`${GITHUB_OIDC_HOST}:aud`]: STS_AUDIENCE,
          [`${GITHUB_OIDC_HOST}:sub`]: `${props.subjectPrefix}:environment:production`,
        },
      }),
    });

    this.role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['sts:AssumeRole'],
        resources: [
          `arn:aws:iam::${stack.account}:role/cdk-${CDK_BOOTSTRAP_QUALIFIER}-*-${stack.account}-${REGION}`,
        ],
      }),
    );
    this.role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['cloudformation:DescribeStacks'],
        resources: [stack.stackId],
      }),
    );
    this.role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['s3:ListBucket'],
        resources: [props.webBucket.bucketArn],
      }),
    );
    this.role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['s3:PutObject', 's3:DeleteObject'],
        resources: [props.webBucket.arnForObjects('*')],
      }),
    );
    this.role.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['cloudfront:CreateInvalidation'],
        resources: [
          stack.formatArn({
            service: 'cloudfront',
            region: '',
            resource: 'distribution',
            resourceName: props.distribution.distributionId,
          }),
        ],
      }),
    );
  }
}
