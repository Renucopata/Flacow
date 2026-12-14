import type { HttpBindings } from '@hono/node-server';

/** Set by the server from the real connection, never taken from the client. */
export const CLIENT_IP_HEADER = 'x-app-client-ip';

type Fetch = (request: Request, env?: object) => Response | Promise<Response>;

export const withClientIp = (fetch: Fetch, trustProxy: boolean) => (request: Request, env: object) => {
  const headers = new Headers(request.headers);
  const forwarded = trustProxy ? headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() : undefined;
  const direct = 'incoming' in env ? (env as HttpBindings).incoming.socket.remoteAddress : undefined;
  headers.set(CLIENT_IP_HEADER, forwarded || direct || 'unknown');
  return fetch(new Request(request, { headers }), env);
};
