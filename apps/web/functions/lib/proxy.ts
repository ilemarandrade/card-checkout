export interface ProxyEnv {
  QA_API_ORIGIN?: string;
}

type FetchImpl = (input: string, init: RequestInit) => Promise<Response>;

const PROBLEM_JSON = 'application/problem+json';

function problem(status: number, title: string, code: string): Response {
  return new Response(JSON.stringify({ type: 'about:blank', title, status, code }), {
    status,
    headers: { 'content-type': PROBLEM_JSON },
  });
}

/** Forwards `/api/*` to the QA API so the browser keeps a single origin. */
export async function proxyRequest(
  request: Request,
  env: ProxyEnv,
  fetchImpl: FetchImpl,
): Promise<Response> {
  const origin = env.QA_API_ORIGIN?.replace(/\/+$/, '');
  if (!origin) {
    return problem(500, 'Proxy is not configured', 'PROXY_NOT_CONFIGURED');
  }

  const incoming = new URL(request.url);
  const target = `${origin}${incoming.pathname}${incoming.search}`;

  const headers = new Headers(request.headers);
  headers.delete('host');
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
    return problem(502, 'The upstream API is unavailable', 'UPSTREAM_UNAVAILABLE');
  }
}
