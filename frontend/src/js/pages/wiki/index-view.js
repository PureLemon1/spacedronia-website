// Wiki category index with instant search filter
import { esc } from '../../core/html.js';

export function renderWikiIndex(root, articles) {
  if (articles.length === 0) {
    root.innerHTML = `
      <section class="panel panel-blueprint">
        <div class="panel-header">
          <h2 class="panel-title">Wiki</h2>
          <span class="pill">COMING SOON</span>
        </div>
        <div class="panel-body">
          <div class="inset-box coming-soon-box"><span class="empty-note">Coming soon.</span></div>
        </div>
      </section>
    `;
    return;
  }

  root.innerHTML = `
    <section class="panel panel-blueprint">
      <div class="panel-header">
        <h2 class="panel-title">Wiki</h2>
        <span class="pill">${articles.length}</span>
      </div>
      <div class="panel-body">
        <div class="wiki-toolbar">
          <input id="wiki-search" type="search" class="search-input" placeholder="Search..." aria-label="Search wiki" />
        </div>
        <div id="wiki-groups" class="stack"></div>
      </div>
    </section>
  `;

  const groupsEl = document.getElementById('wiki-groups');
  const searchEl = document.getElementById('wiki-search');

  const draw = (query = '') => {
    const q = query.trim().toLowerCase();
    const filtered = articles.filter((a) => `${a.title} ${a.category} ${a.summary || ''}`.toLowerCase().includes(q));

    const grouped = new Map();
    for (const art of filtered) {
      if (!grouped.has(art.category)) grouped.set(art.category, []);
      grouped.get(art.category).push(art);
    }

    if (grouped.size === 0) {
      groupsEl.innerHTML = `<div class="inset-box empty-note">No matches.</div>`;
      return;
    }

    groupsEl.innerHTML = [...grouped.entries()]
      .map(
        ([cat, items]) => `
        <section>
          <h3 class="wiki-category-title">${esc(cat)}</h3>
          <div class="grid-2">
            ${items
              .map(
                (a) => `
              <a href="/wiki?article=${encodeURIComponent(a.slug)}" class="inset-box mini-item">
                <div class="mini-item-head"><strong>${esc(a.title)}</strong></div>
                ${a.summary ? `<p>${esc(a.summary)}</p>` : ''}
              </a>`
              )
              .join('')}
          </div>
        </section>`
      )
      .join('');
  };

  searchEl.addEventListener('input', () => draw(searchEl.value));
  draw();
}
