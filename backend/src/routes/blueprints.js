// Blueprints API routes for Cloudflare Worker + D1 (zero-cost free tier design)
import { corsHeaders, jsonResponse } from '../http.js';
import {
  DANGEROUS_TEXT_RE,
  sanitizeDownloadFilename,
  validateSpacedroniaBlueprint,
  validateThumbnailDataUrl,
} from '../services/blueprintValidator.js';

function submissionsAllowed(env) {
  return Boolean(env && env.ALLOW_SUBMISSIONS === 'true');
}

async function hashIdentity(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const salt = (env && env.VOTE_SALT) || 'spacedronia-v002-salt';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${salt}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

function generateId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function handleListBlueprints(request, env, origin) {
  const allowed = submissionsAllowed(env);
  if (!env || !env.DB) {
    return jsonResponse(
      { uploadsEnabled: allowed, votingEnabled: allowed, blueprints: [] },
      200,
      origin
    );
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const sort = url.searchParams.get('sort') || 'top';

  const orderMap = {
    top: 'score DESC, upvotes DESC, created_at DESC',
    new: 'created_at DESC',
    old: 'created_at ASC',
    name: 'ship_name_lower ASC',
  };
  const orderSql = orderMap[sort] || orderMap.top;

  let rows;
  if (q) {
    const like = `%${q}%`;
    const res = await env.DB.prepare(
      `SELECT id, ship_name, creator_name, description, part_count, subgrid_count, version,
              upvotes, downvotes, score, downloads, created_at
       FROM blueprints
       WHERE ship_name_lower LIKE ? OR lower(creator_name) LIKE ? OR lower(description) LIKE ?
       ORDER BY ${orderSql}
       LIMIT 100`
    )
      .bind(like, like, like)
      .all();
    rows = res.results || [];
  } else {
    const res = await env.DB.prepare(
      `SELECT id, ship_name, creator_name, description, part_count, subgrid_count, version,
              upvotes, downvotes, score, downloads, created_at
       FROM blueprints
       ORDER BY ${orderSql}
       LIMIT 100`
    ).all();
    rows = res.results || [];
  }

  const voterHash = await hashIdentity(request, env);
  const votesRes = await env.DB.prepare(
    'SELECT blueprint_id, vote FROM blueprint_votes WHERE voter_hash = ?'
  )
    .bind(voterHash)
    .all();

  const voteMap = new Map((votesRes.results || []).map((r) => [r.blueprint_id, r.vote]));

  const blueprints = rows.map((row) => ({
    id: row.id,
    shipName: row.ship_name,
    creatorName: row.creator_name,
    description: row.description,
    thumbUrl: `/api/blueprints/${row.id}/thumb`,
    downloadUrl: `/api/blueprints/${row.id}/download`,
    stats: {
      partCount: row.part_count,
      subGridCount: row.subgrid_count,
      version: row.version,
    },
    upvotes: row.upvotes,
    downvotes: row.downvotes,
    score: row.score,
    downloads: row.downloads,
    createdAt: row.created_at,
    userVote: voteMap.get(row.id) || 0,
  }));

  return jsonResponse(
    { uploadsEnabled: allowed, votingEnabled: allowed, blueprints },
    200,
    origin
  );
}

export async function handleCreateBlueprint(request, env, origin) {
  if (!submissionsAllowed(env)) {
    return jsonResponse(
      { error: 'Blueprint uploads are currently disabled (forbidden).' },
      403,
      origin
    );
  }
  if (!env || !env.DB) {
    return jsonResponse({ error: 'Database binding DB is not configured.' }, 503, origin);
  }

  const maxBlueprints = Number(env.MAX_BLUEPRINTS || 500);
  const maxPerHour = Number(env.MAX_UPLOADS_PER_HOUR || 5);

  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM blueprints').first();
  if ((countRow?.cnt || 0) >= maxBlueprints) {
    return jsonResponse(
      { error: 'Blueprint storage cap reached to keep hosting free.' },
      403,
      origin
    );
  }

  const ipHash = await hashIdentity(request, env);
  const windowHour = Math.floor(Date.now() / 3600000);
  const rlRow = await env.DB.prepare(
    'SELECT count FROM upload_rate_limits WHERE ip_hash = ? AND window_hour = ?'
  )
    .bind(ipHash, windowHour)
    .first();

  if ((rlRow?.count || 0) >= maxPerHour) {
    return jsonResponse(
      { error: 'Upload rate limit reached. Please try again later.' },
      429,
      origin
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, origin);
  }

  const shipName = String(body.shipName || '').trim().slice(0, 64);
  const creatorName = String(body.creatorName || '').trim().slice(0, 40);
  const description = String(body.description || '').trim().slice(0, 400);

  if (shipName.length < 2) {
    return jsonResponse({ error: 'Ship name must be at least 2 characters.' }, 400, origin);
  }
  if (
    DANGEROUS_TEXT_RE.test(shipName) ||
    DANGEROUS_TEXT_RE.test(creatorName) ||
    DANGEROUS_TEXT_RE.test(description)
  ) {
    return jsonResponse({ error: 'Text fields contain disallowed markup or script content.' }, 400, origin);
  }

  const bpCheck = validateSpacedroniaBlueprint(body.blueprintJson);
  if (!bpCheck.ok) return jsonResponse({ error: bpCheck.error }, 400, origin);

  const thumbCheck = validateThumbnailDataUrl(body.thumbnailDataUrl);
  if (!thumbCheck.ok) return jsonResponse({ error: thumbCheck.error }, 400, origin);

  const id = generateId();
  const now = Date.now();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO blueprints (
        id, ship_name, ship_name_lower, creator_name, description,
        blueprint_json, thumb_mime, thumb_base64,
        part_count, subgrid_count, version, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id,
      shipName,
      shipName.toLowerCase(),
      creatorName,
      description,
      bpCheck.canonicalJson,
      thumbCheck.mime,
      thumbCheck.base64,
      bpCheck.stats.partCount,
      bpCheck.stats.subGridCount,
      bpCheck.stats.version,
      now
    ),
    env.DB.prepare(
      `INSERT INTO upload_rate_limits (ip_hash, window_hour, count)
       VALUES (?, ?, 1)
       ON CONFLICT(ip_hash, window_hour) DO UPDATE SET count = count + 1`
    ).bind(ipHash, windowHour),
  ]);

  return jsonResponse(
    {
      blueprint: {
        id,
        shipName,
        creatorName,
        description,
        thumbUrl: `/api/blueprints/${id}/thumb`,
        downloadUrl: `/api/blueprints/${id}/download`,
        stats: bpCheck.stats,
        upvotes: 0,
        downvotes: 0,
        score: 0,
        downloads: 0,
        createdAt: now,
        userVote: 0,
      },
    },
    201,
    origin
  );
}

export async function handleDownloadBlueprint(id, env, origin) {
  if (!env || !env.DB) {
    return jsonResponse({ error: 'Not Found' }, 404, origin);
  }

  const row = await env.DB.prepare(
    'SELECT ship_name, blueprint_json FROM blueprints WHERE id = ?'
  )
    .bind(id)
    .first();

  if (!row) return jsonResponse({ error: 'Blueprint not found.' }, 404, origin);

  await env.DB.prepare('UPDATE blueprints SET downloads = downloads + 1 WHERE id = ?')
    .bind(id)
    .run();

  return new Response(row.blueprint_json, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${sanitizeDownloadFilename(row.ship_name)}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=3600',
      ...corsHeaders(origin),
    },
  });
}

export async function handleBlueprintThumb(id, env, origin) {
  if (!env || !env.DB) {
    return jsonResponse({ error: 'Not Found' }, 404, origin);
  }

  const row = await env.DB.prepare(
    'SELECT thumb_mime, thumb_base64 FROM blueprints WHERE id = ?'
  )
    .bind(id)
    .first();

  if (!row) return jsonResponse({ error: 'Thumbnail not found.' }, 404, origin);

  const binaryStr = atob(row.thumb_base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': row.thumb_mime || 'image/png',
      'Cache-Control': 'public, max-age=604800, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
      ...corsHeaders(origin),
    },
  });
}

export async function handleVoteBlueprint(id, request, env, origin) {
  if (!submissionsAllowed(env)) {
    return jsonResponse(
      { error: 'Blueprint voting is currently disabled (forbidden).' },
      403,
      origin
    );
  }
  if (!env || !env.DB) {
    return jsonResponse({ error: 'Database binding DB is not configured.' }, 503, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, origin);
  }

  const vote = Number(body.vote);
  if (![1, -1, 0].includes(vote)) {
    return jsonResponse({ error: 'Vote must be 1, -1, or 0.' }, 400, origin);
  }

  const exists = await env.DB.prepare('SELECT id FROM blueprints WHERE id = ?').bind(id).first();
  if (!exists) return jsonResponse({ error: 'Blueprint not found.' }, 404, origin);

  const voterHash = await hashIdentity(request, env);
  const now = Date.now();

  if (vote === 0) {
    await env.DB.prepare(
      'DELETE FROM blueprint_votes WHERE blueprint_id = ? AND voter_hash = ?'
    )
      .bind(id, voterHash)
      .run();
  } else {
    await env.DB.prepare(
      `INSERT INTO blueprint_votes (blueprint_id, voter_hash, vote, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(blueprint_id, voter_hash) DO UPDATE SET vote = excluded.vote, updated_at = excluded.updated_at`
    )
      .bind(id, voterHash, vote, now)
      .run();
  }

  const totals = await env.DB.prepare(
    `SELECT
       COALESCE(SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END), 0) AS up_cnt,
       COALESCE(SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END), 0) AS down_cnt
     FROM blueprint_votes
     WHERE blueprint_id = ?`
  )
    .bind(id)
    .first();

  const upvotes = Number(totals?.up_cnt || 0);
  const downvotes = Number(totals?.down_cnt || 0);
  const score = upvotes - downvotes;

  await env.DB.prepare(
    'UPDATE blueprints SET upvotes = ?, downvotes = ?, score = ? WHERE id = ?'
  )
    .bind(upvotes, downvotes, score, id)
    .run();

  return jsonResponse({ id, upvotes, downvotes, score, userVote: vote }, 200, origin);
}
