import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { Match, Template } from 'aws-cdk-lib/assertions';

import { createApp, readProviderOrigin, STACK_NAME } from '../../bin/app';
import type { CardCheckoutStack } from '../card-checkout-stack';

const repoRoot = join(__dirname, '..', '..', '..');
const PROVIDER = 'https://provider.example';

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

const app = createApp({ PAYMENT_PROVIDER_ORIGIN: PROVIDER });
const stack = app.node.findChild(STACK_NAME) as CardCheckoutStack;
const template = Template.fromStack(stack);

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function distributionConfig(): Json {
  const [dist] = Object.values(template.findResources('AWS::CloudFront::Distribution'));
  return dist?.Properties.DistributionConfig;
}

describe('WebDistributionConstruct', () => {
  it('keeps the web bucket fully private, encrypted and TLS-only', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: Match.objectLike({
        ServerSideEncryptionConfiguration: Match.anyValue(),
      }),
    });
    template.hasResourceProperties('AWS::S3::BucketPolicy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: 'Deny',
            Condition: { Bool: { 'aws:SecureTransport': 'false' } },
          }),
        ]),
      },
    });
  });

  it('reads the bucket only through an origin access control of this distribution', () => {
    template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
    const policies = Object.values(template.findResources('AWS::S3::BucketPolicy'));
    const statements = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);
    const reads = statements.filter(
      (s: Json) => s.Principal?.Service === 'cloudfront.amazonaws.com',
    );
    expect(reads).toHaveLength(1);
    expect(reads[0].Condition.StringEquals['AWS:SourceArn']).toBeDefined();
    expect(JSON.stringify(reads[0].Condition)).toContain('Distribution');
  });

  it('redirects the web behavior to https and rewrites SPA routes', () => {
    const behavior = distributionConfig().DefaultCacheBehavior;
    expect(behavior.ViewerProtocolPolicy).toBe('redirect-to-https');
    expect(behavior.Compress).toBe(true);
    expect(behavior.FunctionAssociations).toEqual([
      expect.objectContaining({ EventType: 'viewer-request' }),
    ]);
    template.hasResourceProperties('AWS::CloudFront::Function', {
      FunctionConfig: Match.objectLike({ Runtime: 'cloudfront-js-2.0' }),
    });
  });

  it('sends /api/* to the ALB over http with the verify header, never cached, POST allowed', () => {
    const config = distributionConfig();
    const api = config.CacheBehaviors.find((b: Json) => b.PathPattern === '/api/*');
    expect(api.ViewerProtocolPolicy).toBe('https-only');
    expect(api.AllowedMethods).toEqual(
      expect.arrayContaining(['GET', 'HEAD', 'OPTIONS', 'PUT', 'PATCH', 'POST', 'DELETE']),
    );
    // Managed policy ids: CachingDisabled and AllViewerExceptHostHeader.
    expect(api.CachePolicyId).toBe('4135ea2d-6df8-44a3-9df3-4b5a84be39ad');
    expect(api.OriginRequestPolicyId).toBe('b689b0a8-53d0-40ab-baf2-68738e2966ac');
    const origin = config.Origins.find((o: Json) => o.Id === api.TargetOriginId);
    expect(origin.CustomOriginConfig.OriginProtocolPolicy).toBe('http-only');
    expect(origin.OriginCustomHeaders).toEqual([
      expect.objectContaining({ HeaderName: 'X-Origin-Verify' }),
    ]);
  });

  it('has no custom error responses, a root object, HTTP/3 and all price classes', () => {
    const config = distributionConfig();
    expect(config.CustomErrorResponses).toBeUndefined();
    expect(config.DefaultRootObject).toBe('index.html');
    expect(config.HttpVersion).toBe('http2and3');
    expect(config.PriceClass).toBe('PriceClass_All');
  });

  it('applies the security headers policy to both behaviors', () => {
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: Match.objectLike({
        SecurityHeadersConfig: Match.objectLike({
          StrictTransportSecurity: {
            AccessControlMaxAgeSec: 63072000,
            IncludeSubdomains: true,
            Preload: true,
            Override: true,
          },
          ContentSecurityPolicy: {
            ContentSecurityPolicy: Match.stringLikeRegexp(
              `connect-src 'self' ${PROVIDER}; frame-ancestors 'none'`,
            ),
            Override: true,
          },
          FrameOptions: { FrameOption: 'DENY', Override: true },
          ReferrerPolicy: { ReferrerPolicy: 'strict-origin-when-cross-origin', Override: true },
          ContentTypeOptions: { Override: true },
        }),
        CustomHeadersConfig: {
          Items: [
            {
              Header: 'Permissions-Policy',
              Value: 'camera=(), microphone=(), geolocation=(), payment=()',
              Override: true,
            },
          ],
        },
      }),
    });
    const config = distributionConfig();
    const api = config.CacheBehaviors.find((b: Json) => b.PathPattern === '/api/*');
    expect(api.ResponseHeadersPolicyId).toEqual(
      config.DefaultCacheBehavior.ResponseHeadersPolicyId,
    );
  });

  it('points the API CORS origin at the distribution domain', () => {
    template.hasResourceProperties('AWS::ECS::TaskDefinition', {
      ContainerDefinitions: [
        Match.objectLike({
          Environment: Match.arrayWith([
            {
              Name: 'CORS_ORIGIN',
              Value: {
                'Fn::Join': ['', ['https://', { 'Fn::GetAtt': [Match.anyValue(), 'DomainName'] }]],
              },
            },
          ]),
        }),
      ],
    });
  });

  it('never contains a protected term (fails closed without a term list)', () => {
    const terms: string[] = loadTerms();
    const text = JSON.stringify(template.toJSON()).toLowerCase();
    for (const term of terms) {
      expect(text.includes(term.toLowerCase())).toBe(false);
    }
  });
});

describe('spa-rewrite function', () => {
  const source = readFileSync(join(__dirname, '..', 'functions', 'spa-rewrite.js'), 'utf8');
  const handler = runInNewContext(`${source}; handler`) as (e: unknown) => { uri: string };
  const run = (uri: string): string => handler({ request: { uri } }).uri;

  it('sends extensionless routes to /index.html', () => {
    expect(run('/checkout/summary')).toBe('/index.html');
  });

  it('leaves assets and the root untouched', () => {
    expect(run('/assets/app-1a2b.js')).toBe('/assets/app-1a2b.js');
    expect(run('/')).toBe('/');
  });
});

describe('readProviderOrigin', () => {
  it('names only the variable when it is missing or blank', () => {
    expect(() => readProviderOrigin({})).toThrow('PAYMENT_PROVIDER_ORIGIN');
    expect(() => readProviderOrigin({ PAYMENT_PROVIDER_ORIGIN: '  ' })).toThrow(
      /^Missing required environment variable PAYMENT_PROVIDER_ORIGIN$/,
    );
  });

  it('returns the trimmed value', () => {
    expect(readProviderOrigin({ PAYMENT_PROVIDER_ORIGIN: ` ${PROVIDER} ` })).toBe(PROVIDER);
  });
});
