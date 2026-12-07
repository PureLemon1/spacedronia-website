// Sticky header renderer & logo fallback handler
import { esc } from './html.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Game', href: '/' },
  { id: 'updates', label: 'Updates', href: '/updates' },
  { id: 'wiki', label: 'Wiki', href: '/wiki' },
  { id: 'gallery', label: 'Gallery', href: '/gallery' },
];

export function mountHeader(site, activePage) {
  const host = document.getElementById('site-header');
  if (!host) return;

  const navHtml = NAV_ITEMS.map((item) => {
    const cls = item.id === activePage ? 'nav-tab active' : 'nav-tab';
    return `<a href="${item.href}" class="${cls}">${esc(item.label)}</a>`;
  }).join('');

  const brandHtml = site.headerLogo
    ? `<img id="header-logo-img" src="${esc(site.headerLogo)}" alt="${esc(site.name)}" class="brand-logo-text" />
       <span id="header-logo-fallback" class="wordmark" style="display:none">${esc(site.name)}</span>`
    : `<span class="wordmark">${esc(site.name)}</span>`;

  host.innerHTML = `
    <header class="site-header">
      <div class="page-shell header-inner">
        <a href="/" class="brand" aria-label="${esc(site.name)}">${brandHtml}</a>
        <nav class="main-nav" aria-label="Primary navigation">${navHtml}</nav>
      </div>
    </header>
  `;

  bindLogoFallback(site);
  bindStickyScroll();
}

function bindLogoFallback(site) {
  const logoImg = document.getElementById('header-logo-img');
  const logoFallback = document.getElementById('header-logo-fallback');
  if (!logoImg) return;

  let triedFallback = false;
  logoImg.addEventListener('error', () => {
    if (!triedFallback && site.headerLogoFallback) {
      triedFallback = true;
      logoImg.classList.add('brand-logo-jpg');
      logoImg.src = site.headerLogoFallback;
    } else {
      logoImg.style.display = 'none';
      if (logoFallback) logoFallback.style.display = 'inline-block';
    }
  });
}

function bindStickyScroll() {
  const stickyEl = document.getElementById('sticky-chrome');
  if (!stickyEl) return;

  const onScroll = () => stickyEl.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
