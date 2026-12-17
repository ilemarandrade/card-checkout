/** Minimal structural views of the Express objects, so `interfaces/` needs no extra type packages. */
export interface HttpRequest {
  method: string;
  url: string;
  originalUrl?: string;
  headers: Record<string, string | string[] | undefined>;
  traceId?: string;
  startedAt?: number;
}

export interface HttpResponse {
  statusCode: number;
  status(code: number): HttpResponse;
  json(body: unknown): unknown;
  setHeader(name: string, value: string): unknown;
}
