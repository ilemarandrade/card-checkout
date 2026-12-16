import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { createApp, STACK_NAME } from '../../bin/app';
import type { CardCheckoutStack } from '../card-checkout-stack';

const app = createApp();
const stack = app.node.findChild(STACK_NAME) as CardCheckoutStack;
const template = Template.fromStack(stack);

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    found.push(full);
    if (statSync(full).isDirectory()) walk(full, found);
  }
  return found;
}

describe('ApiServiceConstruct', () => {
  it('opens the ALB security group only to the CloudFront prefix list', () => {
    const all = [
      ...Object.values(template.findResources('AWS::EC2::SecurityGroupIngress')),
      ...Object.values(template.findResources('AWS::EC2::SecurityGroup')).flatMap(
        (g) => g.Properties.SecurityGroupIngress ?? [],
      ),
    ];
    const port80 = all.map((r) => r.Properties ?? r).filter((r) => r.FromPort === 80);
    expect(port80).toHaveLength(1);
    expect(port80[0].SourcePrefixListId).toBe('pl-3b927c52');
    expect(port80[0].CidrIp).toBeUndefined();
    for (const rule of all.map((r) => r.Properties ?? r)) {
      expect(rule.CidrIp).toBeUndefined();
    }
  });

  it('answers 403 by default and forwards only with the origin header', () => {
    template.hasResourceProperties('AWS::ElasticLoadBalancingV2::Listener', {
      Port: 80,
      DefaultActions: [
        Match.objectLike({
          Type: 'fixed-response',
          FixedResponseConfig: Match.objectLike({ StatusCode: '403' }),
        }),
      ],
    });
    template.hasResourceProperties('AWS::ElasticLoadBalancingV2::ListenerRule', {
      Conditions: [
        Match.objectLike({
          Field: 'http-header',
          HttpHeaderConfig: Match.objectLike({ HttpHeaderName: 'X-Origin-Verify' }),
        }),
      ],
    });
  });

  it('health-checks the target group on /api/health at port 3000', () => {
    template.hasResourceProperties('AWS::ElasticLoadBalancingV2::TargetGroup', {
      HealthCheckPath: '/api/health',
      Port: 3000,
    });
  });

  it('runs one Fargate Spot task with a public IP and a rollback circuit breaker', () => {
    template.hasResourceProperties('AWS::ECS::Service', {
      DesiredCount: 1,
      CapacityProviderStrategy: [Match.objectLike({ CapacityProvider: 'FARGATE_SPOT' })],
      LaunchType: Match.absent(),
      NetworkConfiguration: {
        AwsvpcConfiguration: Match.objectLike({ AssignPublicIp: 'ENABLED' }),
      },
      DeploymentConfiguration: Match.objectLike({
        DeploymentCircuitBreaker: { Enable: true, Rollback: true },
      }),
      HealthCheckGracePeriodSeconds: 60,
    });
  });

  it('sizes the task at 256 CPU / 512 MB and keeps secrets out of the environment', () => {
    template.hasResourceProperties('AWS::ECS::TaskDefinition', {
      Cpu: '256',
      Memory: '512',
      ContainerDefinitions: [
        Match.objectLike({
          Environment: Match.arrayWith([
            { Name: 'PORT', Value: '3000' },
            { Name: 'DB_SSL', Value: 'true' },
          ]),
          Secrets: Match.arrayWith([
            Match.objectLike({ Name: 'DB_PASSWORD', ValueFrom: Match.anyValue() }),
            Match.objectLike({ Name: 'PAYMENT_PROVIDER_PRIVATE_KEY', ValueFrom: Match.anyValue() }),
          ]),
        }),
      ],
    });
    const tasks = Object.values(template.findResources('AWS::ECS::TaskDefinition'));
    for (const task of tasks) {
      for (const container of task.Properties.ContainerDefinitions) {
        const names = container.Environment.map((e: { Name: string }) => e.Name);
        expect(names).not.toContain('DB_PASSWORD');
        expect(names).not.toContain('PAYMENT_PROVIDER_PRIVATE_KEY');
      }
    }
  });

  it('keeps logs for one week', () => {
    template.hasResourceProperties('AWS::Logs::LogGroup', { RetentionInDays: 7 });
  });

  it('creates the provider secret with placeholders and a generated origin secret', () => {
    template.hasResourceProperties('AWS::SecretsManager::Secret', {
      Name: 'card-checkout/payment-provider',
    });
    template.hasResourceProperties('AWS::SecretsManager::Secret', {
      GenerateSecretString: Match.objectLike({ PasswordLength: 32, ExcludePunctuation: true }),
    });
  });

  it('enables Fargate capacity providers on the cluster', () => {
    template.resourceCountIs('AWS::ECS::Cluster', 1);
    template.hasResourceProperties('AWS::ECS::ClusterCapacityProviderAssociations', {
      CapacityProviders: Match.arrayWith(['FARGATE', 'FARGATE_SPOT']),
    });
  });

  it('accepts context overrides for CORS and the prefix list', () => {
    const custom = new App({
      context: { corsOrigin: 'https://example.test', cloudfrontPrefixListId: 'pl-custom' },
    });
    const { CardCheckoutStack: Stk } = jest.requireActual('../card-checkout-stack');
    const s: Stack = new Stk(custom, 'Custom', { env: { region: 'us-east-1' } });
    const t = Template.fromStack(s);
    t.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: [
        Match.objectLike({
          Environment: Match.arrayWith([{ Name: 'CORS_ORIGIN', Value: 'https://example.test' }]),
        }),
      ],
    });
    t.hasResourceProperties('AWS::EC2::SecurityGroupIngress', {
      SourcePrefixListId: 'pl-custom',
      FromPort: 80,
    });
  });

  it('excludes cdk.out and .local from the image asset', () => {
    const assembly = app.synth();
    const assetDirs = readdirSync(assembly.directory).filter((n) => n.startsWith('asset.'));
    const imageDir = assetDirs
      .map((n) => join(assembly.directory, n))
      .find((d) => existsSync(join(d, 'apps', 'api', 'Dockerfile')));
    expect(imageDir).toBeDefined();
    const files = walk(imageDir as string).map((f) => f.slice((imageDir as string).length));
    expect(files.some((f) => f.startsWith('/infra/cdk.out'))).toBe(false);
    expect(files.some((f) => f.startsWith('/.local'))).toBe(false);
    expect(files.some((f) => f.includes('/node_modules'))).toBe(false);
  });
});
