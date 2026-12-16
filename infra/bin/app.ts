import { App, Tags } from 'aws-cdk-lib';

import { CardCheckoutStack } from '../lib/card-checkout-stack';

export const STACK_NAME = 'CardCheckoutStack';

export function createApp(): App {
  const app = new App();
  // Region only, no account: synth never calls AWS (AZs resolve through Fn::GetAZs).
  new CardCheckoutStack(app, STACK_NAME, { env: { region: 'us-east-1' } });
  Tags.of(app).add('project', 'card-checkout');
  return app;
}

/* istanbul ignore next -- entrypoint only runs under `cdk synth` */
if (require.main === module) {
  createApp().synth();
}
