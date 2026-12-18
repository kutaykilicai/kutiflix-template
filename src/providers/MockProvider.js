'use strict';
const { MediaProvider } = require('./MediaProvider');

/* Yerel örnek sağlayıcı: dış bağlantı yok. Katalog sabit örnek veridir,
   görseller sunucuda üretilen SVG, video public/media/demo.mp4 dosyasıdır. */

const COLORS = ['#e50914', '#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#64d2ff', '#ff375f', '#5e5ce6'];

function svg(id, title, w, h) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const c = COLORS[hash % COLORS.length];
  const safe = String(title).replace(/[<>&]/g, '');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">'
    + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".85"/>'
    + '<stop offset="1" stop-color="#101013"/></linearGradient></defs>'
    + '<rect width="' + w + '" height="' + h + '" fill="url(#g)"/>'
    + '<text x="50%" y="52%" font-family="Arial,Helvetica,sans-serif" font-size="' + Math.round(w / 12) + '" font-weight="700" fill="#fff" text-anchor="middle">' + safe + '</text>'
    + '</svg>';
}

const poster = (id) => '/media/poster/' + encodeURIComponent(id) + '.svg';
const backdrop = (id) => '/media/backdrop/' + encodeURIComponent(id) + '.svg';

function item(id, title, type, year, note) {
  return { id, title, type, year, note, poster: poster(id), backdrop: backdrop(id) };
}

const CATALOG = [
  item('film-1', 'Örnek Film 1', 'film', 2024, 'Dram'),
  item('film-2', 'Örnek Film 2', 'film', 2023, 'Komedi'),
  item('film-3', 'Örnek Film 3', 'film', 2022, 'Aksiyon'),
  item('film-4', 'Örnek Film 4', 'film', 2021, 'Bilimkurgu'),
  item('film-5', 'Örnek Film 5', 'film', 2020, 'Gerilim'),
  item('dizi-1', 'Örnek Dizi 1', 'dizi', 2024, 'Dram'),
  item('dizi-2', 'Örnek Dizi 2', 'dizi', 2023, 'Komedi'),
  item('dizi-3', 'Örnek Dizi 3', 'dizi', 2022, 'Polisiye'),
  item('anime-1', 'Örnek Anime 1', 'anime', 2024, 'Macera'),
  item('anime-2', 'Örnek Anime 2', 'anime', 2021, 'Fantastik'),
];

function seasonsFor(show, seasonCount, perSeason) {
  const seasons = [];
  for (let s = 1; s <= seasonCount; s++) {
    const episodes = [];
    for (let e = 1; e <= perSeason; e++) {
      const id = show.id + '-s' + s + 'e' + e;
      episodes.push({ id, season: s, episode: e, title: 'Bölüm ' + e, duration: 40, thumb: poster(id) });
    }
    seasons.push({ season: s, episodes });
  }
  return seasons;
}

function detailOf(it) {
  const base = { ...it, desc: it.title + ' için örnek açıklama. Gerçek kaynak bağlandığında bu alan sağlayıcıdan gelir.' };
  if (it.type === 'film') {
    return { ...base, seasons: [{ season: 1, episodes: [{ id: it.id, season: 1, episode: null, title: it.title, duration: 40 }] }] };
  }
  return { ...base, seasons: seasonsFor(it, 2, 4) };
}

const DETAILS = new Map(CATALOG.map(it => [it.id, detailOf(it)]));
const EPISODES = new Map();
for (const d of DETAILS.values()) for (const s of d.seasons) for (const e of s.episodes) EPISODES.set(e.id, { detail: d, ep: e });

const DEMO_SUBS = [{ label: 'Türkçe', lang: 'tr', src: '/media/demo-tr.vtt' }];

class MockProvider extends MediaProvider {
  constructor() { super(); this.name = 'mock'; }

  async getHome() {
    const byType = (t) => CATALOG.filter(i => i.type === t);
    return {
      hero: [CATALOG[5], CATALOG[0], CATALOG[8]],
      rows: [
        { id: 'film', title: 'Filmler', type: 'film', items: byType('film') },
        { id: 'dizi', title: 'Diziler', type: 'dizi', items: byType('dizi') },
        { id: 'anime', title: 'Animeler', type: 'anime', items: byType('anime') },
      ],
    };
  }

  async search(query) {
    const q = String(query || '').toLocaleLowerCase('tr').trim();
    if (!q) return { items: [] };
    return { items: CATALOG.filter(i => i.title.toLocaleLowerCase('tr').includes(q) || (i.note || '').toLocaleLowerCase('tr').includes(q)) };
  }

  async getDetail(id) {
    if (DETAILS.has(id)) return DETAILS.get(id);
    const hit = EPISODES.get(id);
    return hit ? hit.detail : null;
  }

  async resolveStream(id) {
    if (!EPISODES.has(id)) return null;
    return { src: '/media/demo.mp4', type: 'mp4', subtitles: DEMO_SUBS };
  }

  /** Yerel örnek görsel üretir. Diğer sağlayıcılar bu metodu uygulamak zorunda değildir. */
  async getImage(kind, id) {
    const key = decodeURIComponent(id);
    const title = (DETAILS.get(key) || EPISODES.get(key)?.ep || {}).title || key;
    return kind === 'backdrop' ? svg(key, title, 1280, 720) : svg(key, title, 400, 600);
  }
}

module.exports = { MockProvider };
