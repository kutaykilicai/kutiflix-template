# AGENT_GUIDE — KutiFlix şablonuna kaynak bağlama rehberi

Bu belge, projeyi devralan geliştirici veya yapay zekâ ajanı içindir. Amaç: arayüze dokunmadan yeni bir içerik kaynağını bağlamak.

## 1. Mimari

~~~
Tarayıcı (public/app.js)
   |  yalnızca aynı sunucudaki /api/* uçlarını çağırır
   v
server.js  -->  src/providers/index.js  -->  seçili sağlayıcı (MEDIA_PROVIDER)
                                              |- MockProvider (yerel örnek veri)
                                              '- SeninProvider (eklenecek)
~~~

- İstemci hiçbir dış adrese gitmez. Kaynağa yapılan tüm istekler sunucu tarafında, sağlayıcı içinde yapılır.
- Profil, Listem ve izleme ilerlemesi tarayıcıda localStorage içinde tutulur; sağlayıcının bunlarla işi yoktur.

## 2. Dosya haritası

| Dosya | Görev | Kaynak bağlarken değişir mi? |
|---|---|---|
| server.js | Statik dosyalar, /api/health, /api/home, /api/search, /api/detail, /api/stream, örnek görseller | Hayır (proxy gerekirse uç eklenebilir) |
| src/providers/MediaProvider.js | Sözleşme ve assertProvider | Hayır |
| src/providers/MockProvider.js | Yerel örnek sağlayıcı, referans uygulama | Hayır (örnek olarak kalsın) |
| src/providers/index.js | Sağlayıcı kaydı | Evet: yeni sağlayıcı buraya eklenir |
| public/app.js | Arayüz, oynatıcı, yan panel, otomatik sonraki bölüm, altyazı | Genelde hayır |
| .env.example | Ayar şablonu | Evet: yeni değişkenler |
| android/, kodi/ | Diğer platformlar için iskelet | İsteğe bağlı |

## 3. MediaProvider arayüzü

src/providers/MediaProvider.js içindeki dört metot uygulanmalıdır. Hepsi Promise döndürmelidir.

| Metot | Girdi | Çıktı |
|---|---|---|
| getHome() | – | { hero: Item[], rows: [{ id, title, type?, items: Item[] }] } |
| search(query) | arama metni | { items: Item[] } |
| getDetail(id) | başlık kimliği | Detail veya bulunamazsa null |
| resolveStream(id) | film kimliği veya bölüm kimliği | Stream veya bulunamazsa null |
| getImage(kind, id) | isteğe bağlı | /media/poster/<id>.svg ve /media/backdrop/<id>.svg için görsel içeriği |

Veri tipleri:

~~~js
Item    = { id, title, type: 'film' | 'dizi' | 'anime', poster, backdrop?, year?, note? }
Episode = { id, season, episode, title, duration?, thumb? }
Season  = { season: 1, episodes: Episode[] }
Detail  = Item & { desc, seasons: Season[] }
Stream  = { src, type: 'mp4' | 'webm' | 'hls', subtitles: [{ label, lang, src }] }
~~~

Kurallar:

- id değerleri sağlayıcının kendi kimlikleridir; istemci bunları olduğu gibi geri gönderir. Bölüm kimliği resolveStream'e verilir, bu yüzden bölümü tek başına tanımlamalıdır.
- Film için seasons tek sezon ve tek öğe içerir; o öğenin id'si filmin kimliğidir.
- poster, backdrop, thumb, src ve altyazı src alanları göreli yol (/media/...) olmalıdır. Dış adres gerekiyorsa sağlayıcı içinde bir proxy ucu kullan; tarayıcı doğrudan dış kaynağa gitmesin.
- resolveStream altyazı döndürse bile oynatıcı altyazıyı varsayılan olarak kapalı başlatır. Bu davranışı değiştirme.

## 4. API uçları

| Uç | Sağlayıcı metodu |
|---|---|
| GET /api/health | – ({ ok, provider }) |
| GET /api/home | getHome() |
| GET /api/search?q=... | search(q) |
| GET /api/detail?id=... | getDetail(id) |
| GET /api/stream?id=... | resolveStream(id) |

Hata durumunda sunucu { "error": "..." } ve uygun HTTP kodu döner (eksik id → 400, bulunamadı → 404).

## 5. Yeni kaynak bağlama adımları

1. src/providers/BenimProvider.js oluştur:

   ~~~js
   const { MediaProvider } = require('./MediaProvider');
   class BenimProvider extends MediaProvider {
     constructor(env = process.env) {
       super();
       this.name = 'benim';
       this.baseUrl = env.PROVIDER_BASE_URL;
       this.apiKey = env.PROVIDER_API_KEY;
     }
     async getHome() { /* kaynağı çağır, Item/rows biçimine çevir */ }
     async search(query) { /* ... */ }
     async getDetail(id) { /* ... */ }
     async resolveStream(id) { /* ... */ }
   }
   module.exports = { BenimProvider };
   ~~~

2. src/providers/index.js içinde kaydet:

   ~~~js
   const { BenimProvider } = require('./BenimProvider');
   const registry = {
     mock: () => new MockProvider(),
     benim: () => new BenimProvider(process.env),
   };
   ~~~

3. .env.example dosyasını .env olarak kopyala, MEDIA_PROVIDER=benim yap ve gerekli değişkenleri doldur. Anahtarları koda yazma, .env dosyasını commit etme.
4. Çalıştır ve kontrol et:

   ~~~bash
   node --env-file=.env server.js
   curl "http://localhost:3000/api/health"
   curl "http://localhost:3000/api/home"
   npm test
   ~~~

5. Tarayıcıda ana sayfa, arama, dizi detayı, bölüm oynatma, yan panel, otomatik sonraki bölüm ve altyazının kapalı başladığını kontrol et.

## 6. Sık gereken ek işler

- HLS akışı: Safari ve bazı TV tarayıcıları HLS'i doğrudan oynatır. Diğer tarayıcılar için public/index.html'e bir HLS kütüphanesi ekleyip public/app.js içindeki attach() fonksiyonunda "HLS için" yorumunun olduğu yere bağlaman gerekir.
- Dış görseller: sağlayıcıda getImage uygula veya server.js'e bir görsel proxy ucu ekle.
- Birden çok kaynak: sağlayıcı içinde kaynakları sırayla deneyen bir birleştirici yaz; dışarıya yine tek MediaProvider gibi görünür.

## 7. Diğer platformlar

- android/: MediaProvider arayüzünün Java karşılığı ve MockProvider. Aynı sözleşme izlenir.
- kodi/plugin.video.kutiflix/: Kodi eklenti iskeleti; resources/lib/provider.py içinde Python Provider + MockProvider.

## 8. Yapılmaması gerekenler

- İstemciye (public/) dış adres veya anahtar ekleme.
- Altyazıyı varsayılan olarak açma.
- Yan paneli veya otomatik sonraki bölümü bozacak oynatıcı değişiklikleri.
