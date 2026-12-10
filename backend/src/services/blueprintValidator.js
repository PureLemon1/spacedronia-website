// Authoritative server-side Spacedronia blueprint & thumbnail verifier
// Blocks viruses, executables, polyglots, SVGs, HTML/XSS payloads, and non-Spacedronia JSON files.

const MAX_JSON_BYTES = 512 * 1024; // 512 KB
const MAX_THUMB_BYTES = 260 * 1024; // 260 KB decoded binary (keeps D1 well inside free tier)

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

export const DANGEROUS_TEXT_RE = /<\s*\/?\s*(script|iframe|object|embed|svg|style|html|body|img|link|meta)|javascript:|vbscript:|data\s*:\s*text|on[a-z]+\s*=|\beval\s*\(|\bFunction\s*\(/i;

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

export function validateSpacedroniaBlueprint(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Blueprint JSON file is empty.' };
  }
  const byteLen = new TextEncoder().encode(rawText).byteLength;
  if (byteLen > MAX_JSON_BYTES) {
    return { ok: false, error: 'Blueprint JSON exceeds 512 KB limit.' };
  }
  if (rawText.includes('\u0000')) {
    return { ok: false, error: 'Binary or null bytes detected. File rejected.' };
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
      return { ok: false, error: `Unexpected top-level key "${key}". Not a Spacedronia blueprint.` };
    }
  }
  if (!Number.isInteger(parsed.version) || parsed.version < 1 || parsed.version > 99) {
    return { ok: false, error: 'Missing or invalid Spacedronia blueprint "version".' };
  }
  if (!isPlainObject(parsed.subGrids) || !isPlainObject(parsed.subGrids.main_grid)) {
    return { ok: false, error: 'Missing "subGrids.main_grid". Only Spacedronia drone blueprints are accepted.' };
  }

  const safetyErr = scanSafeValue(parsed, 0);
  if (safetyErr) return { ok: false, error: safetyErr };

  const gridNames = Object.keys(parsed.subGrids);
  if (gridNames.length === 0 || gridNames.length > 64) {
    return { ok: false, error: 'Blueprint must contain between 1 and 64 sub-grids.' };
  }

  let totalParts = 0;
  for (const gridKey of gridNames) {
    const grid = parsed.subGrids[gridKey];
    if (!isPlainObject(grid)) return { ok: false, error: `Invalid sub-grid "${gridKey}".` };
    for (const k of Object.keys(grid)) {
      if (!ALLOWED_SUBGRID_KEYS.has(k)) {
        return { ok: false, error: `Unexpected sub-grid key "${k}". Not a Spacedronia blueprint.` };
      }
    }
    if (!Array.isArray(grid.parts)) {
      return { ok: false, error: `Sub-grid "${gridKey}" is missing a valid "parts" array.` };
    }
    if (gridKey === 'main_grid' && grid.parts.length === 0) {
      return { ok: false, error: 'Blueprint main_grid has no parts.' };
    }

    for (const part of grid.parts) {
      if (!isPlainObject(part)) return { ok: false, error: 'Invalid part entry.' };
      if (typeof part.partId !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(part.partId)) {
        return { ok: false, error: 'Part has missing or invalid "partId".' };
      }
      if (
        typeof part.gridX !== 'number' || !Number.isFinite(part.gridX) || Math.abs(part.gridX) > 10000 ||
        typeof part.gridY !== 'number' || !Number.isFinite(part.gridY) || Math.abs(part.gridY) > 10000 ||
        typeof part.width !== 'number' || !Number.isFinite(part.width) || part.width < 1 || part.width > 64 ||
        typeof part.height !== 'number' || !Number.isFinite(part.height) || part.height < 1 || part.height > 64
      ) {
        return { ok: false, error: 'Part has invalid coordinates or dimensions.' };
      }
      if (part.rotation !== undefined && !VALID_ROTATIONS.has(part.rotation)) {
        return { ok: false, error: 'Part has invalid rotation.' };
      }
      totalParts++;
      if (totalParts > 5000) return { ok: false, error: 'Blueprint exceeds 5,000 parts limit.' };
    }

    if (grid.wires !== undefined && !Array.isArray(grid.wires)) {
      return { ok: false, error: 'Invalid "wires" field.' };
    }
    if (grid.fuelLines !== undefined && !Array.isArray(grid.fuelLines)) {
      return { ok: false, error: 'Invalid "fuelLines" field.' };
    }
    if (grid.ropes !== undefined && !Array.isArray(grid.ropes)) {
      return { ok: false, error: 'Invalid "ropes" field.' };
    }
  }

  return {
    ok: true,
    canonicalJson: JSON.stringify(parsed),
    stats: {
      version: parsed.version,
      partCount: totalParts,
      subGridCount: gridNames.length,
    },
  };
}

export function validateThumbnailDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') {
    return { ok: false, error: 'Drone thumbnail image is required.' };
  }
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return { ok: false, error: 'Thumbnail must be a valid PNG, JPEG, or WebP image.' };
  }

  const mime = match[1];
  const base64 = match[2];
  let binaryStr;
  try {
    binaryStr = atob(base64);
  } catch {
    return { ok: false, error: 'Invalid base64 image data.' };
  }

  if (binaryStr.length < 16 || binaryStr.length > MAX_THUMB_BYTES) {
    return { ok: false, error: 'Thumbnail exceeds maximum allowed size (260 KB).' };
  }

  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isWebp =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;

  if (
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/jpeg' && !isJpg) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    return { ok: false, error: 'Image magic bytes do not match PNG/JPEG/WebP.' };
  }

  return { ok: true, mime, base64 };
}

export function sanitizeDownloadFilename(name) {
  const clean = String(name || 'spacedronia-blueprint')
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .trim()
    .slice(0, 64);
  return (clean || 'spacedronia-blueprint') + '.json';
}
