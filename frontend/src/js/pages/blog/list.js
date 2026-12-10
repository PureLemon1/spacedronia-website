// Updates / Blog archive list view
import { renderPostCard } from '../../core/cards.js';

export function renderBlogList(container, posts, basePath) {
  container.innerHTML = `
    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">Updates</h2>
        <span class="pill">${posts.length}</span>
      </div>
      <div class="panel-body">
        ${
          posts.length
            ? `<div class="stack">${posts.map((p) => renderPostCard(p, basePath)).join('')}</div>`
            : `<div class="inset-box coming-soon-box"><span class="empty-note">No updates yet.</span></div>`
        }
      </div>
    </section>
  `;
}
