// Blog / Log router (delegates to list or reader)
import { initLayout } from '../core/layout.js';
import { loadJson } from '../core/data.js';
import { renderBlogList } from './blog/list.js';
import { renderBlogReader } from './blog/reader.js';

async function initBlog() {
  await initLayout('updates');
  const data = await loadJson('/data/blog.json');
  const posts = [...(data.posts || [])].sort((a, b) => b.number - a.number);

  const container = document.getElementById('blog-root');
  if (!container) return;

  const isLogUrl = window.location.pathname.replace(/\/+$/, '') === '/log';
  const basePath = isLogUrl ? '/log' : '/blog';
  const postId = new URLSearchParams(window.location.search).get('post');

  if (postId) {
    renderBlogReader(container, posts, postId, basePath);
  } else {
    renderBlogList(container, posts, basePath);
  }
}

initBlog().catch((err) => console.error(err));
