// Reusable lightbox modal for images and silent looping videos
import { createLoopingVideo } from '../core/html.js';

export function createLightbox() {
  const modal = document.getElementById('lightbox');
  const stage = document.getElementById('lightbox-stage');
  const titleEl = document.getElementById('lightbox-title');
  const closeBtn = document.getElementById('lightbox-close');

  function close() {
    modal?.classList.remove('open');
    if (stage) stage.innerHTML = '';
  }

  function open(item) {
    if (!item || !modal || !stage) return;
    stage.innerHTML = '';

    if (item.resolvedKind === 'video') {
      const video = createLoopingVideo(item.videoFallback, item.webmFallback);
      stage.appendChild(video);
      video.play().catch(() => {});
    } else {
      const img = document.createElement('img');
      img.src = item.src;
      img.alt = item.title || '';
      stage.appendChild(img);
    }

    if (titleEl) titleEl.textContent = item.title || '';
    modal.classList.add('open');
  }

  closeBtn?.addEventListener('click', close);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  return { open, close };
}
