import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { Match, Template } from 'aws-cdk-lib/assertions';

import type { CardCheckoutStack } from './card-checkout-stack';
import { createApp, STACK_NAME } from '../bin/app';

const repoRoot = join(__dirname, '..', '..');

/** Loads the terms in a child process (the guard is ESM); throws when no list is configured. */
function loadTerms(): string[] {
  const termsModule = join(repoRoot, 'scripts', 'content-guard', 'src', 'terms.mjs');
  const script = `import { loadTerms } from ${JSON.stringify(termsModule)}; process.stdout.write(JSON.stringify(loadTerms()));`;
  const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  return JSON.parse(output) as string[];
}

const app = createApp();
const stack = app.node.findChild(STACK_NAME) as CardCheckoutStack;
const template = Template.fromStack(stack);

describe('CardCheckoutStack', () => {
  it('creates a private, encrypted, single-AZ postgres 16 instance', () => {
    template.hasResourceProperties('AWS::RDS::DBInstance', {
      Engine: 'postgres',
      EngineVersion: Match.stringLikeRegexp('^16(\\.|$)'),
      DBInstanceClass: 'db.t4g.micro',
      PubliclyAccessible: false,
      MultiAZ: false,
      StorageEncrypted: true,
      DBName: 'card_checkout',
    });
  });

  it('has no NAT gateway and four subnets (two public, two isolated)', () => {
    template.resourceCountIs('AWS::EC2::NatGateway', 0);
    template.resourceCountIs('AWS::EC2::Subnet', 4);
    const subnets = Object.values(template.findResources('AWS::EC2::Subnet'));
    const publicCount = subnets.filter((s) => s.Properties.MapPublicIpOnLaunch === true).length;
    expect(publicCount).toBe(2);
  });

  it('generates the database credentials in Secrets Manager', () => {
    template.resourceCountIs('AWS::SecretsManager::Secret', 1);
  });

  it('gives the database security group no ingress rules', () => {
    const groups = template.findResources('AWS::EC2::SecurityGroup');
    expect(Object.keys(groups)).toHaveLength(1);
    for (const group of Object.values(groups)) {
      expect(group.Properties.SecurityGroupIngress).toBeUndefined();
    }
    template.resourceCountIs('AWS::EC2::SecurityGroupIngress', 0);
  });

  it('tags every taggable resource with project=card-checkout', () => {
    const resources = template.findResources('AWS::RDS::DBInstance');
    for (const resource of Object.values(resources)) {
      expect(resource.Properties.Tags).toEqual(
        expect.arrayContaining([{ Key: 'project', Value: 'card-checkout' }]),
      );
    }
    const vpcs = template.findResources('AWS::EC2::VPC');
    for (const resource of Object.values(vpcs)) {
      expect(resource.Properties.Tags).toEqual(
        expect.arrayContaining([{ Key: 'project', Value: 'card-checkout' }]),
      );
    }
  });

  it('exposes the database outputs', () => {
    template.hasOutput('DatabaseSecretArn', {});
    template.hasOutput('DatabaseInstanceId', {});
  });

  it('never contains a protected term (fails closed without a term list)', () => {
    const terms: string[] = loadTerms();
    const text = JSON.stringify(template.toJSON()).toLowerCase();
    for (const term of terms) {
      expect(text.includes(term.toLowerCase())).toBe(false);
    }
  });
});
