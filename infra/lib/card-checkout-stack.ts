import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

import { ApiServiceConstruct } from './constructs/api-service';
import { DatabaseConstruct } from './constructs/database';
import { NetworkConstruct } from './constructs/network';

export class CardCheckoutStack extends Stack {
  readonly network: NetworkConstruct;
  readonly database: DatabaseConstruct;
  readonly api: ApiServiceConstruct;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    this.network = new NetworkConstruct(this, 'Network');
    this.database = new DatabaseConstruct(this, 'Database', { vpc: this.network.vpc });

    this.api = new ApiServiceConstruct(this, 'Api', {
      vpc: this.network.vpc,
      databaseSecret: this.database.secret,
      databaseSecurityGroup: this.database.securityGroup,
      corsOrigin: String(this.node.tryGetContext('corsOrigin') ?? 'https://localhost'),
      cloudfrontPrefixListId: String(
        this.node.tryGetContext('cloudfrontPrefixListId') ?? 'pl-3b927c52',
      ),
    });

    new CfnOutput(this, 'DatabaseSecretArn', { value: this.database.secret.secretArn });
    new CfnOutput(this, 'DatabaseInstanceId', { value: this.database.instance.instanceIdentifier });
    new CfnOutput(this, 'ClusterName', { value: this.api.cluster.clusterName });
    new CfnOutput(this, 'ApiServiceName', { value: this.api.service.serviceName });
    new CfnOutput(this, 'ProviderSecretArn', { value: this.api.providerSecret.secretArn });
    new CfnOutput(this, 'LoadBalancerDnsName', {
      value: this.api.loadBalancer.loadBalancerDnsName,
    });
    new CfnOutput(this, 'ApiLogGroupName', { value: this.api.logGroup.logGroupName });
  }
}
