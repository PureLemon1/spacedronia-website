// Wiki single-article reader with sidebar navigation
import { esc } from '../../core/html.js';
import { hydrateGifBlocks, renderBlocks } from '../../core/blocks.js';

export function renderWikiReader(root, articles, slug) {
  const article = articles.find((a) => a.slug === slug);
  if (!article) {
    root.innerHTML = `
      <section class="panel">
        <div class="panel-header"><h2 class="panel-title">Wiki</h2></div>
        <div class="panel-body">
          <p class="empty-note" style="margin-bottom:14px;">Not found.</p>
          <a href="/wiki" class="btn btn-slate">&larr; Wiki</a>
        </div>
      </section>
    `;
    return;
  }

  document.title = `${article.title} — Spacedronia Wiki`;

  const sidebarLinks = articles
    .map(
      (item) => `
      <a href="/wiki?article=${encodeURIComponent(item.slug)}"
         class="wiki-sidebar-link ${item.slug === article.slug ? 'active' : ''}">
        <span class="wiki-sidebar-cat">${esc(item.category)}</span>
        <span>${esc(item.title)}</span>
      </a>`
    )
    .join('');

  root.innerHTML = `
    <div class="wiki-reader-layout">
      <aside>
        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">Wiki</h2></div>
          <div class="panel-body">
            <nav class="wiki-sidebar-nav" aria-label="Wiki articles">${sidebarLinks}</nav>
          </div>
          <div class="panel-footer"><a href="/wiki">All &rarr;</a></div>
        </section>
      </aside>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${esc(article.title)}</h2>
          <span class="pill">${esc(article.category)}</span>
        </div>
        <div class="panel-body">
          ${article.updated ? `<div class="meta-bar"><span>${esc(article.updated)}</span></div>` : ''}
          <article class="rich-content">${renderBlocks(article.blocks)}</article>
        </div>
      </section>
    </div>
  `;

  hydrateGifBlocks(root);
}
