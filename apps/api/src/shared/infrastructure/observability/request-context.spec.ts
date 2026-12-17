import { requestContext } from './request-context';

describe('requestContext', () => {
  it('has no trace id outside a run', () => {
    expect(requestContext.getTraceId()).toBeUndefined();
  });

  it('exposes the trace id inside sync and async code', async () => {
    await requestContext.run('abc', async () => {
      expect(requestContext.getTraceId()).toBe('abc');
      await new Promise((resolve) => setTimeout(resolve, 1));
      expect(requestContext.getTraceId()).toBe('abc');
    });
  });

  it('isolates concurrent runs', async () => {
    const read = (id: string): Promise<string | undefined> =>
      requestContext.run(id, async () => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        return requestContext.getTraceId();
      });
    expect(await Promise.all([read('a'), read('b')])).toEqual(['a', 'b']);
  });
});
