import { App, Tags } from 'aws-cdk-lib';

import { CardCheckoutStack } from '../lib/card-checkout-stack';
import { REGION } from '../lib/region';

export const STACK_NAME = 'CardCheckoutStack';
const PROVIDER_ORIGIN_VAR = 'PAYMENT_PROVIDER_ORIGIN';

/** Reads the provider origin from the env; the error names only the variable, never a value. */
export function readProviderOrigin(env: NodeJS.ProcessEnv): string {
  const value = env[PROVIDER_ORIGIN_VAR]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable ${PROVIDER_ORIGIN_VAR}`);
  }
  return value;
}

export function createApp(env: NodeJS.ProcessEnv): App {
  const app = new App();
  // Region only, no account: synth never calls AWS (AZs resolve through Fn::GetAZs).
  new CardCheckoutStack(app, STACK_NAME, {
    env: { region: REGION },
    paymentProviderOrigin: readProviderOrigin(env),
  });
  Tags.of(app).add('project', 'card-checkout');
  return app;
}

/* istanbul ignore next -- entrypoint only runs under `cdk synth` */
if (require.main === module) {
  try {
    createApp(process.env).synth();
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'synth failed');
    process.exit(1);
  }
}
