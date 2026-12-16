import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { createApp, STACK_NAME } from '../../bin/app';
import { CardCheckoutStack } from '../card-checkout-stack';

const app = createApp({ PAYMENT_PROVIDER_ORIGIN: 'https://provider.example' });
const template = Template.fromStack(app.node.findChild(STACK_NAME) as CardCheckoutStack);

describe('GitHubDeployRoleConstruct', () => {
  it('creates the GitHub OIDC provider', () => {
    template.hasResourceProperties('AWS::IAM::OIDCProvider', {
      Url: 'https://token.actions.githubusercontent.com',
      ClientIdList: ['sts.amazonaws.com'],
    });
  });

  it('trusts only the production environment of this repo, without wildcards', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'GitHubDeployRole',
      MaxSessionDuration: 3600,
      AssumeRolePolicyDocument: {
        Statement: [
          Match.objectLike({
            Action: 'sts:AssumeRoleWithWebIdentity',
            Condition: {
              StringEquals: {
                'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
                'token.actions.githubusercontent.com:sub':
                  'repo:ilemarandrade@49600555/card-checkout@1498577429:environment:production',
              },
            },
          }),
        ],
      },
    });
  });

  it('accepts a context override for the subject prefix', () => {
    const custom = new App({ context: { githubSubjectPrefix: 'repo:other@1/card-checkout@2' } });
    const t = Template.fromStack(
      new CardCheckoutStack(custom, 'Custom', {
        env: { region: 'us-east-2' },
        paymentProviderOrigin: 'https://provider.example',
      }),
    );
    t.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [
          Match.objectLike({
            Condition: {
              StringEquals: Match.objectLike({
                'token.actions.githubusercontent.com:sub':
                  'repo:other@1/card-checkout@2:environment:production',
              }),
            },
          }),
        ],
      },
    });
  });

  it('grants least privilege and nothing on Secrets Manager', () => {
    const policies = Object.values(template.findResources('AWS::IAM::Policy'));
    const role = policies.find((p) =>
      JSON.stringify(p.Properties.PolicyDocument).includes('cloudfront:CreateInvalidation'),
    );
    expect(role).toBeDefined();
    const statements = role?.Properties.PolicyDocument.Statement as {
      Action: string | string[];
    }[];
    const actions = statements.flatMap((s) => (Array.isArray(s.Action) ? s.Action : [s.Action]));
    expect(actions).toEqual(
      expect.arrayContaining([
        'sts:AssumeRole',
        'cloudformation:DescribeStacks',
        's3:ListBucket',
        's3:PutObject',
        's3:DeleteObject',
        'cloudfront:CreateInvalidation',
      ]),
    );
    const assumeRole = JSON.stringify(statements.find((s) => s.Action === 'sts:AssumeRole'));
    expect(assumeRole).toContain('-us-east-2');
    expect(assumeRole).not.toContain('us-east-1');
    for (const action of actions) {
      expect(action).not.toBe('*');
      expect(action.startsWith('secretsmanager:')).toBe(false);
    }
  });

  it('exposes GitHubDeployRoleArn', () => {
    template.hasOutput('GitHubDeployRoleArn', {});
  });
});
