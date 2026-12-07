// Single blog post reader view
import { esc, padIssue } from '../../core/html.js';
import { hydrateGifBlocks, renderBlocks } from '../../core/blocks.js';

export function renderBlogReader(container, posts, requestedId, basePath) {
  const ascPosts = [...posts].sort((a, b) => a.number - b.number);
  const idx = ascPosts.findIndex((p) => p.id === requestedId);
  const post = ascPosts[idx];

  if (!post) {
    container.innerHTML = `
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Blog / Log</h2></div>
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

  const tagsHtml = (post.tags || []).map((t) => `<span class="pill">${esc(t)}</span>`).join('');
  const metaLeft = post.author ? `${esc(post.author)} &middot; ${esc(post.date)}` : esc(post.date);

  container.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Blog / Log</h2>
        <span class="pill pill-progress">${esc(post.date)}</span>
      </div>
      <div class="panel-body">
        <h1 class="post-title-main">#${code} - ${esc(post.title)}</h1>
        <div class="meta-bar">
          <span>${metaLeft}</span>
          <div class="tag-row">${tagsHtml}</div>
        </div>
        <article class="rich-content">${renderBlocks(post.blocks)}</article>
        <nav class="post-nav" aria-label="Post navigation">
          <div>
            ${prev ? `<a href="${basePath}?post=${encodeURIComponent(prev.id)}" class="btn btn-slate">&larr; #${padIssue(prev.number)}</a>` : ''}
          </div>
          <a href="/updates" class="btn btn-slate">Updates &amp; Blog</a>
          <div>
            ${next ? `<a href="${basePath}?post=${encodeURIComponent(next.id)}" class="btn btn-slate">#${padIssue(next.number)} &rarr;</a>` : ''}
          </div>
        </nav>
      </div>
    </section>
  `;

  hydrateGifBlocks(container);
}
