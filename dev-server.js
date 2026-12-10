// Zero-dependency local dev server for frontend/ + local Blueprints API
// Clean URLs: /, /updates, /blueprints, /blog, /log, /wiki, /gallery
//
// By default, blueprint uploads and voting are FORBIDDEN (HTTP 403), matching production.
// To test uploading & voting locally, run:
//   Windows (CMD):        set ALLOW_SUBMISSIONS=true && npm run dev
//   Windows (PowerShell): $env:ALLOW_SUBMISSIONS="true"; npm run dev
//   macOS / Linux:        ALLOW_SUBMISSIONS=true npm run dev

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, 'frontend');
const LOCAL_BP_DIR = path.join(__dirname, '.local-blueprints');
const LOCAL_BP_INDEX = path.join(LOCAL_BP_DIR, 'index.json');
const ALLOW_SUBMISSIONS = process.env.ALLOW_SUBMISSIONS === 'true';

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB max HTTP body
const MAX_JSON_BYTES = 512 * 1024;
const MAX_THUMB_BYTES = 512 * 1024;
const MAX_BLUEPRINTS = 500;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const VALID_ROTATIONS = new Set(['DEG_0', 'DEG_90', 'DEG_180', 'DEG_270', 0, 90, 180, 270]);
const ALLOWED_TOP_KEYS = new Set(['version', 'subGrids']);
const ALLOWED_SUBGRID_KEYS = new Set([
  'id',
  'displayName',
  'isLogicGrid',
  'logicGridWidth',
  'logicGridHeight',
  'fuelSimulationTime',
  'parts',
  'wires',
  'wireBridges',
  'fuelLines',
  'fuelLineStates',
  'ropes',
  'beltConnections',
  'beltDirections',
  'parentPartGridX',
  'parentPartGridY',
  'parentSubGridId',
  'attachmentType',
  'offsetX',
  'offsetY',
]);
const DANGEROUS_TEXT_RE = /<\s*\/?\s*(script|iframe|object|embed|svg|style|html|body|img|link|meta)|javascript:|vbscript:|data\s*:\s*text|on[a-z]+\s*=|\beval\s*\(|\bFunction\s*\(/i;

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function scanSafeValue(value, depth = 0) {
  if (depth > 12) return 'JSON nesting is too deep.';
  if (value === null || typeof value === 'boolean') return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? null : 'JSON contains non-finite numbers.';
  }
  if (typeof value === 'string') {
    if (value.length > 256) return 'Blueprint JSON contains an unexpectedly long string.';
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value)) return 'Blueprint JSON contains invalid control characters.';
    if (DANGEROUS_TEXT_RE.test(value)) return 'Blueprint JSON contains disallowed script or markup content.';
    return null;
  }
  if (Array.isArray(value)) {
    if (value.length > 20000) return 'Blueprint JSON contains an oversized array.';
    for (let i = 0; i < value.length; i++) {
      const err = scanSafeValue(value[i], depth + 1);
      if (err) return err;
    }
    return null;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length > 1000) return 'Blueprint JSON contains an oversized object.';
    for (const k of keys) {
      if (FORBIDDEN_KEYS.has(k) || k.length > 128) return 'Blueprint JSON contains a disallowed key.';
      const err = scanSafeValue(value[k], depth + 1);
      if (err) return err;
    }
    return null;
  }
  return 'Unsupported data type in JSON.';
}

function validateSpacedroniaBlueprintText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Blueprint JSON file is empty.' };
  }
  if (Buffer.byteLength(rawText, 'utf8') > MAX_JSON_BYTES) {
    return { ok: false, error: 'Blueprint JSON exceeds 512 KB size limit.' };
  }
  if (rawText.includes('\u0000')) {
    return { ok: false, error: 'Binary or null bytes detected. Only Spacedronia JSON files are allowed.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Blueprint root must be a JSON object.' };
  }
  for (const key of Object.keys(parsed)) {
    if (!ALLOWED_TOP_KEYS.has(key)) {
      return { ok: false, error: `Unexpected top-level key "${key}". Not a valid Spacedronia blueprint.` };
    }
  }
  if (!Number.isInteger(parsed.version) || parsed.version < 1 || parsed.version > 99) {
    return { ok: false, error: 'Missing or invalid Spacedronia blueprint "version".' };
  }
  if (!isPlainObject(parsed.subGrids)) {
    return { ok: false, error: 'Missing "subGrids" object. Not a valid Spacedronia blueprint.' };
  }

  const gridNames = Object.keys(parsed.subGrids);
  if (gridNames.length === 0 || gridNames.length > 64) {
    return { ok: false, error: 'Blueprint must contain between 1 and 64 sub-grids.' };
  }
  if (!isPlainObject(parsed.subGrids.main_grid)) {
    return { ok: false, error: 'Missing "subGrids.main_grid". Only Spacedronia drone blueprints are accepted.' };
  }

  const safetyErr = scanSafeValue(parsed, 0);
  if (safetyErr) return { ok: false, error: safetyErr };

  let totalParts = 0;
  let totalWires = 0;
  let totalFuelLines = 0;
  let hasCore = false;

  for (const gridKey of gridNames) {
    const grid = parsed.subGrids[gridKey];
    if (!isPlainObject(grid)) {
      return { ok: false, error: `Sub-grid "${gridKey}" is invalid.` };
    }
    for (const k of Object.keys(grid)) {
      if (!ALLOWED_SUBGRID_KEYS.has(k)) {
        return { ok: false, error: `Unexpected sub-grid field "${k}". Not a valid Spacedronia blueprint.` };
      }
    }
    if (!Array.isArray(grid.parts)) {
      return { ok: false, error: `Sub-grid "${gridKey}" is missing a valid "parts" array.` };
    }
    if (gridKey === 'main_grid' && grid.parts.length === 0) {
      return { ok: false, error: 'Blueprint main_grid has no parts.' };
    }

    for (const part of grid.parts) {
      if (!isPlainObject(part)) return { ok: false, error: 'Invalid part entry in blueprint.' };
      if (typeof part.partId !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(part.partId)) {
        return { ok: false, error: 'Part has missing or invalid "partId".' };
      }
      if (
        typeof part.gridX !== 'number' || !Number.isFinite(part.gridX) || Math.abs(part.gridX) > 10000 ||
        typeof part.gridY !== 'number' || !Number.isFinite(part.gridY) || Math.abs(part.gridY) > 10000
      ) {
        return { ok: false, error: 'Part has invalid grid coordinates.' };
      }
      if (
        typeof part.width !== 'number' || !Number.isFinite(part.width) || part.width < 1 || part.width > 64 ||
        typeof part.height !== 'number' || !Number.isFinite(part.height) || part.height < 1 || part.height > 64
      ) {
        return { ok: false, error: 'Part has invalid width/height.' };
      }
      if (part.rotation !== undefined && !VALID_ROTATIONS.has(part.rotation)) {
        return { ok: false, error: 'Part has invalid rotation value.' };
      }
      if (part.partId.toLowerCase().includes('core')) {
        hasCore = true;
      }
      totalParts++;
      if (totalParts > 5000) return { ok: false, error: 'Blueprint exceeds maximum of 5,000 parts.' };
    }

    if (grid.wires !== undefined) {
      if (!Array.isArray(grid.wires)) return { ok: false, error: 'Invalid "wires" array.' };
      totalWires += grid.wires.length;
    }
    if (grid.fuelLines !== undefined) {
      if (!Array.isArray(grid.fuelLines)) return { ok: false, error: 'Invalid "fuelLines" array.' };
      totalFuelLines += grid.fuelLines.length;
    }
    if (grid.ropes !== undefined && !Array.isArray(grid.ropes)) {
      return { ok: false, error: 'Invalid "ropes" array.' };
    }
  }

  return {
    ok: true,
    canonicalJson: JSON.stringify(parsed),
    stats: {
      version: parsed.version,
      partCount: totalParts,
      subGridCount: gridNames.length,
      wireCount: totalWires,
      fuelLineCount: totalFuelLines,
      hasCore,
    },
  };
}

function validateThumbDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return { ok: false, error: 'Thumbnail image is required.' };
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return { ok: false, error: 'Thumbnail must be a PNG, JPEG, or WebP image (SVG and other formats are blocked).' };
  }
  const mime = match[1];
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length < 16 || buf.length > MAX_THUMB_BYTES) {
    return { ok: false, error: 'Thumbnail image size must be under 512 KB.' };
  }

  const isPng =
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp =
    buf.slice(0, 4).toString('ascii') === 'RIFF' &&
    buf.slice(8, 12).toString('ascii') === 'WEBP';

  if (
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/jpeg' && !isJpg) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    return { ok: false, error: 'Image file signature does not match a valid PNG/JPEG/WebP image.' };
  }

  return { ok: true, mime, buffer: buf };
}

function ensureLocalStore() {
  if (!fs.existsSync(LOCAL_BP_DIR)) fs.mkdirSync(LOCAL_BP_DIR, { recursive: true });
  if (!fs.existsSync(LOCAL_BP_INDEX)) {
    fs.writeFileSync(LOCAL_BP_INDEX, JSON.stringify({ blueprints: [], votes: {} }, null, 2));
  }
}

function readLocalStore() {
  ensureLocalStore();
  try {
    return JSON.parse(fs.readFileSync(LOCAL_BP_INDEX, 'utf8'));
  } catch {
    return { blueprints: [], votes: {} };
  }
}

function writeLocalStore(store) {
  ensureLocalStore();
  fs.writeFileSync(LOCAL_BP_INDEX, JSON.stringify(store, null, 2));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request payload too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
}

function sanitizeFilename(name) {
  const clean = String(name || 'blueprint')
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .trim()
    .slice(0, 64);
  return (clean || 'spacedronia-blueprint') + '.json';
}

function getVoterId(req) {
  const ip = req.socket.remoteAddress || '127.0.0.1';
  const ua = req.headers['user-agent'] || '';
  return crypto.createHash('sha256').update(`${ip}|${ua}|local-salt`).digest('hex').slice(0, 24);
}

async function handleLocalApi(req, res, parsedUrl) {
  const pathname = parsedUrl.pathname.replace(/\/+$/, '');

  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      status: 'ok',
      service: 'spacedronia-local-dev',
      submissionsEnabled: ALLOW_SUBMISSIONS,
    });
  }

  // GET /api/blueprints
  if (pathname === '/api/blueprints' && req.method === 'GET') {
    const store = readLocalStore();
    const q = (parsedUrl.searchParams.get('q') || '').trim().toLowerCase();
    const sort = parsedUrl.searchParams.get('sort') || 'top';
    const voterId = getVoterId(req);

    let list = store.blueprints.map((bp) => ({
      ...bp,
      userVote: (store.votes[bp.id] && store.votes[bp.id][voterId]) || 0,
    }));

    if (q) {
      list = list.filter((bp) =>
        `${bp.shipName} ${bp.creatorName || ''} ${bp.description || ''}`.toLowerCase().includes(q)
      );
    }

    if (sort === 'name') {
      list.sort((a, b) => a.shipName.localeCompare(b.shipName));
    } else if (sort === 'new') {
      list.sort((a, b) => b.createdAt - a.createdAt);
    } else if (sort === 'old') {
      list.sort((a, b) => a.createdAt - b.createdAt);
    } else {
      list.sort((a, b) => b.score - a.score || b.upvotes - a.upvotes || b.createdAt - a.createdAt);
    }

    return sendJson(res, 200, {
      uploadsEnabled: ALLOW_SUBMISSIONS,
      votingEnabled: ALLOW_SUBMISSIONS,
      blueprints: list,
    });
  }

  // POST /api/blueprints
  if (pathname === '/api/blueprints' && req.method === 'POST') {
    if (!ALLOW_SUBMISSIONS) {
      return sendJson(res, 403, {
        error: 'Blueprint uploads are currently disabled (forbidden).',
      });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }

    const store = readLocalStore();
    if (store.blueprints.length >= MAX_BLUEPRINTS) {
      return sendJson(res, 403, { error: 'Blueprint storage limit reached.' });
    }

    const shipName = String(body.shipName || '').trim().slice(0, 64);
    const creatorName = String(body.creatorName || '').trim().slice(0, 40);
    const description = String(body.description || '').trim().slice(0, 400);

    if (shipName.length < 2) {
      return sendJson(res, 400, { error: 'Ship name must be at least 2 characters.' });
    }
    if (DANGEROUS_TEXT_RE.test(shipName) || DANGEROUS_TEXT_RE.test(creatorName) || DANGEROUS_TEXT_RE.test(description)) {
      return sendJson(res, 400, { error: 'Text fields contain disallowed markup or script content.' });
    }

    const bpCheck = validateSpacedroniaBlueprintText(body.blueprintJson);
    if (!bpCheck.ok) return sendJson(res, 400, { error: bpCheck.error });

    const thumbCheck = validateThumbDataUrl(body.thumbnailDataUrl);
    if (!thumbCheck.ok) return sendJson(res, 400, { error: thumbCheck.error });

    const id = crypto.randomBytes(8).toString('hex');
    const ext = thumbCheck.mime === 'image/png' ? 'png' : thumbCheck.mime === 'image/webp' ? 'webp' : 'jpg';
    ensureLocalStore();
    fs.writeFileSync(path.join(LOCAL_BP_DIR, `${id}.json`), bpCheck.canonicalJson, 'utf8');
    fs.writeFileSync(path.join(LOCAL_BP_DIR, `${id}.${ext}`), thumbCheck.buffer);

    const record = {
      id,
      shipName,
      creatorName,
      description,
      thumbUrl: `/api/blueprints/${id}/thumb`,
      downloadUrl: `/api/blueprints/${id}/download`,
      thumbExt: ext,
      thumbMime: thumbCheck.mime,
      stats: bpCheck.stats,
      upvotes: 0,
      downvotes: 0,
      score: 0,
      downloads: 0,
      createdAt: Date.now(),
    };

    store.blueprints.unshift(record);
    writeLocalStore(store);

    return sendJson(res, 201, { blueprint: { ...record, userVote: 0 } });
  }

  // GET /api/blueprints/:id/download
  const dlMatch = /^\/api\/blueprints\/([a-f0-9]{8,32})\/download$/.exec(pathname);
  if (dlMatch && req.method === 'GET') {
    const id = dlMatch[1];
    const store = readLocalStore();
    const bp = store.blueprints.find((b) => b.id === id);
    const jsonPath = path.join(LOCAL_BP_DIR, `${id}.json`);
    if (!bp || !fs.existsSync(jsonPath)) {
      return sendJson(res, 404, { error: 'Blueprint not found.' });
    }
    bp.downloads = (bp.downloads || 0) + 1;
    writeLocalStore(store);

    const content = fs.readFileSync(jsonPath, 'utf8');
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${sanitizeFilename(bp.shipName)}"`,
      'X-Content-Type-Options': 'nosniff',
    });
    return res.end(content);
  }

  // GET /api/blueprints/:id/thumb
  const thumbMatch = /^\/api\/blueprints\/([a-f0-9]{8,32})\/thumb$/.exec(pathname);
  if (thumbMatch && req.method === 'GET') {
    const id = thumbMatch[1];
    const store = readLocalStore();
    const bp = store.blueprints.find((b) => b.id === id);
    if (!bp) return sendJson(res, 404, { error: 'Thumbnail not found.' });
    const imgPath = path.join(LOCAL_BP_DIR, `${id}.${bp.thumbExt || 'png'}`);
    if (!fs.existsSync(imgPath)) return sendJson(res, 404, { error: 'Thumbnail not found.' });

    res.writeHead(200, {
      'Content-Type': bp.thumbMime || 'image/png',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    });
    return res.end(fs.readFileSync(imgPath));
  }

  // POST /api/blueprints/:id/vote
  const voteMatch = /^\/api\/blueprints\/([a-f0-9]{8,32})\/vote$/.exec(pathname);
  if (voteMatch && req.method === 'POST') {
    if (!ALLOW_SUBMISSIONS) {
      return sendJson(res, 403, { error: 'Blueprint voting is currently disabled (forbidden).' });
    }
    const id = voteMatch[1];
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
    const vote = Number(body.vote);
    if (![1, -1, 0].includes(vote)) {
      return sendJson(res, 400, { error: 'Vote must be 1, -1, or 0.' });
    }

    const store = readLocalStore();
    const bp = store.blueprints.find((b) => b.id === id);
    if (!bp) return sendJson(res, 404, { error: 'Blueprint not found.' });

    const voterId = getVoterId(req);
    if (!store.votes[id]) store.votes[id] = {};
    if (vote === 0) {
      delete store.votes[id][voterId];
    } else {
      store.votes[id][voterId] = vote;
    }

    let up = 0;
    let down = 0;
    for (const v of Object.values(store.votes[id])) {
      if (v === 1) up++;
      if (v === -1) down++;
    }
    bp.upvotes = up;
    bp.downvotes = down;
    bp.score = up - down;
    writeLocalStore(store);

    return sendJson(res, 200, {
      id,
      upvotes: bp.upvotes,
      downvotes: bp.downvotes,
      score: bp.score,
      userVote: vote,
    });
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

function resolveRequestFile(rawUrl) {
  const rawPath = decodeURIComponent((rawUrl || '/').split('?')[0]);
  const cleanPath = rawPath.replace(/\/+$/, '') || '/';
  const relativePath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');

  let filePath = path.resolve(FRONTEND_DIR, relativePath);
  if (!filePath.startsWith(FRONTEND_DIR)) {
    return { status: 403, rawPath };
  }

  if (cleanPath === '/favicon.ico' && !fs.existsSync(filePath)) {
    filePath = path.join(FRONTEND_DIR, 'assets', 'images', 'favicon_io', 'favicon.ico');
  } else if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  } else if (!fs.existsSync(filePath) && fs.existsSync(filePath + '.html')) {
    filePath += '.html';
  }

  return { status: 200, filePath, rawPath };
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  if (parsedUrl.pathname.startsWith('/api/')) {
    handleLocalApi(req, res, parsedUrl).catch((err) => {
      console.error(err);
      sendJson(res, 500, { error: 'Internal server error.' });
    });
    return;
  }

  const resolved = resolveRequestFile(req.url);
  if (resolved.status === 403) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved.filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found: ' + resolved.rawPath);
      return;
    }

    const ext = path.extname(resolved.filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log('');
  console.log('  Spacedronia Website v0.0.2');
  console.log('  Local:       http://localhost:' + PORT);
  console.log('  Routes:      /  /updates  /blueprints  /blog  /log  /wiki  /gallery');
  console.log('  Blueprints:  ' + (ALLOW_SUBMISSIONS ? 'SUBMISSIONS ENABLED (local testing)' : 'SUBMISSIONS FORBIDDEN (default safe mode)'));
  console.log('  Press Ctrl+C to stop.');
  console.log('');
});
