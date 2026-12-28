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

    // Proxy story endpoints through the API hostname already used by the app.
    if (url.pathname === '/stories-api' || url.pathname.startsWith('/stories-api/')) {
      const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
        'Cache-Control': 'no-store',
      };
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
      const service = (env as unknown as { ANNOUNCEMENTS_API?: Fetcher }).ANNOUNCEMENTS_API;
      if (!service) return new Response(JSON.stringify({ error: 'سرویس استوری موقتاً در دسترس نیست.', code: 'stories_binding_missing' }), { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' } });
      const target = new URL(request.url);
      target.pathname = target.pathname.slice('/stories-api'.length) || '/';
      try {
        // Pass the original Request as the init so POST bodies and Authorization headers
        // are forwarded without serializing or buffering large image payloads.
        const upstream = await service.fetch(new Request(target.toString(), request));
        const headers = new Headers(upstream.headers);
        for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
        return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
      } catch (error) {
        console.error('stories-service-proxy-failed', error);
        return new Response(JSON.stringify({ error: 'ارتباط با سرویس استوری برقرار نشد؛ دوباره تلاش کنید.', code: 'stories_proxy_failed' }), { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' } });
      }
    }

    // API endpoints backed by Cloudflare KV
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try {
        return await (onRequest as unknown as (ctx: { request: Request; env: Env }) => Promise<Response>)({
          request,
          env,
        });
      } catch (error) {
        console.error('api-handler-failed', error);
        return new Response(JSON.stringify({ error: 'خطای داخلی در سرویس مدیریت رخ داد. دوباره تلاش کنید.', code: 'api_internal_error' }), {
          status: 500,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store',
          },
        });
      }
    }

    // Redirect browser visits on the worker root to GitHub Pages
    return Response.redirect(GITHUB_PAGES_URL, 302);
  },
};
