# KutiFlix Şablonu

KutiFlix'in bağlantısız temel sürümü. Arayüz, oynatıcı ve bölüm akışı hazırdır; içerik kaynağı bağlı değildir. Tüm veri, tek bir sağlayıcı arayüzünden (MediaProvider) gelir ve kutudan çıktığı hâliyle yalnızca yerel örnek veriyle (MockProvider) çalışır.

## Özellikler

- Profil seçimi ("Kim izliyor?"), profil ekleme
- Ana sayfa: öne çıkan alan, Filmler / Diziler / Animeler satırları, Filmler / Diziler / Animeler / Listem sekmeleri
- Arama
- Detay sayfası: sezon sekmeleri ve bölüm ızgarası, izlenen bölüm işareti, Listem
- Oynatıcı: oynat/duraklat, ±10 sn, ilerleme çubuğu, klavye/TV kumandası, tam ekran (F veya çift tık)
- Dizilerde oynatıcının yanında mevcut sezonun bölüm listesi (üstte sezon numarası); tam ekranda gizlenir
- Otomatik sonraki bölüm: bitişe 15 sn kala geri sayım kutusu ("Şimdi oynat" / "İptal"), bölüm bitince sıradaki bölüm
- Altyazı ilk açılışta varsayılan olarak kapalıdır; "Altyazı" düğmesiyle açılır
- Kaldığın yerden devam (tarayıcıda saklanır)
- PWA kabuğu (TV tarayıcısında uygulama gibi açılabilir)

## Çalıştırma

Node.js 18 veya üzeri gerekir. Bağımlılık kurulumu yoktur.

~~~bash
npm start
# tarayıcıda: http://localhost:3000
~~~

Testler:

~~~bash
npm test
~~~

Ayarlar için .env.example dosyasını .env olarak kopyalayın. .env kullanıyorsanız: node --env-file=.env server.js

## Proje yapısı

~~~
server.js                 Statik sunucu + /api uçları (sağlayıcıya yönlendirir)
src/providers/
  MediaProvider.js        Sağlayıcı sözleşmesi
  MockProvider.js         Yerel örnek sağlayıcı (dış bağlantı yok)
  index.js                Sağlayıcı kayıt noktası (MEDIA_PROVIDER)
public/
  index.html, style.css   Arayüz
  app.js                  İstemci mantığı (yalnızca /api/* çağırır)
  sw.js, manifest.json    PWA
  media/demo.mp4          Yerel örnek video
  media/demo-tr.vtt       Yerel örnek altyazı
android/                  Android iskeleti (sağlayıcı arayüzü + örnek sağlayıcı)
kodi/plugin.video.kutiflix/  Kodi eklenti iskeleti
test/provider.test.js     Sağlayıcı ve API testleri
AGENT_GUIDE.md            Yapay zekâ ajanı için bağlantı rehberi
~~~

## Yeni kaynak bağlama

Kısaca: src/providers/ altına MediaProvider metotlarını uygulayan yeni bir dosya ekleyin, src/providers/index.js içine kaydedin ve MEDIA_PROVIDER değerini değiştirin. Ayrıntılı adımlar için [AGENT_GUIDE.md](AGENT_GUIDE.md) dosyasına bakın.

Bu şablon hiçbir dış içerik kaynağı, yayın adresi veya anahtar içermez. Bağlanacak kaynağın kullanım koşullarına ve telif kurallarına uymak, kaynağı bağlayan kişiye aittir.
