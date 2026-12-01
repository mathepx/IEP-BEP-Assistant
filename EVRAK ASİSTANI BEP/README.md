# BEP Asistanı

Kaynaştırma öğretmenleri ve rehberlik servisleri için BEP, kaba değerlendirme ve ilgili evrakları hazırlama aracı.
Yüklenebilir web uygulaması (PWA) olarak çalışır; ileride aynı koddan Android APK üretilecek.

## Çalıştırma

```bash
python3 tools/sunucu.py
```

Ardından tarayıcıda `http://localhost:8765` adresini açın. (Dosyayı çift tıklayarak açmak çalışmaz; kazanım bankası bir sunucu üzerinden yüklenir.)

## Mimari kararlar

| Karar | Neden |
|---|---|
| PWA, sonra APK (Capacitor) | Tek kod tüm cihazlarda çalışır; mağaza onayı beklenmez; evrak masaüstünde kolay düzenlenir |
| Veriler cihazda (localStorage) | BEP'teki tanı bilgisi KVKK'ya göre özel nitelikli kişisel veridir; varsayılan olarak sunucuya gitmez |
| Kazanımlar `data/kazanimlar.json` içinde | MEB programı değiştiğinde kod değişmeden yalnızca veri güncellenir |
| Şema sürümü (`Store.goc`) | Yeni alanlar eklendiğinde eski kayıtlar otomatik dönüştürülür |
| Bağımlılık ve derleme adımı yok | Bakımı kolay; ileride gerekirse Vite/React'e taşınabilir |

## Dosyalar

Yayınlanan uygulama `public/` klasöründedir (Cloudflare Pages yalnızca bu klasörü yayınlar); aşağıdaki yollar `public/` içindedir. `tools/` ve bu README yayınlanmaz.

- `js/store.js`: veri katmanı (yükleme, kaydetme, yedek, şema göçü)
- `js/app.js`: öğrenci, BEP sihirbazı, talepler, ayarlar; modüller için `window.App` arayüzü
- `js/planlar.js`: çerçeve plan verisini yükler (`Cerceve`), Planlar sayfası
- `js/yillik-plan.js`: yıllık plan düzenleme ve çıktı
- `js/ders-plani.js`: ders planı (taslak üretimi, kaynaştırma/BEP uyarlamaları) ve çıktı
- `js/okul-temelli.js`: okul temelli planlama etkinlik planı (isteğe bağlı) ve Ayarlar'daki okul profili
- `js/hazirla.js`: Hazırla kataloğu (tüm evrak türleri tek yerde), oluşturma pencereleri, ikonlar, yıllık plandan "bu hafta" hesabı
- `js/ana-sayfa.js`: ana sayfa (bu haftanın konusu ve ders planı kısayolu, hızlı başla, dikkat edilecekler, son evraklar)
- `js/evrak-merkezi.js`: evrak motoru (şablonlar), evrak düzenleyici, sınıf listesi, Evraklarım ve "E-postama gönder" (PDF + paylaş menüsü)
- `js/evrak/*.js`: evrak türleri — `tutanaklar.js` (zümre, ŞÖK), `olcme.js` (analitik/bütüncül rubrik, kontrol listesi), `oturma-plani.js`, `nobet.js` (sınıf nöbet listesi)
- `fonts/`: Atkinson Hyperlegible Next (OFL; okunabilirlik için tasarlanmış yazı tipi)

Menü: Ana sayfa · Hazırla · Evraklarım · Öğrenciler · Ayarlar (masaüstünde sol menü, telefonda alt sekme çubuğu).
Tasarım dili: okul defteri — kâğıt beyazı zemin, tükenmez kalem mavisi (`#2340a8`), içerik alanının solunda defterin kırmızı kenar çizgisi.

## Yeni evrak türü eklemek

`js/evrak/` altına bir dosya ekleyip `index.html` ve `sw.js` listesine yazın. Dosyada:

```js
App.sablonEkle({
  id: 'veli-toplantisi', ad: 'Veli toplantısı tutanağı', kategori: 'Kurullar ve toplantılar',
  aciklama: 'Kısa açıklama (kartta görünür)',
  yeni: () => ({ /* varsayılan veri */ }),
  duzenle: e => `<div class="card" data-ctx="ev:${e.id}">${App.fld('Alan', 'alan', e.veri.alan)}</div>`,
  belge: e => `<h2>BAŞLIK</h2>...`,   // Word, PDF, yazdırma ve önizleme bu HTML'den üretilir
  yatay: e => false                    // isteğe bağlı: yatay sayfa
});
```

Kurul tutanakları için `tutanaklar.js` içindeki `tutanakSablonu({...})` yalnızca gündem, karar ve öneri listesiyle yeni tutanak türü üretir.

## E-posta

"E-postama gönder" evrakları tarayıcıda PDF'e çevirir (pdfmake, html-to-pdfmake; ilk kullanımda CDN'den yüklenir) ve
paylaş menüsüyle (Web Share API) e-posta uygulamasına ekli verir. Paylaşımı desteklemeyen tarayıcılarda PDF'ler indirilir
ve Ayarlar'daki adrese e-posta taslağı açılır. Öğrenci verisi üçüncü taraf bir sunucudan geçmez.
Yayın aşamasında isteğe bağlı sunucudan otomatik e-posta (ör. Resend/Brevo + KVKK aydınlatma metni) eklenecek.
- `js/cikti.js`: yazdır/PDF, Word (.doc), e-posta (mailto)
- `data/kazanimlar.json`: BEP kazanım bankası (örnek), yöntem, materyal ve değerlendirme listeleri
- `data/cerceve/`: TYMM çerçeve planları (ders-sınıf başına bir JSON + `index.json`)
- `tools/cerceve_donustur.py`: TYMM xlsx dosyalarını `data/cerceve/` biçimine dönüştürür
- `sw.js` ve `manifest.webmanifest`: çevrimdışı çalışma ve ana ekrana ekleme (PNG ikonlar `icons/`)
- `js/surum.js`: sürüm numarasının tek kaynağı (uygulama alt bilgisi ve service worker önbellek adı)
- `lib/`: PDF kütüphaneleri (pdfmake 0.2.10, html-to-pdfmake 2.5.9; MIT). Uygulama dış sunucuya istek yapmaz.
- `gizlilik.html`, `kosullar.html`: gizlilik politikası ve kullanım koşulları (Play Store da bu adresi ister)
- `_headers`: Cloudflare Pages güvenlik ve önbellek başlıkları
- `tools/sunucu.py` (yayınlanmaz): önbelleksiz yerel geliştirme sunucusu

## Yayın (Cloudflare Pages)

1. Depoyu GitHub'a gönderin.
2. Cloudflare → Workers & Pages → Create → Pages → GitHub deposunu bağlayın.
3. Ayarlar: Framework preset **None**, Build command **boş**, Build output directory **`public`**.
4. Custom domains → alan adınızı ekleyin (HTTPS otomatik gelir).
5. Her `main` güncellemesi otomatik yayınlanır.

### Yeni sürüm yayınlama

1. `public/js/surum.js` içindeki sürümü artırın (ör. `1.0.1`).
2. Değişiklik yalnızca kazanım/çerçeve verisiyse de sürümü artırın (önbellek yenilensin).
3. Kaydedip gönderin; açık uygulamalarda "yeni sürüm yüklendi" bandı çıkar.

### Yayın öncesi kontrol listesi

- [x] Gizlilik ve koşullar sayfalarına iletişim adresi eklendi
- [ ] Gizlilik politikası ve kullanım koşullarını bir hukuk/KVKK uzmanına gözden geçirtin (özellikle Play Store öncesi)
- [ ] Alan adı belli olunca `index.html` içindeki `og:image` adresini tam adres yapın (paylaşım önizlemeleri için)

## Çerçeve planları güncelleme (her eğitim yılı)

1. https://tymm.meb.gov.tr/taslak-cerceve-planlari/temel-egitim adresinden ilgili ZIP'leri indirip bir klasöre açın.
2. Dönüştürün (`pip install openpyxl` gerekir):

```bash
python3 tools/cerceve_donustur.py ~/indirilenler/tymm public/data/cerceve
```

3. `sw.js` içindeki `CACHE` sürümünü bir artırın.

Dönüştürücü yalnızca tablo biçiminde (HAFTA + öğrenme çıktısı sütunları) hazırlanmış sayfaları alır; tanımadığı sayfaları adıyla listeler.
Şu an yüklü: Türkçe 1-8, Matematik 1-3 ve 5-7, Hayat Bilgisi 1-3, Fen Bilimleri 3 ve 5-7, Sosyal Bilgiler 5-7 (2026-2027).

## Yol haritası

1. ✅ **Prototip:** öğrenci profili, 4 adımlı BEP sihirbazı, kaba değerlendirme formu, Word/PDF, e-posta ile gönderim, evrak talep takibi, yedekleme
2. ✅ **Planlar:** TYMM çerçeve planlarından yıllık plan ve ders planı; ders planında kaynaştırma öğrencisinin BEP amaçları ve uyarlamaları
   ✅ **Okul temelli planlama:** çerçeve plandaki OTP saatlerinden (`3+(2)*` ya da tüm hafta) isteğe bağlı etkinlik planı; ihtiyaç → etkinlik türü (TYMM: araştırma-gözlem, sosyal etkinlik, proje, yerel çalışma, okuma, okul dışı öğrenme) → öğrenme ortamı (okul profili) → o ayın belirli gün ve haftaları → etkinin değerlendirilmesi
   ✅ **Evrak motoru:** zümre ve ŞÖK tutanakları, analitik/bütüncül rubrik, kontrol listesi, oturma planı, sınıf nöbet listesi
   ✅ **Evraklarım:** tüm evraklar tek listede; seçilenleri PDF olarak paylaş menüsüyle e-postaya gönderme
   ✅ **1.1.0 arayüz:** tek Hazırla kataloğu, ana sayfada "bu hafta", Öğrenciler (kaynaştırma + sınıf listeleri), idareci talep bölümü kaldırıldı
   ✅ **BEP ↔ resmî program:** çerçeve planı olan ders/sınıflarda kaba değerlendirme resmî öğrenme çıktılarıyla yapılır; uzun dönemli amaç = öğrenme çıktısı, kısa dönemli amaçlar = süreç bileşenleri (her harften bir madde). Çerçevesi olmayanlarda (sosyal ve öz bakım becerileri, 4. sınıf matematik vb.) `data/kazanimlar.json` örnek listesi kullanılır.
3. **Sunucu:** ekli e-posta gönderimi, BEP dönem sonu değerlendirme raporu, isteğe bağlı şifreli bulut yedeği, okul hesabı (rehberlik servisi talepleri doğrudan öğretmene düşer)
4. **Yayın:** alan adı ve HTTPS, PNG ikonlar, Capacitor ile Play Store APK

> Not: `data/kazanimlar.json` yalnızca çerçeve planı olmayan alanlar için **örnek veri** içerir.
> Kod çakışmasını önlemek için örnek "Sosyal ve Öz Bakım Becerileri" alanının kodu `SOB`'dur (`SOS` = Sosyal Bilgiler); eski kayıtlar `Store.goc` ile otomatik dönüştürülür (şema sürümü 2).
