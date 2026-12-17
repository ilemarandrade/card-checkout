import { getEnvelope } from './get-envelope';
import { envelope, TRACE_ID } from '../../../test/api-fixtures';
import { respond, useFakeAdapter } from '../../../test/fake-adapter';

const pagination = { page: 1, limit: 10, total: 1, totalPages: 1, hasNext: false };
const handler = jest.fn();

describe('getEnvelope', () => {
  useFakeAdapter(handler);

  it('returns data, pagination and traceId and sends baseURL, params and trace header', async () => {
    handler.mockImplementation((config) => respond(config, 200, envelope([1], { pagination })));
    const result = await getEnvelope<number[]>('/products', { params: { page: 1, limit: 10 } });
    expect(result).toEqual({ data: [1], pagination, traceId: TRACE_ID });
    const config = handler.mock.calls[0][0];
    expect(config.baseURL).toBe('/api');
    expect(config.url).toBe('/products');
    expect(config.params).toEqual({ page: 1, limit: 10 });
    expect(config.headers.get('X-Trace-Id')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('omits pagination when the envelope has none', async () => {
    handler.mockImplementation((config) => respond(config, 200, envelope({ a: 1 })));
    expect(await getEnvelope('/x')).toEqual({ data: { a: 1 }, traceId: TRACE_ID });
  });
});
