// Strict client-side Spacedronia blueprint JSON & thumbnail image verification
// Mirrors backend/src/services/blueprintValidator.js to give instant feedback and strip unsafe payloads.

const MAX_JSON_BYTES = 512 * 1024; // 512 KB
const MAX_THUMB_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB raw input before canvas re-encode
const MAX_THUMB_DIM = 512;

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
    if (DANGEROUS_TEXT_RE.test(value)) return 'Blueprint JSON contains disallowed script or HTML content.';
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

export async function validateBlueprintFile(file) {
  if (!file) return { ok: false, error: 'No blueprint file selected.' };
  if (!file.name.toLowerCase().endsWith('.json')) {
    return { ok: false, error: 'Only .json Spacedronia blueprint files are allowed.' };
  }
  if (file.size === 0) return { ok: false, error: 'Blueprint file is empty.' };
  if (file.size > MAX_JSON_BYTES) {
    return { ok: false, error: 'Blueprint JSON exceeds the 512 KB maximum file size.' };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  for (let i = 0; i < Math.min(bytes.length, 4096); i++) {
    if (bytes[i] === 0) {
      return { ok: false, error: 'Binary/executable data detected. File rejected.' };
    }
  }

  const rawText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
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
      return { ok: false, error: `Unexpected top-level field "${key}". Not a Spacedronia blueprint.` };
    }
  }
  if (!Number.isInteger(parsed.version) || parsed.version < 1 || parsed.version > 99) {
    return { ok: false, error: 'Missing or invalid Spacedronia blueprint "version".' };
  }
  if (!isPlainObject(parsed.subGrids) || !isPlainObject(parsed.subGrids.main_grid)) {
    return { ok: false, error: 'Missing "subGrids.main_grid". Only Spacedronia drone files are accepted.' };
  }

  const safetyErr = scanSafeValue(parsed, 0);
  if (safetyErr) return { ok: false, error: safetyErr };

  const gridNames = Object.keys(parsed.subGrids);
  if (gridNames.length > 64) {
    return { ok: false, error: 'Blueprint has too many sub-grids (max 64).' };
  }

  let totalParts = 0;
  let totalWires = 0;
  let totalFuelLines = 0;
  let hasCore = false;

  for (const gridKey of gridNames) {
    const grid = parsed.subGrids[gridKey];
    if (!isPlainObject(grid)) return { ok: false, error: `Invalid sub-grid "${gridKey}".` };
    for (const k of Object.keys(grid)) {
      if (!ALLOWED_SUBGRID_KEYS.has(k)) {
        return { ok: false, error: `Unexpected sub-grid field "${k}". Not a Spacedronia blueprint.` };
      }
    }
    if (!Array.isArray(grid.parts)) {
      return { ok: false, error: `Sub-grid "${gridKey}" is missing a "parts" list.` };
    }
    if (gridKey === 'main_grid' && grid.parts.length === 0) {
      return { ok: false, error: 'Blueprint main_grid contains 0 parts.' };
    }

    for (const part of grid.parts) {
      if (!isPlainObject(part)) return { ok: false, error: 'Invalid part object inside blueprint.' };
      if (typeof part.partId !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(part.partId)) {
        return { ok: false, error: 'Blueprint contains a part with an invalid "partId".' };
      }
      if (
        typeof part.gridX !== 'number' || !Number.isFinite(part.gridX) ||
        typeof part.gridY !== 'number' || !Number.isFinite(part.gridY) ||
        typeof part.width !== 'number' || !Number.isFinite(part.width) || part.width < 1 || part.width > 64 ||
        typeof part.height !== 'number' || !Number.isFinite(part.height) || part.height < 1 || part.height > 64
      ) {
        return { ok: false, error: 'Blueprint contains a part with invalid coordinates or dimensions.' };
      }
      if (part.rotation !== undefined && !VALID_ROTATIONS.has(part.rotation)) {
        return { ok: false, error: 'Blueprint contains an invalid part rotation.' };
      }
      if (part.partId.toLowerCase().includes('core')) hasCore = true;
      totalParts++;
      if (totalParts > 5000) return { ok: false, error: 'Blueprint exceeds 5,000 parts.' };
    }

    if (grid.wires !== undefined) {
      if (!Array.isArray(grid.wires)) return { ok: false, error: 'Invalid "wires" field.' };
      totalWires += grid.wires.length;
    }
    if (grid.fuelLines !== undefined) {
      if (!Array.isArray(grid.fuelLines)) return { ok: false, error: 'Invalid "fuelLines" field.' };
      totalFuelLines += grid.fuelLines.length;
    }
    if (grid.ropes !== undefined && !Array.isArray(grid.ropes)) {
      return { ok: false, error: 'Invalid "ropes" field.' };
    }
  }

  return {
    ok: true,
    canonicalJson: JSON.stringify(parsed),
    suggestedName: file.name.replace(/\.json$/i, '').trim(),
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

export async function validateAndCleanThumbnail(file) {
  if (!file) return { ok: false, error: 'Drone thumbnail image is required.' };
  if (file.size === 0) return { ok: false, error: 'Image file is empty.' };
  if (file.size > MAX_THUMB_INPUT_BYTES) {
    return { ok: false, error: 'Thumbnail image must be under 2 MB.' };
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const isPng =
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
  const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp =
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50;

  if (!isPng && !isJpg && !isWebp) {
    return {
      ok: false,
      error: 'Invalid image signature. Only real PNG, JPEG, or WebP thumbnails are allowed (SVG/scripts blocked).',
    };
  }

  // Re-encode through canvas to strip metadata/EXIF/polyglot trailing bytes & cap dimensions
  const blobUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = blobUrl;
    });

    if (img.naturalWidth < 16 || img.naturalHeight < 16) {
      return { ok: false, error: 'Thumbnail image is too small (minimum 16x16).' };
    }

    const scale = Math.min(1, MAX_THUMB_DIM / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(16, Math.round(img.naturalWidth * scale));
    const height = Math.max(16, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/png');
    // Fallback to WebP if PNG is too heavy for D1 free-tier budget
    if (dataUrl.length > 260000) {
      dataUrl = canvas.toDataURL('image/webp', 0.88);
    }
    if (dataUrl.length > 500000) {
      return { ok: false, error: 'Processed thumbnail is too large. Try a smaller drone thumbnail.' };
    }

    return { ok: true, dataUrl, width, height };
  } catch (err) {
    return { ok: false, error: err.message || 'Image could not be decoded.' };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
