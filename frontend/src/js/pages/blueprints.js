// Blueprints page controller — currently displays "Coming soon." only.
// Full blueprint sharing implementation is preserved and commented out below.
import { initLayout } from '../core/layout.js';

async function initBlueprints() {
  await initLayout('blueprints');
  const root = document.getElementById('blueprints-root');
  if (!root) return;

  root.innerHTML = `
    <section class="panel panel-blueprint">
      <div class="panel-header">
        <h2 class="panel-title">Blueprints</h2>
      </div>
      <div class="panel-body">
        <div class="inset-box coming-soon-box"><span class="empty-note">Coming soon.</span></div>
      </div>
    </section>
  `;
}

initBlueprints().catch((err) => console.error(err));

/* ============================================================================
   FULL BLUEPRINTS IMPLEMENTATION (commented out until ready to launch)
   To re-enable: remove the placeholder above and uncomment the code below
   (and uncomment the #lightbox block in frontend/blueprints.html).
   ============================================================================

// Blueprints page controller: upload verification, search/sort, upvote/downvote, download & game instructions
import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { esc } from '../core/html.js';
import { createLightbox } from '../ui/lightbox.js';
import { validateAndCleanThumbnail, validateBlueprintFile } from '../core/blueprint-validator.js';

const LOCAL_VOTES_KEY = 'spacedronia_bp_votes_v1';

const state = {
  apiBase: '',
  uploadsEnabled: false,
  votingEnabled: false,
  lockedMessage: '',
  blueprints: [],
  search: '',
  sort: 'top',
  validatedJson: null,
  validatedStats: null,
  validatedThumb: null,
  lightbox: null,
};

function loadLocalVotes() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_VOTES_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveLocalVote(id, vote) {
  const map = loadLocalVotes();
  if (vote === 0) delete map[id];
  else map[id] = vote;
  try {
    localStorage.setItem(LOCAL_VOTES_KEY, JSON.stringify(map));
  } catch {}
}

function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

async function fetchBlueprints() {
  const endpoint = `${state.apiBase}/api/blueprints`;
  try {
    const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      if (typeof data.uploadsEnabled === 'boolean') state.uploadsEnabled = data.uploadsEnabled;
      if (typeof data.votingEnabled === 'boolean') state.votingEnabled = data.votingEnabled;
      const localVotes = loadLocalVotes();
      state.blueprints = (data.blueprints || []).map((bp) => ({
        ...bp,
        userVote: typeof bp.userVote === 'number' ? bp.userVote : (localVotes[bp.id] || 0),
      }));
      return;
    }
  } catch {
    // Backend worker not attached yet; fall back cleanly to static data/blueprints.json
  }

  try {
    const fallback = await loadJson('/data/blueprints.json');
    state.blueprints = fallback.blueprints || [];
  } catch {
    state.blueprints = [];
  }
}

function renderShell(root) {
  const statusPill = state.uploadsEnabled
    ? `<span class="pill pill-done">OPEN</span>`
    : `<span class="pill pill-progress">UPCOMING</span>`;

  const upcomingBanner = state.uploadsEnabled
    ? ''
    : `
      <div class="bp-lock-banner" role="status">
        <div>
          <strong>UPCOMING</strong>
          <div>${esc(state.lockedMessage || 'Blueprint sharing is coming soon.')}</div>
        </div>
        <span class="pill pill-progress">UPCOMING</span>
      </div>
    `;

  root.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">How to Use Blueprints in Spacedronia</h2>
        <span class="pill">GUIDE</span>
      </div>
      <div class="panel-body">
        <ol class="bp-guide-steps">
          <li>Click <strong>Download JSON</strong> on any drone below to save the <span class="bp-code">.json</span> blueprint file.</li>
          <li>Open your Spacedronia game folder and go to <span class="bp-code">data/saved_drones/</span>.</li>
          <li>Drop the downloaded <span class="bp-code">&lt;ShipName&gt;.json</span> file into <span class="bp-code">data/saved_drones/</span>. <em>(Optional: save the drone image as <span class="bp-code">&lt;ShipName&gt;_thumb.png</span> in the same folder.)</em></li>
          <li>Open <strong>Spacedronia</strong>, enter the <strong>Drone Editor</strong> (or a <strong>Garage</strong>), click <strong>Load</strong>, and pick your ship.</li>
        </ol>
      </div>
    </section>

    <section class="panel panel-blueprint">
      <div class="panel-header">
        <h2 class="panel-title">Share a Blueprint</h2>
        ${statusPill}
      </div>
      <div class="panel-body">
        ${upcomingBanner}
        <form id="bp-upload-form" novalidate>
          <div class="bp-form-grid">
            <div class="bp-field">
              <label class="bp-label" for="bp-ship-name">Ship Name *</label>
              <input id="bp-ship-name" name="shipName" type="text" class="bp-input" maxlength="64" placeholder="e.g. Chemical Rocket MK-II" required />
            </div>

            <div class="bp-field">
              <label class="bp-label" for="bp-creator-name">Creator Name <span class="bp-optional">(optional)</span></label>
              <input id="bp-creator-name" name="creatorName" type="text" class="bp-input" maxlength="40" placeholder="Your name" />
            </div>

            <div class="bp-field">
              <span class="bp-label">Blueprint File (.json) *</span>
              <label class="bp-dropzone" id="bp-json-dropzone">
                <input id="bp-json-input" type="file" accept=".json,application/json" />
                <span class="bp-drop-title" id="bp-json-label">Drop Spacedronia .json here or click</span>
                <span class="bp-drop-sub">Spacedronia blueprint JSON only (max 512 KB)</span>
              </label>
              <div class="bp-verify-status" id="bp-json-status"></div>
            </div>

            <div class="bp-field">
              <span class="bp-label">Drone Thumbnail Image (_thumb.png) *</span>
              <label class="bp-dropzone" id="bp-thumb-dropzone">
                <input id="bp-thumb-input" type="file" accept="image/png,image/jpeg,image/webp" />
                <img id="bp-thumb-preview" class="bp-thumb-preview" alt="Thumbnail preview" style="display:none" />
                <span class="bp-drop-title" id="bp-thumb-label">Drop drone thumbnail image here or click</span>
                <span class="bp-drop-sub">PNG / JPEG / WebP</span>
              </label>
              <div class="bp-verify-status" id="bp-thumb-status"></div>
            </div>

            <div class="bp-field bp-field-full">
              <label class="bp-label" for="bp-description">Description <span class="bp-optional">(optional)</span></label>
              <textarea id="bp-description" name="description" class="bp-textarea" maxlength="400" placeholder="Controls, fuel type, role..."></textarea>
            </div>
          </div>

          <div class="bp-form-actions">
            <div class="bp-form-feedback" id="bp-form-feedback"></div>
            <button
              type="submit"
              id="bp-submit-btn"
              class="btn ${state.uploadsEnabled ? 'btn-amber' : 'btn-slate btn-disabled'}"
              ${state.uploadsEnabled ? '' : 'disabled'}
            >
              ${state.uploadsEnabled ? 'Post Blueprint' : 'Upcoming'}
            </button>
          </div>
        </form>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Blueprints</h2>
        <span class="pill" id="bp-count-pill">0</span>
      </div>
      <div class="panel-body">
        <div class="bp-toolbar">
          <input
            id="bp-search"
            type="search"
            class="bp-search-input"
            placeholder="Search by ship name, creator, or description..."
            aria-label="Search blueprints"
          />
          <div class="bp-sort-group" id="bp-sort-group" role="group" aria-label="Sort blueprints">
            <button type="button" class="bp-sort-btn active" data-sort="top">Upvotes</button>
            <button type="button" class="bp-sort-btn" data-sort="new">New</button>
            <button type="button" class="bp-sort-btn" data-sort="old">Old</button>
            <button type="button" class="bp-sort-btn" data-sort="name">Name</button>
          </div>
        </div>
        <div id="bp-list-host"></div>
      </div>
    </section>
  `;

  bindUploadForm();
  bindSearchAndSort();
  renderBlueprintGrid();
}

function bindDropzone(zoneEl, inputEl, onFile) {
  if (!zoneEl || !inputEl) return;

  ['dragenter', 'dragover'].forEach((evt) => {
    zoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      zoneEl.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    zoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      zoneEl.classList.remove('dragover');
    });
  });

  zoneEl.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) onFile(file);
  });

  inputEl.addEventListener('change', () => {
    const file = inputEl.files?.[0];
    if (file) onFile(file);
  });
}

function bindUploadForm() {
  const form = document.getElementById('bp-upload-form');
  const shipNameEl = document.getElementById('bp-ship-name');
  const creatorEl = document.getElementById('bp-creator-name');
  const descEl = document.getElementById('bp-description');
  const jsonZone = document.getElementById('bp-json-dropzone');
  const jsonInput = document.getElementById('bp-json-input');
  const jsonLabel = document.getElementById('bp-json-label');
  const jsonStatus = document.getElementById('bp-json-status');
  const thumbZone = document.getElementById('bp-thumb-dropzone');
  const thumbInput = document.getElementById('bp-thumb-input');
  const thumbLabel = document.getElementById('bp-thumb-label');
  const thumbPreview = document.getElementById('bp-thumb-preview');
  const thumbStatus = document.getElementById('bp-thumb-status');
  const feedbackEl = document.getElementById('bp-form-feedback');
  const submitBtn = document.getElementById('bp-submit-btn');

  bindDropzone(jsonZone, jsonInput, async (file) => {
    jsonZone.classList.remove('is-valid', 'is-error');
    jsonStatus.className = 'bp-verify-status';
    jsonStatus.textContent = 'Verifying blueprint...';

    const res = await validateBlueprintFile(file);
    if (!res.ok) {
      state.validatedJson = null;
      state.validatedStats = null;
      jsonZone.classList.add('is-error');
      jsonLabel.textContent = file.name;
      jsonStatus.className = 'bp-verify-status bp-verify-err';
      jsonStatus.textContent = `Rejected: ${res.error}`;
      return;
    }

    state.validatedJson = res.canonicalJson;
    state.validatedStats = res.stats;
    jsonZone.classList.add('is-valid');
    jsonLabel.textContent = file.name;
    jsonStatus.className = 'bp-verify-status bp-verify-ok';
    jsonStatus.textContent = `Verified Spacedronia v${res.stats.version} blueprint (${res.stats.partCount} parts, ${res.stats.subGridCount} grid${res.stats.subGridCount > 1 ? 's' : ''}).`;

    if (shipNameEl && !shipNameEl.value.trim() && res.suggestedName) {
      shipNameEl.value = res.suggestedName.slice(0, 64);
    }
  });

  bindDropzone(thumbZone, thumbInput, async (file) => {
    thumbZone.classList.remove('is-valid', 'is-error');
    thumbStatus.className = 'bp-verify-status';
    thumbStatus.textContent = 'Checking image...';

    const res = await validateAndCleanThumbnail(file);
    if (!res.ok) {
      state.validatedThumb = null;
      thumbZone.classList.add('is-error');
      thumbPreview.style.display = 'none';
      thumbLabel.textContent = file.name;
      thumbStatus.className = 'bp-verify-status bp-verify-err';
      thumbStatus.textContent = `Rejected: ${res.error}`;
      return;
    }

    state.validatedThumb = res.dataUrl;
    thumbZone.classList.add('is-valid');
    thumbPreview.src = res.dataUrl;
    thumbPreview.style.display = 'block';
    thumbLabel.textContent = file.name;
    thumbStatus.className = 'bp-verify-status bp-verify-ok';
    thumbStatus.textContent = `Verified thumbnail (${res.width}x${res.height}).`;
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.uploadsEnabled) {
      feedbackEl.className = 'bp-form-feedback bp-verify-err';
      feedbackEl.textContent = 'Blueprint uploads are not open yet.';
      return;
    }

    const shipName = (shipNameEl?.value || '').trim();
    const creatorName = (creatorEl?.value || '').trim();
    const description = (descEl?.value || '').trim();

    if (shipName.length < 2) {
      feedbackEl.className = 'bp-form-feedback bp-verify-err';
      feedbackEl.textContent = 'Please enter a ship name (at least 2 characters).';
      return;
    }
    if (!state.validatedJson) {
      feedbackEl.className = 'bp-form-feedback bp-verify-err';
      feedbackEl.textContent = 'Please drop a verified Spacedronia .json blueprint file.';
      return;
    }
    if (!state.validatedThumb) {
      feedbackEl.className = 'bp-form-feedback bp-verify-err';
      feedbackEl.textContent = 'Please also drop the drone thumbnail image.';
      return;
    }

    submitBtn.disabled = true;
    feedbackEl.className = 'bp-form-feedback';
    feedbackEl.textContent = 'Uploading...';

    try {
      const res = await fetch(`${state.apiBase}/api/blueprints`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shipName,
          creatorName,
          description,
          blueprintJson: state.validatedJson,
          thumbnailDataUrl: state.validatedThumb,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Upload failed (HTTP ${res.status}).`);
      }

      if (data.blueprint) {
        state.blueprints.unshift(data.blueprint);
      } else {
        await fetchBlueprints();
      }

      form.reset();
      state.validatedJson = null;
      state.validatedStats = null;
      state.validatedThumb = null;
      jsonZone.classList.remove('is-valid', 'is-error');
      thumbZone.classList.remove('is-valid', 'is-error');
      jsonLabel.textContent = 'Drop Spacedronia .json here or click';
      thumbLabel.textContent = 'Drop drone thumbnail image here or click';
      thumbPreview.style.display = 'none';
      jsonStatus.textContent = '';
      thumbStatus.textContent = '';

      feedbackEl.className = 'bp-form-feedback bp-verify-ok';
      feedbackEl.textContent = 'Blueprint posted.';
      renderBlueprintGrid();
    } catch (err) {
      feedbackEl.className = 'bp-form-feedback bp-verify-err';
      feedbackEl.textContent = err.message || 'Upload failed.';
    } finally {
      submitBtn.disabled = !state.uploadsEnabled;
    }
  });
}

function bindSearchAndSort() {
  const searchEl = document.getElementById('bp-search');
  const sortGroup = document.getElementById('bp-sort-group');

  searchEl?.addEventListener('input', () => {
    state.search = searchEl.value.trim().toLowerCase();
    renderBlueprintGrid();
  });

  sortGroup?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sort]');
    if (!btn) return;
    state.sort = btn.dataset.sort;
    sortGroup.querySelectorAll('.bp-sort-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.sort === state.sort);
    });
    renderBlueprintGrid();
  });
}

function getFilteredSortedBlueprints() {
  const q = state.search;
  let items = state.blueprints;

  if (q) {
    items = items.filter((bp) =>
      `${bp.shipName || ''} ${bp.creatorName || ''} ${bp.description || ''}`
        .toLowerCase()
        .includes(q)
    );
  }

  const copy = [...items];
  if (state.sort === 'name') {
    copy.sort((a, b) => (a.shipName || '').localeCompare(b.shipName || ''));
  } else if (state.sort === 'new') {
    copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } else if (state.sort === 'old') {
    copy.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  } else {
    copy.sort(
      (a, b) =>
        (b.score || 0) - (a.score || 0) ||
        (b.upvotes || 0) - (a.upvotes || 0) ||
        (b.createdAt || 0) - (a.createdAt || 0)
    );
  }
  return copy;
}

function renderBlueprintGrid() {
  const host = document.getElementById('bp-list-host');
  const countPill = document.getElementById('bp-count-pill');
  if (!host) return;

  const list = getFilteredSortedBlueprints();
  if (countPill) countPill.textContent = String(list.length);

  if (list.length === 0) {
    const emptyMsg = state.search ? 'No matches.' : 'No blueprints yet.';
    host.innerHTML = `<div class="inset-box coming-soon-box"><span class="empty-note">${esc(emptyMsg)}</span></div>`;
    return;
  }

  host.innerHTML = `
    <div class="blueprint-grid" id="bp-grid">
      ${list.map(renderBlueprintCard).join('')}
    </div>
  `;

  const grid = document.getElementById('bp-grid');
  grid?.addEventListener('click', (e) => {
    const voteBtn = e.target.closest('[data-vote-id]');
    if (voteBtn) {
      handleVote(voteBtn.dataset.voteId, Number(voteBtn.dataset.voteDir));
      return;
    }

    const thumb = e.target.closest('[data-thumb-id]');
    if (thumb) {
      const bp = state.blueprints.find((b) => b.id === thumb.dataset.thumbId);
      if (bp && state.lightbox) {
        state.lightbox.open({
          src: bp.thumbUrl,
          title: bp.shipName,
          resolvedKind: 'image',
        });
      }
    }
  });
}

function renderBlueprintCard(bp) {
  const creator = bp.creatorName ? `by ${esc(bp.creatorName)}` : 'Anonymous';
  const dateStr = formatDate(bp.createdAt);
  const partCount = bp.stats?.partCount;
  const subGridCount = bp.stats?.subGridCount;
  const voteDisabledAttr = state.votingEnabled ? '' : 'disabled title="Voting is upcoming"';
  const upClass = bp.userVote === 1 ? 'vote-btn voted-up' : 'vote-btn';
  const downClass = bp.userVote === -1 ? 'vote-btn voted-down' : 'vote-btn';
  const score = Number(bp.score || 0);
  const downloadHref = bp.downloadUrl || `${state.apiBase}/api/blueprints/${encodeURIComponent(bp.id)}/download`;

  return `
    <article class="blueprint-card">
      <div class="blueprint-thumb" data-thumb-id="${esc(bp.id)}" title="Click to inspect thumbnail">
        <img src="${esc(bp.thumbUrl)}" alt="${esc(bp.shipName)}" loading="lazy" />
      </div>
      <div class="blueprint-body">
        <div class="blueprint-head">
          <h3 class="blueprint-name">${esc(bp.shipName)}</h3>
          <span class="pill pill-done">VERIFIED</span>
        </div>
        <div class="blueprint-meta">
          <span>${creator}</span>
          ${dateStr ? `<span>&middot; ${esc(dateStr)}</span>` : ''}
        </div>
        ${bp.description ? `<p class="blueprint-desc">${esc(bp.description)}</p>` : ''}
        <div class="blueprint-stats">
          ${partCount ? `<span class="pill">${partCount} parts</span>` : ''}
          ${subGridCount > 1 ? `<span class="pill">${subGridCount} sub-grids</span>` : ''}
        </div>
      </div>
      <div class="blueprint-actions">
        <div class="vote-box">
          <button
            type="button"
            class="${upClass}"
            data-vote-id="${esc(bp.id)}"
            data-vote-dir="1"
            aria-label="Upvote ${esc(bp.shipName)}"
            ${voteDisabledAttr}
          >&#9650; ${Number(bp.upvotes || 0)}</button>
          <span class="vote-score" title="Net score">${score > 0 ? `+${score}` : score}</span>
          <button
            type="button"
            class="${downClass}"
            data-vote-id="${esc(bp.id)}"
            data-vote-dir="-1"
            aria-label="Downvote ${esc(bp.shipName)}"
            ${voteDisabledAttr}
          >&#9660; ${Number(bp.downvotes || 0)}</button>
        </div>
        <a
          href="${esc(downloadHref)}"
          download="${esc(bp.shipName)}.json"
          class="btn btn-slate bp-dl-btn"
        >Download JSON</a>
      </div>
    </article>
  `;
}

async function handleVote(id, dir) {
  if (!state.votingEnabled) return;
  const bp = state.blueprints.find((b) => b.id === id);
  if (!bp) return;

  const nextVote = bp.userVote === dir ? 0 : dir;
  try {
    const res = await fetch(`${state.apiBase}/api/blueprints/${encodeURIComponent(id)}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vote: nextVote }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return;

    bp.upvotes = data.upvotes;
    bp.downvotes = data.downvotes;
    bp.score = data.score;
    bp.userVote = data.userVote;
    saveLocalVote(id, data.userVote);
    renderBlueprintGrid();
  } catch (err) {
    console.error(err);
  }
}

async function initBlueprints() {
  const site = await initLayout('blueprints');
  state.apiBase = (site.blueprints?.apiBase || '').replace(/\/+$/, '');
  state.uploadsEnabled = Boolean(site.blueprints?.uploadsEnabled);
  state.votingEnabled = Boolean(site.blueprints?.votingEnabled);
  state.lockedMessage = site.blueprints?.lockedMessage || '';
  state.lightbox = createLightbox();

  await fetchBlueprints();

  const root = document.getElementById('blueprints-root');
  if (root) renderShell(root);
}

initBlueprints().catch((err) => console.error(err));

============================================================================ */
