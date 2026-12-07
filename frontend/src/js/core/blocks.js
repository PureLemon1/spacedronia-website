// Renders structured JSON content blocks (headings, paragraphs, lists, links, images, GIFs)
import { createLoopingVideo, esc, swapExtFallback } from './html.js';

export function renderBlocks(blocks = []) {
  return blocks.map(renderBlock).join('');
}

function renderBlock(block) {
  switch (block.type) {
    case 'heading':
      return `<h3>${esc(block.text)}</h3>`;
    case 'paragraph':
      return `<p>${esc(block.text)}</p>`;
    case 'list': {
      const items = (block.items || []).map((item) => `<li>${esc(item)}</li>`).join('');
      return `<ul>${items}</ul>`;
    }
    case 'links': {
      const links = (block.items || [])
        .map(
          (item) =>
            `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-slate">${esc(item.label)}</a>`
        )
        .join('');
      return `<div class="rich-links">${links}</div>`;
    }
    case 'image': {
      const altSrc = swapExtFallback(block.src || '');
      const onErr = altSrc
        ? `if(!this.dataset.f){this.dataset.f='1';this.src='${esc(altSrc)}';}else{this.closest('figure').style.display='none';}`
        : `this.closest('figure').style.display='none'`;
      return `
        <figure>
          <img src="${esc(block.src)}" alt="${esc(block.caption || '')}" loading="lazy" onerror="${onErr}" />
          ${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}
        </figure>
      `;
    }
    case 'gif':
    case 'video': {
      const mp4 = block.videoFallback || (block.src || '').replace(/\.gif$/i, '.mp4');
      const webm = block.webmFallback || (block.src || '').replace(/\.gif$/i, '.webm');
      return `
        <figure class="gif-figure" data-mp4-src="${esc(mp4)}" data-webm-src="${esc(webm)}">
          <img class="gif-media" src="${esc(block.src || '')}" alt="${esc(block.caption || '')}" loading="lazy" />
          ${block.caption ? `<figcaption>${esc(block.caption)}</figcaption>` : ''}
        </figure>
      `;
    }
    case 'callout':
      return `<div class="rich-callout">${esc(block.text)}</div>`;
    default:
      return '';
  }
}

export function hydrateGifBlocks(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll('.gif-figure').forEach((fig) => {
    const img = fig.querySelector('img.gif-media');
    if (!img) return;

    const swapToVideo = () => {
      if (fig.dataset.swapped) return;
      fig.dataset.swapped = '1';
      const video = createLoopingVideo(fig.dataset.mp4Src, fig.dataset.webmSrc, 'gif-media');
      img.replaceWith(video);
      video.play().catch(() => {});
    };

    img.addEventListener('error', swapToVideo);
    if (img.complete && img.naturalWidth === 0) swapToVideo();
  });
}
