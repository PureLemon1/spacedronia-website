// Reusable HTML card templates for blog posts & roadmap milestones
import { esc, padIssue, statusPillClass, swapExtFallback } from './html.js';

export function renderPostCard(post, basePath = '/blog') {
  const code = padIssue(post.number);
  const href = `${basePath}?post=${encodeURIComponent(post.id)}`;
  const altThumb = swapExtFallback(post.thumbnail || '');
  const fallback = `<span style=&quot;font-size:0.65rem;color:#7f91aa&quot;>LOG</span><strong style=&quot;color:#ff9e2c&quot;>#${code}</strong>`;
  const onErr = altThumb
    ? `if(!this.dataset.f){this.dataset.f='1';this.src='${esc(altThumb)}';}else{this.parentElement.innerHTML='${fallback}';}`
    : `this.parentElement.innerHTML='${fallback}'`;

  const thumbHtml = post.thumbnail
    ? `<img src="${esc(post.thumbnail)}" alt="${esc(post.title)}" loading="lazy" onerror="${onErr}" />`
    : `<span style="font-size:0.65rem;color:#7f91aa">LOG</span><strong style="color:#ff9e2c">#${code}</strong>`;

  const metaLine = post.author
    ? `${esc(post.author)} &middot; ${esc(post.date)}`
    : esc(post.date);

  return `
    <article class="post-card">
      <a href="${href}" class="post-thumb" aria-label="Post #${code}">
        ${thumbHtml}
      </a>
      <div>
        <h3><a href="${href}">#${code} - ${esc(post.title)}</a></h3>
        <div class="post-meta">${metaLine}</div>
        ${post.summary ? `<p class="post-summary">${esc(post.summary)}</p>` : ''}
      </div>
    </article>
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
