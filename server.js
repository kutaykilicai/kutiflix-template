'use strict';
/* KUTIFLIX şablonu — sıfır bağımlılıklı statik sunucu + /api köprüsü.
   /api uçları seçili MediaProvider'a yönlendirilir (src/providers). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createProvider } = require('./src/providers');

const PUBLIC = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.m3u8': 'application/vnd.apple.mpegurl',
  '.vtt': 'text/vtt; charset=utf-8', '.srt': 'application/x-subrip', '.ico': 'image/x-icon',
};

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function handleApi(req, res, url, provider) {
  const p = url.pathname;
  const q = url.searchParams;
  if (p === '/api/health') return json(res, 200, { ok: true, provider: provider.name });
  if (p === '/api/home') return json(res, 200, await provider.getHome());
  if (p === '/api/search') return json(res, 200, await provider.search(q.get('q') || ''));
  if (p === '/api/detail' || p === '/api/stream') {
    const id = q.get('id');
    if (!id) return json(res, 400, { error: 'id gerekli' });
    const out = p === '/api/detail' ? await provider.getDetail(id) : await provider.resolveStream(id);
    if (!out) return json(res, 404, { error: 'İçerik bulunamadı' });
    return json(res, 200, out);
  }
  return json(res, 404, { error: 'Bilinmeyen uç' });
}

async function handleImage(res, url, provider) {
  const m = url.pathname.match(/^\/media\/(poster|backdrop)\/([^/]+)\.svg$/);
  if (!m || typeof provider.getImage !== 'function') return false;
  const body = await provider.getImage(m[1], m[2]);
  res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' });
  res.end(body);
  return true;
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      if (!path.extname(rel)) return serveStatic(req, res, new URL('/index.html', 'http://x'));
      res.writeHead(404); return res.end('Bulunamadı');
    }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;
    if (range && /^bytes=\d*-\d*$/.test(range)) {
      const [a, b] = range.replace('bytes=', '').split('-');
      const start = a ? Number(a) : 0;
      const end = b ? Math.min(Number(b), st.size - 1) : st.size - 1;
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes ' + start + '-' + end + '/' + st.size, 'Content-Length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(file).pipe(res);
  });
}

function createServer(provider = createProvider()) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url, provider);
      if (url.pathname.startsWith('/media/poster/') || url.pathname.startsWith('/media/backdrop/')) {
        if (await handleImage(res, url, provider)) return;
      }
      serveStatic(req, res, url);
    } catch (e) {
      json(res, 500, { error: e.message || 'Sunucu hatası' });
    }
  });
}

if (require.main === module) {
  const provider = createProvider();
  createServer(provider).listen(PORT, () => console.log('KUTIFLIX şablonu: http://localhost:' + PORT + ' (sağlayıcı: ' + provider.name + ')'));
}

module.exports = { createServer };
