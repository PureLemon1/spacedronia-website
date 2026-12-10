// Cloudflare Worker entry router
import { corsHeaders, jsonResponse } from './http.js';
import { handleHealth } from './routes/health.js';
import {
  handleBlueprintThumb,
  handleCreateBlueprint,
  handleDownloadBlueprint,
  handleListBlueprints,
  handleVoteBlueprint,
} from './routes/blueprints.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = (env && env.ALLOWED_ORIGIN) || '*';
    const pathname = url.pathname.replace(/\/+$/, '');

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (pathname === '/api/health' && request.method === 'GET') {
      return handleHealth(env, origin);
    }

    if (pathname === '/api/blueprints' && request.method === 'GET') {
      return handleListBlueprints(request, env, origin);
    }

    if (pathname === '/api/blueprints' && request.method === 'POST') {
      return handleCreateBlueprint(request, env, origin);
    }

    const dlMatch = /^\/api\/blueprints\/([a-f0-9]{8,32})\/download$/.exec(pathname);
    if (dlMatch && request.method === 'GET') {
      return handleDownloadBlueprint(dlMatch[1], env, origin);
    }

    const thumbMatch = /^\/api\/blueprints\/([a-f0-9]{8,32})\/thumb$/.exec(pathname);
    if (thumbMatch && request.method === 'GET') {
      return handleBlueprintThumb(thumbMatch[1], env, origin);
    }

    const voteMatch = /^\/api\/blueprints\/([a-f0-9]{8,32})\/vote$/.exec(pathname);
    if (voteMatch && request.method === 'POST') {
      return handleVoteBlueprint(voteMatch[1], request, env, origin);
    }

    return jsonResponse({ error: 'Not Found' }, 404, origin);
  },
};
