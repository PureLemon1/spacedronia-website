// Zero-dependency local dev server for frontend/
// Clean URLs: /, /updates, /blog, /log, /wiki, /gallery

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, 'frontend');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function resolveRequestFile(rawUrl) {
  const rawPath = decodeURIComponent((rawUrl || '/').split('?')[0]);
  const cleanPath = rawPath.replace(/\/+$/, '') || '/';
  const relativePath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');

  let filePath = path.resolve(FRONTEND_DIR, relativePath);
  if (!filePath.startsWith(FRONTEND_DIR)) {
    return { status: 403, rawPath };
  }

  if (cleanPath === '/favicon.ico' && !fs.existsSync(filePath)) {
    filePath = path.join(FRONTEND_DIR, 'assets', 'images', 'favicon_io', 'favicon.ico');
  } else if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  } else if (!fs.existsSync(filePath) && fs.existsSync(filePath + '.html')) {
    filePath += '.html';
  }

  return { status: 200, filePath, rawPath };
}

const server = http.createServer((req, res) => {
  const resolved = resolveRequestFile(req.url);
  if (resolved.status === 403) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved.filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found: ' + resolved.rawPath);
      return;
    }

    const ext = path.extname(resolved.filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log('');
  console.log('  Spacedronia Website');
  console.log('  Local:   http://localhost:' + PORT);
  console.log('  Routes:  /  /updates  /blog  /log  /wiki  /gallery');
  console.log('  Press Ctrl+C to stop.');
  console.log('');
});
