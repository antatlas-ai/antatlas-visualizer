import type { MiddlewareHandler } from 'hono';

// A page on another site can send a POST to 127.0.0.1 (for example, a form). The browser then sends
// the local Host, so the host guard does not stop it. Another local service (another port) can do
// the same. The browser also sends the Origin of that page: a request that changes data must come
// from the page of this server, `http://` and the Host of the request. The dev server of Vite keeps
// the Host when it sends a request to this server (`changeOrigin: false` in `vite.config.ts`).
// A request without an Origin does not come from a page in a browser.
export const originGuard: MiddlewareHandler = async (context, next) => {
  const origin = context.req.header('origin');
  if (origin !== undefined && !isSameOrigin(origin, context.req.header('host'))) {
    return context.json({ error: 'forbidden origin' }, 403);
  }
  await next();
};

function isSameOrigin(origin: string, hostHeader: string | undefined): boolean {
  if (!hostHeader) return false;
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' && url.host === hostHeader.toLowerCase();
  } catch {
    // `null` (a sandboxed page or a local file) and other values that are not a URL.
    return false;
  }
}
