import { LoggerService } from '@nestjs/common';

import { requestContext } from '../../../infrastructure/observability/request-context';

type Level = 'info' | 'warn' | 'error' | 'debug' | 'verbose';

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return JSON.stringify({ level: 'error', message: 'unserializable log entry' });
  }
}

/** Writes one JSON line per event with level, time, traceId (when in a request), message and extras. */
export class JsonLogger implements LoggerService {
  log(message: unknown, ...optional: unknown[]): void {
    this.write('info', message, optional);
  }

  error(message: unknown, ...optional: unknown[]): void {
    this.write('error', message, optional);
  }

  warn(message: unknown, ...optional: unknown[]): void {
    this.write('warn', message, optional);
  }

  debug(message: unknown, ...optional: unknown[]): void {
    this.write('debug', message, optional);
  }

  verbose(message: unknown, ...optional: unknown[]): void {
    this.write('verbose', message, optional);
  }

  private write(level: Level, message: unknown, optional: unknown[]): void {
    const strings = optional.filter((item): item is string => typeof item === 'string');
    const context = strings.length > 0 ? strings[strings.length - 1] : undefined;
    const stack = level === 'error' && strings.length > 1 ? strings[0] : undefined;
    const base: Record<string, unknown> = {
      level,
      time: new Date().toISOString(),
      traceId: requestContext.getTraceId(),
    };
    const body =
      typeof message === 'object' && message !== null
        ? (message as Record<string, unknown>)
        : { message: String(message) };
    const entry = {
      ...base,
      ...body,
      ...(context ? { context } : {}),
      ...(stack ? { stack } : {}),
    };
    process.stdout.write(`${safeStringify(entry)}\n`);
  }
}
