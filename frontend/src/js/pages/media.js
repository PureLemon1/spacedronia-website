import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { esc } from '../core/render.js';

async function initMedia() {
  const [, mediaData] = await Promise.all([
    initLayout('media'),
    loadJson('data/media.json'),
  ]);

  const items = mediaData.items || [];
  const rootEl = document.getElementById('media-root');
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxClose = document.getElementById('lightbox-close');

  if (!rootEl) return;

  if (items.length === 0) {
    rootEl.innerHTML = `
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Media</h2>
          <span class="pill">COMING SOON</span>
        </div>
        <div class="panel-body">
          <div class="inset-box coming-soon-box">
            <span class="empty-note">Coming soon.</span>
          </div>
        </div>
      </section>
    `;
    return;
  }

  rootEl.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Media</h2>
        <span class="pill">${items.length}</span>
      </div>
      <div class="panel-body">
        <div id="media-grid" class="grid-2">
          ${items
            .map(
              (item, index) => `
              <article class="media-card" data-index="${index}">
                <div class="media-card-img-wrap">
                  <img src="${esc(item.src)}" alt="${esc(item.title || '')}" loading="lazy" />
                </div>
                <div class="media-card-body">
                  ${item.category ? `<span class="pill">${esc(item.category)}</span>` : ''}
                  ${item.title ? `<h3>${esc(item.title)}</h3>` : ''}
                  ${item.description ? `<p>${esc(item.description)}</p>` : ''}
                </div>
              </article>
            `
            )
            .join('')}
        </div>
      </div>
    </section>
  `;

  const gridEl = document.getElementById('media-grid');
  gridEl?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-index]');
    if (!card) return;
    const item = items[Number(card.dataset.index)];
    if (!item || !lightbox) return;
    lightboxImg.src = item.src;
    lightboxImg.alt = item.title || '';
    lightboxTitle.textContent = item.title || '';
    lightbox.classList.add('open');
  });

  function closeLightbox() {
    lightbox?.classList.remove('open');
  }

  lightboxClose?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });
}

initMedia().catch((err) => console.error(err));
