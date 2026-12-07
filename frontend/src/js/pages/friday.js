import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { esc, padIssue, renderBlocks, renderLogCard } from '../core/render.js';

async function initLog() {
  await initLayout('log');
  const data = await loadJson('data/friday.json');
  const posts = [...(data.posts || [])].sort((a, b) => b.number - a.number);

  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get('post');
  const container = document.getElementById('log-root');
  if (!container) return;

  if (requestedId) {
    const ascPosts = [...posts].sort((a, b) => a.number - b.number);
    const idx = ascPosts.findIndex((p) => p.id === requestedId);
    const post = ascPosts[idx];

    if (!post) {
      container.innerHTML = `
        <section class="panel">
          <div class="panel-header"><h2 class="panel-title">Log</h2></div>
          <div class="panel-body">
            <p class="empty-note" style="margin-bottom:14px;">Not found.</p>
            <a href="friday.html" class="btn btn-slate">&larr; Log</a>
          </div>
        </section>
      `;
      return;
    }

    const prev = idx > 0 ? ascPosts[idx - 1] : null;
    const next = idx < ascPosts.length - 1 ? ascPosts[idx + 1] : null;
    const code = padIssue(post.number);
    document.title = `Log #${code} — Spacedronia`;

    const tagsHtml = (post.tags || [])
      .map((t) => `<span class="pill">${esc(t)}</span>`)
      .join('');

    container.innerHTML = `
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Log #${code} &mdash; ${esc(post.title)}</h2>
          <span class="pill pill-progress">${esc(post.date)}</span>
        </div>
        <div class="panel-body">
          <div class="meta-bar">
            <span>${esc(post.author)}</span>
            <div class="tag-row">${tagsHtml}</div>
          </div>
          <article class="rich-content">${renderBlocks(post.blocks)}</article>
          <nav class="post-nav" aria-label="Log navigation">
            <div>
              ${prev ? `<a href="friday.html?post=${encodeURIComponent(prev.id)}" class="btn btn-slate">&larr; #${padIssue(prev.number)}</a>` : ''}
            </div>
            <a href="friday.html" class="btn btn-slate">All Logs</a>
            <div>
              ${next ? `<a href="friday.html?post=${encodeURIComponent(next.id)}" class="btn btn-slate">#${padIssue(next.number)} &rarr;</a>` : ''}
            </div>
          </nav>
        </div>
      </section>
    `;
    return;
  }

  container.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Log</h2>
        <span class="pill">${posts.length}</span>
      </div>
      <div class="panel-body">
        ${
          posts.length
            ? `<div class="stack">${posts.map(renderLogCard).join('')}</div>`
            : `<div class="inset-box coming-soon-box"><span class="empty-note">No logs yet.</span></div>`
        }
      </div>
    </section>
  `;
}

initLog().catch((err) => console.error(err));
