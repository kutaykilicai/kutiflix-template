'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../server');
const { createProvider } = require('../src/providers');
const { MockProvider } = require('../src/providers/MockProvider');
const { assertProvider } = require('../src/providers/MediaProvider');

let server, base;
test.before(async () => {
  server = createServer(new MockProvider());
  await new Promise(r => server.listen(0, r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());

const get = async (p) => { const r = await fetch(base + p); return { status: r.status, body: await r.json() }; };

test('mock sağlayıcı sözleşmeyi uygular', () => {
  assert.doesNotThrow(() => assertProvider(createProvider('mock')));
  assert.throws(() => createProvider('yok'));
});

test('ana sayfa satırları döner', async () => {
  const { status, body } = await get('/api/home');
  assert.equal(status, 200);
  assert.ok(body.hero.length > 0);
  assert.ok(body.rows.length >= 3);
});

test('arama başlığa göre filtreler', async () => {
  const { body } = await get('/api/search?q=dizi');
  assert.ok(body.items.length >= 3);
  assert.ok(body.items.every(i => i.type === 'dizi'));
});

test('dizi detayı sezon ve bölüm içerir', async () => {
  const { body } = await get('/api/detail?id=dizi-1');
  assert.equal(body.seasons.length, 2);
  assert.equal(body.seasons[0].episodes.length, 4);
});

test('bölüm yayını çözülür, bilinmeyen 404', async () => {
  const ok = await get('/api/stream?id=dizi-1-s1e2');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.type, 'mp4');
  assert.ok(ok.body.src.startsWith('/'));
  assert.equal((await get('/api/stream?id=yok')).status, 404);
  assert.equal((await get('/api/detail')).status, 400);
});

test('yanıtlar dış adres içermez', async () => {
  for (const p of ['/api/home', '/api/search?q=örnek', '/api/detail?id=film-1', '/api/stream?id=film-1']) {
    const { body } = await get(p);
    assert.ok(!/https?:\/\//i.test(JSON.stringify(body)), p);
  }
});
