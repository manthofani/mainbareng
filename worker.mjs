import { api } from './api.mjs';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    // Vercel proxies /api to this Worker; retain same-origin CSRF validation.
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin && origin !== env.SITE_ORIGIN) {
      return Response.json({error:'Origin tidak diizinkan.'}, {status:403});
    }
    if (origin === env.SITE_ORIGIN) {
      const forwarded = new URL(url.pathname + url.search, env.SITE_ORIGIN);
      request = new Request(forwarded, request);
    }
    return api(request, env.DB, env.BUCKET);
  }
};
