// Reusable HTML card templates for blog posts & roadmap milestones
import { esc, padIssue, statusPillClass, swapExtFallback } from './html.js';

const UPDATE_ICON_SVG =
  '<svg class="post-status-icon" viewBox="0 0 16 16" aria-hidden="true">' +
  '<path d="M13.5 8a5.5 5.5 0 0 1-9.4 3.9L2.5 10.3" />' +
  '<path d="M2.5 13.5v-3.2h3.2" />' +
  '<path d="M2.5 8a5.5 5.5 0 0 1 9.4-3.9l1.6 1.6" />' +
  '<path d="M13.5 2.5v3.2h-3.2" />' +
  '</svg>';

export function renderPostCard(post, basePath = '/blog') {
  const code = padIssue(post.number);
  const href = `${basePath}?post=${encodeURIComponent(post.id)}`;
  const altThumb = swapExtFallback(post.thumbnail || '');
  const fallback = `<strong class=&quot;post-thumb-code&quot;>#${code}</strong>`;
  const onErr = altThumb
    ? `if(!this.dataset.f){this.dataset.f='1';this.src='${esc(altThumb)}';}else{this.parentElement.innerHTML='${fallback}';}`
    : `this.parentElement.innerHTML='${fallback}'`;

  const thumbHtml = post.thumbnail
    ? `<img src="${esc(post.thumbnail)}" alt="${esc(post.title)}" loading="lazy" onerror="${onErr}" />`
    : `<strong class="post-thumb-code">#${code}</strong>`;

  const metaLine = post.author
    ? `${esc(post.author)} &middot; ${esc(post.date)}`
    : esc(post.date);

  const statusHtml = post.status
    ? `<span class="${statusPillClass(post.status)} post-status-pill" title="${esc(post.statusHint || post.status)}">${UPDATE_ICON_SVG}<span>${esc(post.status)}</span></span>`
    : '';

  return `
    <a href="${href}" class="post-card" aria-label="Read #${code} - ${esc(post.title)}">
      <div class="post-thumb">
        ${thumbHtml}
      </div>
      <div class="post-card-content">
        <div class="post-card-head">
          <h3>#${code} - ${esc(post.title)}</h3>
          ${statusHtml}
        </div>
        <div class="post-meta">${metaLine}</div>
        ${post.summary ? `<p class="post-summary">${esc(post.summary)}</p>` : ''}
      </div>
    </a>
  `;
}

export function renderMilestoneCard(m) {
  const inner = `
    <div class="mini-item-head">
      <div>
        ${m.milestone ? `<span class="milestone-code">${esc(m.milestone)}</span>` : ''}
        <h3>${esc(m.title)}</h3>
      </div>
      ${m.status ? `<span class="${statusPillClass(m.status)}">${esc(m.status)}</span>` : ''}
    </div>
    ${m.summary ? `<p style="color:var(--text-body); margin-top:8px;">${esc(m.summary)}</p>` : ''}
    ${
      m.highlights?.length
        ? `<ul class="milestone-highlights">${m.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>`
        : ''
    }
  `;

  if (m.href) {
    return `<a href="${esc(m.href)}" class="inset-box milestone-card mini-item">${inner}</a>`;
  }
  return `<article class="inset-box milestone-card">${inner}</article>`;
}
