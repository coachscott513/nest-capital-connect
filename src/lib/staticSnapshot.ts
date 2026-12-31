/**
 * Build-time HTML for /biz and /companies hub pages is replaced when React mounts. main.tsx keeps a copy of that
 * server-written content first, so a page can keep showing its real facts while data loads or after a transient
 * failure, and so the server's head tags stay in place until the app's identical tags take over.
 */
interface Snapshot { path: string; html: string }
declare global { interface Window { __NEST_STATIC__?: Snapshot | null } }

const norm = (p: string) => p.replace(/\/+$/, '') || '/';

export function captureStaticSnapshot() {
  if (typeof window === 'undefined') return;
  const el = document.querySelector('#root > [data-biz-static]');
  window.__NEST_STATIC__ = el ? { path: norm(window.location.pathname), html: el.innerHTML } : null;
}

/** Server-written body for exactly this path, or null after any client navigation. */
export function staticSnapshotFor(pathname: string): string | null {
  if (typeof window === 'undefined') return null;
  const s = window.__NEST_STATIC__;
  return s && s.path === norm(pathname) ? s.html : null;
}

/** Remove the server-written head tags once the app owns the head (or the document has moved to another page). */
export function dropStaticHead() {
  if (typeof document === 'undefined') return;
  document.head.querySelectorAll('[data-biz-static]').forEach(n => n.remove());
}
