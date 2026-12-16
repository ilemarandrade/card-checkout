import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

import { ApiServiceConstruct } from './constructs/api-service';
import { DatabaseConstruct } from './constructs/database';
import { GitHubDeployRoleConstruct } from './constructs/github-deploy-role';
import { NetworkConstruct } from './constructs/network';
import { WebDistributionConstruct } from './constructs/web-distribution';
import { CLOUDFRONT_PREFIX_LIST_ID } from './region';

export interface CardCheckoutStackProps extends StackProps {
  /** Origin (scheme + host) of the payment provider, allowed in the CSP `connect-src`. */
  paymentProviderOrigin: string;
}

export class CardCheckoutStack extends Stack {
  readonly network: NetworkConstruct;
  readonly database: DatabaseConstruct;
  readonly api: ApiServiceConstruct;
  readonly web: WebDistributionConstruct;
  readonly deployRole: GitHubDeployRoleConstruct;

  constructor(scope: Construct, id: string, props: CardCheckoutStackProps) {
    super(scope, id, props);

    this.network = new NetworkConstruct(this, 'Network');
    this.database = new DatabaseConstruct(this, 'Database', { vpc: this.network.vpc });

    this.api = new ApiServiceConstruct(this, 'Api', {
      vpc: this.network.vpc,
      databaseSecret: this.database.secret,
      databaseSecurityGroup: this.database.securityGroup,
      // Placeholder: replaced below by the distribution domain once it exists.
      corsOrigin: 'https://localhost',
      cloudfrontPrefixListId: String(
        this.node.tryGetContext('cloudfrontPrefixListId') ?? CLOUDFRONT_PREFIX_LIST_ID,
      ),
    });

    this.web = new WebDistributionConstruct(this, 'Web', {
      loadBalancer: this.api.loadBalancer,
      originVerifyValue: this.api.originVerifySecret.secretValue.unsafeUnwrap(),
      paymentProviderOrigin: props.paymentProviderOrigin,
    });
    // The distribution domain is only known here, so CORS is closed to it after both exist.
    this.api.container.addEnvironment(
      'CORS_ORIGIN',
      `https://${this.web.distribution.distributionDomainName}`,
    );

    this.deployRole = new GitHubDeployRoleConstruct(this, 'DeployRole', {
      subjectPrefix: String(
        this.node.tryGetContext('githubSubjectPrefix') ??
          'repo:ilemarandrade@49600555/card-checkout@1498577429',
      ),
      webBucket: this.web.bucket,
      distribution: this.web.distribution,
    });

    new CfnOutput(this, 'DatabaseSecretArn', { value: this.database.secret.secretArn });
    new CfnOutput(this, 'DatabaseInstanceId', { value: this.database.instance.instanceIdentifier });
    new CfnOutput(this, 'ClusterName', { value: this.api.cluster.clusterName });
    new CfnOutput(this, 'ApiServiceName', { value: this.api.service.serviceName });
    new CfnOutput(this, 'ProviderSecretArn', { value: this.api.providerSecret.secretArn });
    new CfnOutput(this, 'LoadBalancerDnsName', {
      value: this.api.loadBalancer.loadBalancerDnsName,
    });
    new CfnOutput(this, 'DistributionDomainName', {
      value: this.web.distribution.distributionDomainName,
    });
    new CfnOutput(this, 'DistributionId', { value: this.web.distribution.distributionId });
    new CfnOutput(this, 'WebBucketName', { value: this.web.bucket.bucketName });
    new CfnOutput(this, 'GitHubDeployRoleArn', { value: this.deployRole.role.roleArn });
    new CfnOutput(this, 'ApiLogGroupName', { value: this.api.logGroup.logGroupName });
  }
}
