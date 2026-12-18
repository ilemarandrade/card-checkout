import { buildOpenApiDocument, OpenApiDocument } from '../../scripts/build-openapi-document';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
const ENVELOPE_KEYS = ['status', 'meta', 'code', 'message', 'data'];
const EXPECTED_PATHS = [
  '/api/health',
  '/api/products',
  '/api/products/{id}',
  '/api/products/{id}/stock',
  '/api/checkout/config',
  '/api/transactions',
  '/api/transactions/{id}',
  '/api/customers/{id}',
  '/api/deliveries/{id}',
];

interface Operation {
  label: string;
  tags: string[];
  operation: Record<string, unknown>;
}

function operationsOf(document: OpenApiDocument): Operation[] {
  return Object.entries(document.paths).flatMap(([path, item]) =>
    METHODS.filter((method) => item[method]).map((method) => {
      const operation = item[method] as Record<string, unknown>;
      return {
        label: `${method.toUpperCase()} ${path}`,
        tags: (operation.tags as string[] | undefined) ?? [],
        operation,
      };
    }),
  );
}

function resolveSchema(
  document: OpenApiDocument,
  schema: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  const ref = schema?.$ref;
  if (typeof ref !== 'string') return schema;
  const name = ref.split('/').pop() as string;
  return document.components.schemas[name] as Record<string, unknown>;
}

function propertyNames(
  document: OpenApiDocument,
  schema: Record<string, unknown> | undefined,
): string[] {
  const resolved = resolveSchema(document, schema);
  if (!resolved) return [];
  const own = Object.keys((resolved.properties as Record<string, unknown> | undefined) ?? {});
  const parts = [
    ...((resolved.allOf as Record<string, unknown>[] | undefined) ?? []),
    ...((resolved.oneOf as Record<string, unknown>[] | undefined) ?? []),
  ];
  return [...own, ...parts.flatMap((part) => propertyNames(document, part))];
}

describe('OpenAPI document completeness', () => {
  let document: OpenApiDocument;
  let operations: Operation[];

  beforeAll(async () => {
    document = await buildOpenApiDocument();
    operations = operationsOf(document);
  });

  it('lists every public path', () => {
    expect(Object.keys(document.paths)).toEqual(expect.arrayContaining(EXPECTED_PATHS));
  });

  it('gives every operation a 2xx and a 4xx response', () => {
    const missing = operations
      .filter(({ operation }) => {
        const codes = Object.keys(operation.responses as Record<string, unknown>);
        return !codes.some((c) => c.startsWith('2')) || !codes.some((c) => c.startsWith('4'));
      })
      .map(({ label }) => label);
    expect(missing).toEqual([]);
  });

  it('gives every response an example', () => {
    const missing = operations.flatMap(({ label, operation }) =>
      Object.entries(operation.responses as Record<string, Record<string, unknown>>).flatMap(
        ([code, response]) => {
          const content = (response.content ?? {}) as Record<string, Record<string, unknown>>;
          const media = Object.values(content);
          const ok = media.length > 0 && media.every((m) => m.example ?? m.examples);
          return ok ? [] : [`${label} ${code}`];
        },
      ),
    );
    expect(missing).toEqual([]);
  });

  it('gives every response schema the envelope keys', () => {
    const missing = operations.flatMap(({ label, operation }) =>
      Object.entries(operation.responses as Record<string, Record<string, unknown>>).flatMap(
        ([code, response]) => {
          const content = (response.content ?? {}) as Record<
            string,
            { schema?: Record<string, unknown> }
          >;
          const names = Object.values(content).flatMap((m) => propertyNames(document, m.schema));
          return ENVELOPE_KEYS.every((key) => names.includes(key)) ? [] : [`${label} ${code}`];
        },
      ),
    );
    expect(missing).toEqual([]);
  });

  it('requires the Idempotency-Key header on POST /api/transactions', () => {
    const post = document.paths['/api/transactions']?.post as {
      parameters?: { name: string; in: string; required?: boolean }[];
    };
    const header = post.parameters?.find((p) => p.in === 'header' && p.name === 'Idempotency-Key');
    expect(header?.required).toBe(true);
  });

  it('names every operationId as <Tag>_<action>', () => {
    const invalid = operations
      .filter(({ operation, tags }) => {
        const id = operation.operationId;
        return (
          typeof id !== 'string' ||
          !tags.some((tag) => id.startsWith(`${tag}_`) && id.length > tag.length + 1)
        );
      })
      .map(({ label }) => label);
    expect(invalid).toEqual([]);
  });
});
