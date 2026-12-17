export interface ProxyEnv {
  QA_API_ORIGIN?: string;
}

type FetchImpl = (input: string, init: RequestInit) => Promise<Response>;

const UNAVAILABLE_MESSAGE = 'El servicio no está disponible en este momento.';

function envelopeError(status: number, code: string, traceId: string): Response {
  const body = { status, meta: { traceId }, code, message: UNAVAILABLE_MESSAGE, data: null };
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'x-trace-id': traceId },
  });
}

/** Forwards `/api/*` to the QA API so the browser keeps a single origin. */
export async function proxyRequest(
  request: Request,
  env: ProxyEnv,
  fetchImpl: FetchImpl,
): Promise<Response> {
  const traceId = request.headers.get('x-trace-id') ?? crypto.randomUUID();
  const origin = env.QA_API_ORIGIN?.replace(/\/+$/, '');
  if (!origin) {
    return envelopeError(500, 'PROXY_NOT_CONFIGURED', traceId);
  }

  const incoming = new URL(request.url);
  const target = `${origin}${incoming.pathname}${incoming.search}`;

  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.set('x-trace-id', traceId);
  const clientIp = request.headers.get('cf-connecting-ip');
  if (clientIp) headers.set('x-forwarded-for', clientIp);
  headers.set('x-forwarded-proto', 'https');

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  try {
    return await fetchImpl(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });
  } catch {
    return envelopeError(502, 'UPSTREAM_UNAVAILABLE', traceId);
  }
}
