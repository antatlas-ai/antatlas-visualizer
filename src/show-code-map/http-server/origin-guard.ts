import type { MiddlewareHandler } from 'hono';
import { isLocalHostName } from './host-guard.ts';

// A page on another site can send a POST to 127.0.0.1 (for example, a form). The browser then sends
// the local Host, so the host guard does not stop it. The browser also sends the Origin of that page:
// refuse a request that changes data when its Origin is not local. A request without an Origin does
// not come from a page in a browser.
export const originGuard: MiddlewareHandler = async (context, next) => {
  const origin = context.req.header('origin');
  if (origin !== undefined && !isLocalOrigin(origin)) {
    return context.json({ error: 'forbidden origin' }, 403);
  }
  await next();
};

function isLocalOrigin(origin: string): boolean {
  try {
    return isLocalHostName(new URL(origin).hostname);
  } catch {
    // `null` (a sandboxed page or a local file) and other values that are not a URL.
    return false;
  }
}
