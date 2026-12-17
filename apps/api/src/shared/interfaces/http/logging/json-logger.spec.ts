import { JsonLogger } from './json-logger';
import { requestContext } from '../../../infrastructure/observability/request-context';

describe('JsonLogger', () => {
  let lines: Record<string, unknown>[];
  let spy: jest.SpyInstance;

  beforeEach(() => {
    lines = [];
    spy = jest.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
      lines.push(JSON.parse(String(chunk)) as Record<string, unknown>);
      return true;
    });
  });

  afterEach(() => spy.mockRestore());

  it('writes a JSON line per level with an ISO time', () => {
    const logger = new JsonLogger();
    logger.log('a');
    logger.warn('b');
    logger.error('c');
    logger.debug('d');
    logger.verbose('e');
    expect(lines.map((l) => [l.level, l.message])).toEqual([
      ['info', 'a'],
      ['warn', 'b'],
      ['error', 'c'],
      ['debug', 'd'],
      ['verbose', 'e'],
    ]);
    expect(new Date(String(lines[0]?.time)).toISOString()).toBe(lines[0]?.time);
    expect(lines[0] ?? {}).not.toHaveProperty('traceId');
  });

  it('includes the traceId from the request context', () => {
    requestContext.run('trace-1', () => new JsonLogger().log('inside'));
    expect(lines[0]?.traceId).toBe('trace-1');
  });

  it('merges object messages, the context and the error stack', () => {
    const logger = new JsonLogger();
    logger.log({ message: 'x', method: 'GET' }, 'Http');
    logger.error('boom', 'Error: boom\n    at x', 'Ctx');
    expect(lines[0]).toMatchObject({ message: 'x', method: 'GET', context: 'Http' });
    expect(lines[1]).toMatchObject({ stack: 'Error: boom\n    at x', context: 'Ctx' });
  });

  it('survives unserializable entries', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    new JsonLogger().log(circular);
    expect(lines[0]?.message).toBe('unserializable log entry');
  });
});
