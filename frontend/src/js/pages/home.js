// Homepage controller
import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { createLoopingVideo, esc, statusPillClass } from '../core/html.js';
import { renderPostCard } from '../core/cards.js';

const SOCIAL_ICONS = {
  youtube:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg>',
  x:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z"/></svg>',
  tiktok:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V8.9a6.34 6.34 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2 6.34 6.34 0 0 0 9.49 21.5a6.34 6.34 0 0 0 6.34-6.34V8.57a8.16 8.16 0 0 0 4.77 1.52V6.69h-1.01Z"/></svg>',
  reddit:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm5.8 11.4a1.5 1.5 0 0 1-1.3 1.4 4.2 4.2 0 0 1-4.5 2.8 4.2 4.2 0 0 1-4.5-2.8 1.5 1.5 0 1 1 1.2-2.6 5.9 5.9 0 0 1 2.9-.8l.7-3.3a.4.4 0 0 1 .5-.3l2.4.5a1.1 1.1 0 1 1-.2.8l-2-.4-.5 2.7a5.9 5.9 0 0 1 3 .8 1.5 1.5 0 0 1 2.3 1.2Zm-8-.2a.9.9 0 1 0 .9.9.9.9 0 0 0-.9-.9Zm4.4 0a.9.9 0 1 0 .9.9.9.9 0 0 0-.9-.9Zm-4.1 2.5a.4.4 0 0 0 0 .5 3.1 3.1 0 0 0 3.8 0 .4.4 0 0 0-.5-.6 2.3 2.3 0 0 1-2.8 0 .4.4 0 0 0-.5.1Z"/></svg>',
};

function bindClickablePanel(id, href) {
  const panel = document.getElementById(id);
  if (!panel) return;

  panel.addEventListener('click', (e) => {
    if (e.target.closest('a, button, input, select, textarea')) return;
    if (window.getSelection()?.toString()) return;
    if (e.ctrlKey || e.metaKey) {
      window.open(href, '_blank', 'noopener');
    } else {
      window.location.href = href;
    }
  });

  panel.addEventListener('auxclick', (e) => {
    if (e.button !== 1) return;
    if (e.target.closest('a, button, input, select, textarea')) return;
    e.preventDefault();
    window.open(href, '_blank', 'noopener');
  });

  panel.addEventListener('keydown', (e) => {
    if (e.target !== panel) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      window.location.href = href;
    }
  });
}

function renderSteamWidget(site) {
  const widgetEl = document.getElementById('steam-widget-slot');
  if (!widgetEl || !site.steam?.appId) return;

  widgetEl.innerHTML = `
    <section class="panel">
      <div class="panel-header"><h2 class="panel-title">Steam</h2></div>
      <div class="panel-body">
        <iframe src="https://store.steampowered.com/widget/${encodeURIComponent(site.steam.appId)}/"
                width="100%" height="190" style="border:0; display:block;" title="Spacedronia Steam"></iframe>
      </div>
    </section>
  `;
}

function updateBlueprintsCard(site) {
  const pill = document.getElementById('home-blueprints-pill');
  const enabled = Boolean(site.blueprints?.uploadsEnabled);

  if (pill) {
    pill.textContent = enabled ? 'OPEN' : 'UPCOMING';
    pill.className = enabled ? 'pill pill-done' : 'pill pill-progress';
  }
}

function renderUpdatesSummary(updatesData, blogData) {
  const el = document.getElementById('home-updates');
  if (!el) return;

  const milestones = (updatesData.milestones || []).slice(0, 3);
  const posts = [...(blogData.posts || [])].sort((a, b) => b.number - a.number).slice(0, 4);

  const items = [
    ...milestones.map(
      (m) => `
      <a href="${esc(m.href || '/updates')}" class="inset-box mini-item">
        <div class="mini-item-head">
          <strong>${esc(m.title)}</strong>
          ${m.status ? `<span class="${statusPillClass(m.status)}">${esc(m.status)}</span>` : ''}
        </div>
        ${m.summary ? `<p>${esc(m.summary)}</p>` : ''}
      </a>`
    ),
    ...posts.map((post) => renderPostCard(post, '/blog')),
  ];

  el.innerHTML = items.length ? items.join('') : `<div class="inset-box empty-note">Coming soon.</div>`;
}

function renderGalleryPreview(galleryData) {
  const el = document.getElementById('home-gallery');
  if (!el) return;

  const items = (galleryData.items || []).map((item) => ({ ...item, resolvedKind: 'image' }));
  if (items.length === 0) {
    el.innerHTML = `<div class="inset-box empty-note">Coming soon.</div>`;
    return;
  }

  el.innerHTML = items
    .map(
      (item, index) => `
      <div class="home-gallery-tile">
        <div class="home-gallery-media">
          <img class="home-gallery-img" data-index="${index}" src="${esc(item.src)}" alt="${esc(item.title || '')}" loading="lazy" />
        </div>
      </div>`
    )
    .join('');

  el.querySelectorAll('.home-gallery-img').forEach((img) => {
    const item = items[Number(img.dataset.index)];
    let triedFallback = false;

    const onError = () => {
      if (item.type === 'gif' || item.type === 'video') {
        if (item.resolvedKind === 'video') return;
        item.resolvedKind = 'video';
        const video = createLoopingVideo(item.videoFallback, item.webmFallback);
        img.replaceWith(video);
        video.play().catch(() => {});
        return;
      }

      if (!triedFallback && item?.fallbackSrc) {
        triedFallback = true;
        img.src = item.fallbackSrc;
      }
    };

    img.addEventListener('error', onError);
    if (img.complete && img.naturalWidth === 0) onError();
  });
}

function renderSocials(site) {
  const panel = document.getElementById('home-socials-panel');
  const host = document.getElementById('home-socials');
  const socials = site.socials || [];
  if (!panel || !host || socials.length === 0) return;

  panel.style.display = '';
  host.innerHTML = socials
    .map((s) => {
      const icon = SOCIAL_ICONS[s.id] || '';
      return `
        <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="social-link">
          ${icon}
          <span>${esc(s.label)}</span>
          ${s.handle ? `<span class="social-link-handle">${esc(s.handle)}</span>` : ''}
        </a>`;
    })
    .join('');
}

async function initHome() {
  const [site, updatesData, blogData, galleryData] = await Promise.all([
    initLayout('home'),
    loadJson('/data/updates.json'),
    loadJson('/data/blog.json'),
    loadJson('/data/gallery.json'),
  ]);

  bindClickablePanel('home-updates-panel', '/updates');
  updateBlueprintsCard(site);
  renderUpdatesSummary(updatesData, blogData);
  renderGalleryPreview(galleryData);
  renderSocials(site);
  renderSteamWidget(site);
}

initHome().catch((err) => console.error(err));
