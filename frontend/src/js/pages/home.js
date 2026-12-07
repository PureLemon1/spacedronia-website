// Homepage controller
import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { esc, statusPillClass } from '../core/html.js';
import { renderPostCard } from '../core/cards.js';

function renderAbout(site) {
  const aboutEl = document.getElementById('about-body');
  if (!aboutEl) return;

  const paragraphs = site.aboutParagraphs || [];
  const images = site.aboutImages || [];

  if (paragraphs.length === 0 && images.length === 0) {
    aboutEl.innerHTML = `<div class="inset-box empty-note">Coming soon.</div>`;
    return;
  }

  const pHtml = paragraphs.map((p) => `<p>${esc(p)}</p>`).join('');
  const imgHtml = images.length
    ? `<div class="about-thumbs">${images
        .map(
          (item) => `
          <a href="/gallery" class="about-thumb-card">
            <img src="${esc(item.image)}" alt="${esc(item.caption || '')}" loading="lazy" onerror="this.style.display='none'" />
            ${item.caption ? `<span>${esc(item.caption)}</span>` : ''}
          </a>`
        )
        .join('')}</div>`
    : '';

  aboutEl.innerHTML = `<div class="about-copy">${pHtml}</div>${imgHtml}`;
}

function renderSteamWidget(site) {
  const widgetEl = document.getElementById('steam-widget-slot');
  if (!widgetEl || !site.steam?.appId) return;

  widgetEl.innerHTML = `
    <section class="panel">
      <div class="panel-header"><h2 class="panel-title">Steam</h2></div>
      <div class="panel-body">
        <iframe src="https://store.steampowered.com/widget/${encodeURIComponent(site.steam.appId)}/"
                width="100%" height="190" style="border:0; display:block;" title="Spacedronia Steam"></iframe>
      </div>
    </section>
  `;
}

function renderUpdatesSummary(updatesData, blogData) {
  const el = document.getElementById('home-updates');
  if (!el) return;

  const milestones = (updatesData.milestones || []).slice(0, 3);
  const posts = [...(blogData.posts || [])].sort((a, b) => b.number - a.number).slice(0, 2);

  const items = [
    ...milestones.map(
      (m) => `
      <a href="${esc(m.href || '/updates')}" class="inset-box mini-item">
        <div class="mini-item-head">
          <strong>${esc(m.title)}</strong>
          ${m.status ? `<span class="${statusPillClass(m.status)}">${esc(m.status)}</span>` : ''}
        </div>
        ${m.summary ? `<p>${esc(m.summary)}</p>` : ''}
      </a>`
    ),
    ...posts.map((post) => renderPostCard(post, '/blog')),
  ];

  el.innerHTML = items.length ? items.join('') : `<div class="inset-box empty-note">Coming soon.</div>`;
}

async function initHome() {
  const [site, updatesData, blogData] = await Promise.all([
    initLayout('home'),
    loadJson('/data/updates.json'),
    loadJson('/data/blog.json'),
  ]);

  renderAbout(site);
  renderSteamWidget(site);
  renderUpdatesSummary(updatesData, blogData);
}

initHome().catch((err) => console.error(err));
