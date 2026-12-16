import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

import { DatabaseConstruct } from './constructs/database';
import { NetworkConstruct } from './constructs/network';

export class CardCheckoutStack extends Stack {
  readonly network: NetworkConstruct;
  readonly database: DatabaseConstruct;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    this.network = new NetworkConstruct(this, 'Network');
    this.database = new DatabaseConstruct(this, 'Database', { vpc: this.network.vpc });

    new CfnOutput(this, 'DatabaseSecretArn', { value: this.database.secret.secretArn });
    new CfnOutput(this, 'DatabaseInstanceId', { value: this.database.instance.instanceIdentifier });
  }
}
