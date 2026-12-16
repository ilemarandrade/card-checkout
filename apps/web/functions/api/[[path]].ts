import { type ProxyEnv, proxyRequest } from '../lib/proxy';

export const onRequest = (context: { request: Request; env: ProxyEnv }): Promise<Response> =>
  proxyRequest(context.request, context.env, fetch);
