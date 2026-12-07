// Site footer with version number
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
        <div class="footer-links">
          <a href="/updates">Updates</a>
          <a href="/blog">Blog</a>
          <a href="/log">Log</a>
          <a href="/wiki">Wiki</a>
          <a href="/gallery">Gallery</a>
          <a href="mailto:${esc(site.contactEmail)}">Contact</a>
        </div>
      </div>
    </footer>
  `;
}
