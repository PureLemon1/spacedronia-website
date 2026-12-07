// Shared page bootstrap: starfield, header, and footer
import { loadJson } from './data.js';
import { mountHeader } from './header.js';
import { mountFooter } from './footer.js';
import { initStarfield } from '../effects/starfield.js';

export async function initLayout(activePage) {
  document.body.dataset.page = activePage || '';
  initStarfield();

  const site = await loadJson('/data/site.json');
  mountHeader(site, activePage);
  mountFooter(site);
  return site;
}
