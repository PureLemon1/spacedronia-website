// Cloudflare Worker entry router (empty scaffold for future API routes)
import { corsHeaders, jsonResponse } from './http.js';
import { handleHealth } from './routes/health.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = (env && env.ALLOWED_ORIGIN) || '*';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return handleHealth(env, origin);
    }

    return jsonResponse({ error: 'Not Found' }, 404, origin);
  },
};
