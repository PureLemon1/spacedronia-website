// Sticky header renderer, logo fallback & mobile 3-line menu toggle
import { esc } from './html.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Game', href: '/' },
  { id: 'updates', label: 'Updates', href: '/updates' },
  { id: 'blueprints', label: 'Blueprints', href: '/blueprints' },
  { id: 'wiki', label: 'Wiki', href: '/wiki' },
  { id: 'gallery', label: 'Gallery', href: '/gallery' },
];

export function mountHeader(site, activePage) {
  const host = document.getElementById('site-header');
  if (!host) return;

  const navHtml = NAV_ITEMS.map((item) => {
    const cls = item.id === activePage ? 'nav-tab active' : 'nav-tab';
    return `<a href="${item.href}" class="${cls}"><span>${esc(item.label)}</span></a>`;
  }).join('');

  const brandHtml = site.headerLogo
    ? `<img id="header-logo-img" src="${esc(site.headerLogo)}" alt="${esc(site.name)}" class="brand-logo-text" />
       <span id="header-logo-fallback" class="wordmark" style="display:none">${esc(site.name)}</span>`
    : `<span class="wordmark">${esc(site.name)}</span>`;

  host.innerHTML = `
    <header class="site-header">
      <div class="page-shell header-inner">
        <a href="/" class="brand" aria-label="${esc(site.name)}">${brandHtml}</a>
        <button
          type="button"
          id="nav-toggle"
          class="nav-toggle"
          aria-label="Open navigation menu"
          aria-expanded="false"
          aria-controls="main-nav"
        >
          <span class="nav-toggle-bar"></span>
          <span class="nav-toggle-bar"></span>
          <span class="nav-toggle-bar"></span>
        </button>
        <nav id="main-nav" class="main-nav" aria-label="Primary navigation">${navHtml}</nav>
      </div>
    </header>
  `;

  bindLogoFallback(site);
  bindStickyScroll();
  bindMobileMenu();
}

function bindMobileMenu() {
  const toggleBtn = document.getElementById('nav-toggle');
  const navEl = document.getElementById('main-nav');
  const headerEl = document.getElementById('site-header');
  if (!toggleBtn || !navEl) return;

  const setOpen = (open) => {
    navEl.classList.toggle('is-open', open);
    toggleBtn.classList.toggle('is-open', open);
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggleBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  };

  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!navEl.classList.contains('is-open'));
  });

  navEl.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });

  document.addEventListener('click', (e) => {
    if (!navEl.classList.contains('is-open')) return;
    if (headerEl && !headerEl.contains(e.target)) setOpen(false);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navEl.classList.contains('is-open')) {
      setOpen(false);
      toggleBtn.focus();
    }
  });

  const desktopMq = window.matchMedia('(min-width: 861px)');
  const onMediaChange = (e) => {
    if (e.matches) setOpen(false);
  };
  if (desktopMq.addEventListener) {
    desktopMq.addEventListener('change', onMediaChange);
  } else if (desktopMq.addListener) {
    desktopMq.addListener(onMediaChange);
  }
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
