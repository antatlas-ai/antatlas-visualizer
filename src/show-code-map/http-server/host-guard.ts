import type { MiddlewareHandler } from 'hono';

// The server binds to 127.0.0.1 and shows the code of a local repo. A web page on another site
// can still point a DNS name at 127.0.0.1 (DNS rebinding). Refuse every Host that is not local.
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

export function parseHostName(hostHeader: string | undefined): string {
  if (!hostHeader) return '';
  if (hostHeader.startsWith('[')) return hostHeader.slice(0, hostHeader.indexOf(']') + 1);
  return hostHeader.split(':')[0] ?? '';
}

/** True for `127.0.0.1`, `localhost` and `[::1]`. */
export function isLocalHostName(hostName: string): boolean {
  return LOCAL_HOSTS.has(hostName.toLowerCase());
}

export const hostGuard: MiddlewareHandler = async (context, next) => {
  if (!isLocalHostName(parseHostName(context.req.header('host')))) {
    return context.json({ error: 'forbidden host' }, 403);
  }
  await next();
};
