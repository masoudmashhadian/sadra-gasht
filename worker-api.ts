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
