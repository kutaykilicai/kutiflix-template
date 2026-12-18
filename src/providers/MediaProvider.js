'use strict';
/**
 * MediaProvider sözleşmesi.
 *
 * Uygulamadaki tüm katalog, arama, detay ve yayın verisi bu arayüzden gelir.
 * Yeni bir kaynak bağlamak için bu metotları uygulayan bir sınıf yazıp
 * src/providers/index.js içine kaydetmek yeterlidir. Arayüz (public/) değişmez.
 *
 * Veri tipleri:
 *   Item    = { id, title, type: 'film'|'dizi'|'anime', poster, backdrop?, year?, note? }
 *   Episode = { id, season, episode, title, duration?, thumb? }
 *   Season  = { season: number, episodes: Episode[] }
 *   Detail  = Item & { desc, seasons: Season[] }   // film için tek sezon, tek "bölüm" (id = film id)
 *   Stream  = { src, type: 'mp4'|'webm'|'hls', subtitles: [{ label, lang, src }] }
 *
 * Görsel ve altyazı adresleri aynı origin'de göreli yol olmalı (örn. /media/...) ya da
 * sağlayıcının kendi proxy ucundan servis edilmelidir.
 */
class MediaProvider {
  /** @returns {Promise<{hero: Item[], rows: {id: string, title: string, type?: string, items: Item[]}[]}>} */
  async getHome() { throw new Error('getHome() uygulanmadı'); }

  /** @param {string} query @returns {Promise<{items: Item[]}>} */
  async search(query) { throw new Error('search() uygulanmadı'); }

  /** @param {string} id başlık kimliği @returns {Promise<Detail>} bulunamazsa null */
  async getDetail(id) { throw new Error('getDetail() uygulanmadı'); }

  /** @param {string} id film kimliği veya bölüm kimliği @returns {Promise<Stream>} bulunamazsa null */
  async resolveStream(id) { throw new Error('resolveStream() uygulanmadı'); }
}

const REQUIRED = ['getHome', 'search', 'getDetail', 'resolveStream'];

function assertProvider(p, name = 'provider') {
  for (const m of REQUIRED) {
    if (!p || typeof p[m] !== 'function') throw new Error(name + ': ' + m + '() eksik');
  }
  return p;
}

module.exports = { MediaProvider, assertProvider, REQUIRED };
