/** @jest-environment node */
import { onRequest } from './[[path]]';

describe('api pages function', () => {
  afterEach(() => jest.restoreAllMocks());

  it('proxies through the global fetch', async () => {
    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('ok'));
    const response = await onRequest({
      request: new Request('https://web.test/api/health'),
      env: { QA_API_ORIGIN: 'https://qa.example' },
    });
    expect(spy).toHaveBeenCalledWith('https://qa.example/api/health', expect.any(Object));
    expect(await response.text()).toBe('ok');
  });
});
