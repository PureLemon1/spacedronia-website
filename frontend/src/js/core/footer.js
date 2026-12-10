// Site footer with version number (no navigation buttons)
import { esc } from './html.js';

export function mountFooter(site) {
  const host = document.getElementById('site-footer');
  if (!host) return;

  const year = new Date().getFullYear();
  const versionHtml = site.version
    ? ` &middot; <span class="site-version">v${esc(site.version)}</span>`
    : '';

  host.innerHTML = `
    <footer class="site-footer">
      <div class="page-shell footer-inner">
        <div>&copy; ${year} <strong>${esc(site.name)}</strong>${versionHtml}</div>
      </div>
    </footer>
  `;
}
