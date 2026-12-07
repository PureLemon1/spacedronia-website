// Gallery grid controller with automatic image/GIF-video fallbacks & lightbox
import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { createLoopingVideo, esc } from '../core/html.js';
import { createLightbox } from '../ui/lightbox.js';

function attachFallbacks(rootEl, items) {
  rootEl.querySelectorAll('.gallery-img').forEach((img) => {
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
        item.src = item.fallbackSrc;
        img.src = item.fallbackSrc;
      }
    };

    img.addEventListener('error', onError);
    if (img.complete && img.naturalWidth === 0) onError();
  });
}

async function initGallery() {
  const [, galleryData] = await Promise.all([
    initLayout('gallery'),
    loadJson('/data/gallery.json'),
  ]);

  const items = (galleryData.items || []).map((item) => ({ ...item, resolvedKind: 'image' }));
  const rootEl = document.getElementById('gallery-root');
  if (!rootEl) return;

  if (items.length === 0) {
    rootEl.innerHTML = `
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Gallery</h2>
          <span class="pill">COMING SOON</span>
        </div>
        <div class="panel-body">
          <div class="inset-box coming-soon-box"><span class="empty-note">Coming soon.</span></div>
        </div>
      </section>
    `;
    return;
  }

  const gridClass = items.length === 1 ? 'gallery-single' : 'grid-2';

  rootEl.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Gallery</h2>
        <span class="pill">${items.length}</span>
      </div>
      <div class="panel-body">
        <div id="gallery-grid" class="${gridClass}">
          ${items
            .map(
              (item, index) => `
              <article class="media-card" data-index="${index}">
                <div class="media-card-img-wrap">
                  <img class="gallery-img" data-index="${index}" src="${esc(item.src)}" alt="${esc(item.title || '')}" loading="lazy" />
                </div>
                ${
                  item.title || item.category || item.description
                    ? `<div class="media-card-body">
                        ${item.category ? `<span class="pill">${esc(item.category)}</span>` : ''}
                        ${item.title ? `<h3>${esc(item.title)}</h3>` : ''}
                        ${item.description ? `<p>${esc(item.description)}</p>` : ''}
                      </div>`
                    : ''
                }
              </article>`
            )
            .join('')}
        </div>
      </div>
    </section>
  `;

  attachFallbacks(rootEl, items);

  const lightbox = createLightbox();
  document.getElementById('gallery-grid')?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-index]');
    if (!card) return;
    lightbox.open(items[Number(card.dataset.index)]);
  });
}

initGallery().catch((err) => console.error(err));
