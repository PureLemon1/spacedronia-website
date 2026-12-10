// Single update / blog post reader view
import { esc, padIssue, statusPillClass } from '../../core/html.js';
import { hydrateGifBlocks, renderBlocks } from '../../core/blocks.js';

const UPDATE_ICON_SVG =
  '<svg class="post-status-icon" viewBox="0 0 16 16" aria-hidden="true">' +
  '<path d="M13.5 8a5.5 5.5 0 0 1-9.4 3.9L2.5 10.3" />' +
  '<path d="M2.5 13.5v-3.2h3.2" />' +
  '<path d="M2.5 8a5.5 5.5 0 0 1 9.4-3.9l1.6 1.6" />' +
  '<path d="M13.5 2.5v3.2h-3.2" />' +
  '</svg>';

export function renderBlogReader(container, posts, requestedId, basePath) {
  const ascPosts = [...posts].sort((a, b) => a.number - b.number);
  const idx = ascPosts.findIndex((p) => p.id === requestedId);
  const post = ascPosts[idx];

  if (!post) {
    container.innerHTML = `
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Updates</h2></div>
        <div class="panel-body">
          <p class="empty-note" style="margin-bottom:14px;">Not found.</p>
          <a href="/updates" class="btn btn-slate">&larr; Updates</a>
        </div>
      </section>
    `;
    return;
  }

  const prev = idx > 0 ? ascPosts[idx - 1] : null;
  const next = idx < ascPosts.length - 1 ? ascPosts[idx + 1] : null;
  const code = padIssue(post.number);
  document.title = `#${code} - ${post.title} — Spacedronia`;

  const tags = (post.tags || []).filter((t) => String(t).toLowerCase() !== 'devlog');
  const tagsHtml = tags.length
    ? `<div class="tag-row">${tags.map((t) => `<span class="pill">${esc(t)}</span>`).join('')}</div>`
    : '';
  const metaLeft = post.author ? `${esc(post.author)} &middot; ${esc(post.date)}` : esc(post.date);

  const headerBadgeHtml = post.status
    ? `<span class="${statusPillClass(post.status)} post-status-pill" title="${esc(post.statusHint || post.status)}">${UPDATE_ICON_SVG}<span>${esc(post.status)}</span></span>`
    : '';

  container.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Updates</h2>
        ${headerBadgeHtml}
      </div>
      <div class="panel-body">
        <h1 class="post-title-main">#${code} - ${esc(post.title)}</h1>
        <div class="meta-bar">
          <span>${metaLeft}</span>
          ${tagsHtml}
        </div>
        <article class="rich-content">${renderBlocks(post.blocks)}</article>
        <nav class="post-nav" aria-label="Post navigation">
          <div>
            ${prev ? `<a href="${basePath}?post=${encodeURIComponent(prev.id)}" class="btn btn-slate">&larr; #${padIssue(prev.number)}</a>` : ''}
          </div>
          <a href="/updates" class="btn btn-slate">All Updates</a>
          <div>
            ${next ? `<a href="${basePath}?post=${encodeURIComponent(next.id)}" class="btn btn-slate">#${padIssue(next.number)} &rarr;</a>` : ''}
          </div>
        </nav>
      </div>
    </section>
  `;

  hydrateGifBlocks(container);
}
