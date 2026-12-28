import type { Env } from './functions/api/[[path]]';
import { onRequest } from './functions/api/[[path]]';

const GITHUB_PAGES_URL = 'https://masoudmashhadian.github.io/sadra-gasht/';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Health check endpoint
    if (url.pathname === '/health') {
      return new Response(
        JSON.stringify({ ok: true, service: 'sadra-gasht-api', frontend: GITHUB_PAGES_URL }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    // Proxy story endpoints through the already-used API hostname.
    if (url.pathname.startsWith('/stories-api/')) {
      const service = (env as unknown as { ANNOUNCEMENTS_API?: Fetcher }).ANNOUNCEMENTS_API;
      if (!service) return new Response(JSON.stringify({ error: 'سرویس استوری موقتاً در دسترس نیست.' }), { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' } });
      const target = new URL(request.url);
      target.pathname = target.pathname.slice('/stories-api'.length) || '/';
      return service.fetch(new Request(target.toString(), request as unknown as RequestInit));
    }

    // API endpoints backed by Cloudflare KV
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return (onRequest as unknown as (ctx: { request: Request; env: Env }) => Promise<Response>)({
        request,
        env,
      });
    }

    // Redirect browser visits on the worker root to GitHub Pages
    return Response.redirect(GITHUB_PAGES_URL, 302);
  },
};
