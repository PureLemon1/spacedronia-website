// Blog archive list view
import { renderPostCard } from '../../core/cards.js';

export function renderBlogList(container, posts, basePath) {
  container.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Blog / Log</h2>
        <span class="pill">${posts.length}</span>
      </div>
      <div class="panel-body">
        ${
          posts.length
            ? `<div class="stack">${posts.map((p) => renderPostCard(p, basePath)).join('')}</div>`
            : `<div class="inset-box coming-soon-box"><span class="empty-note">No posts yet.</span></div>`
        }
      </div>
      <div class="panel-footer">
        <a href="/updates">&larr; Back to Updates</a>
      </div>
    </section>
  `;
}
