// Wiki page router (delegates to index or reader)
import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { renderWikiIndex } from './wiki/index-view.js';
import { renderWikiReader } from './wiki/reader.js';

async function initWiki() {
  await initLayout('wiki');
  const data = await loadJson('/data/wiki.json');
  const articles = [...(data.articles || [])].sort((a, b) => (a.order || 99) - (b.order || 99));

  const root = document.getElementById('wiki-root');
  if (!root) return;

  const slug = new URLSearchParams(window.location.search).get('article');
  if (slug && articles.length > 0) {
    renderWikiReader(root, articles, slug);
  } else {
    renderWikiIndex(root, articles);
  }
}

initWiki().catch((err) => console.error(err));
