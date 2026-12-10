// Updates hub controller
import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { esc } from '../core/html.js';
import { renderMilestoneCard, renderPostCard } from '../core/cards.js';

function mountMilestones(milestones) {
  const panelEl = document.getElementById('updates-milestones-panel');
  const listEl = document.getElementById('roadmap-list');
  const filterBar = document.getElementById('status-filters');
  if (!panelEl || !listEl || !filterBar) return;

  if (milestones.length === 0) {
    panelEl.style.display = 'none';
    return;
  }

  panelEl.style.display = '';
  const uniqueStatuses = Array.from(new Set(milestones.map((m) => m.status).filter(Boolean)));
  if (uniqueStatuses.length <= 1) {
    filterBar.style.display = 'none';
    listEl.innerHTML = milestones.map(renderMilestoneCard).join('');
    return;
  }

  const statuses = ['All', ...uniqueStatuses];
  let active = 'All';

  const draw = () => {
    filterBar.innerHTML = statuses
      .map((s) => `<button type="button" class="filter-btn ${s === active ? 'active' : ''}" data-status="${esc(s)}">${esc(s)}</button>`)
      .join('');

    const visible = active === 'All' ? milestones : milestones.filter((m) => m.status === active);
    listEl.innerHTML = visible.length
      ? visible.map(renderMilestoneCard).join('')
      : `<div class="inset-box empty-note">None.</div>`;
  };

  filterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-status]');
    if (!btn) return;
    active = btn.dataset.status;
    draw();
  });

  draw();
}

function mountBlogPreview(posts) {
  const listEl = document.getElementById('updates-blog-list');
  const countEl = document.getElementById('updates-blog-count');
  if (countEl) countEl.textContent = String(posts.length);
  if (!listEl) return;

  listEl.innerHTML = posts.length
    ? posts.map((post) => renderPostCard(post, '/blog')).join('')
    : `<div class="inset-box coming-soon-box"><span class="empty-note">No updates yet.</span></div>`;
}

async function initUpdates() {
  await initLayout('updates');
  const [updatesData, blogData] = await Promise.all([
    loadJson('/data/updates.json'),
    loadJson('/data/blog.json'),
  ]);

  const sortedPosts = [...(blogData.posts || [])].sort((a, b) => b.number - a.number);
  mountMilestones(updatesData.milestones || []);
  mountBlogPreview(sortedPosts);
}

initUpdates().catch((err) => console.error(err));
