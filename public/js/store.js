// Yerel veri katmanı. Veriler yalnızca bu cihazda (localStorage) tutulur.
// Bulut eşitleme eklendiğinde yalnızca bu dosya değişecek; arayüz aynı kalacak.
const Store = (() => {
  const KEY = 'bep-asistani';
  const SURUM = 2;

  const bos = () => ({
    surum: SURUM,
    ogrenciler: [],
    bepler: [],
    talepler: [],
    yillikPlanlar: [],
    dersPlanlari: [],
    evraklar: [],   // Evrak Merkezi: { id, sablon, baslik, veri, olusturma, guncelleme }
    siniflar: [],   // sınıf listeleri: { id, ad, liste } (liste: her satırda "No Ad Soyad")
    ayarlar: { adSoyad: '', gorev: 'Sınıf öğretmeni', okul: '', eposta: '', idareEposta: '', rehberEposta: '',
      imkanlar: [], yakinCevre: '', okulNotu: '' } // son üçü: okul profili (okul temelli planlama)
  });

  let db = bos();

  // Şema değiştiğinde eski kayıtlar burada yeni biçime dönüştürülür.
  function goc(veri) {
    const b = bos();
    // v1 -> v2: örnek "Sosyal ve Öz Bakım Becerileri" SOS -> SOB (SOS artık Sosyal Bilgiler)
    if ((veri.surum || 1) < 2) {
      const yeni = k => String(k || '').replace(/^SOS\./, 'SOB.');
      (veri.bepler || []).forEach(bp => (bp.alanlar || []).forEach(a => {
        if (a.ders !== 'SOS') return;
        a.ders = 'SOB';
        a.kaba = Object.fromEntries(Object.entries(a.kaba || {}).map(([k, v]) => [yeni(k), v]));
        (a.amaclar || []).forEach(m => { m.kazanimKod = yeni(m.kazanimKod); });
      }));
    }
    return { ...b, ...veri, ayarlar: { ...b.ayarlar, ...(veri.ayarlar || {}) }, surum: SURUM };
  }

  function yukle() {
    try {
      const ham = localStorage.getItem(KEY);
      db = ham ? goc(JSON.parse(ham)) : bos();
    } catch (e) {
      db = bos();
    }
    return db;
  }

  function kaydet() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; }
  }

  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const disaAktar = () => JSON.stringify(db, null, 2);

  function iceAktar(metin) {
    const v = JSON.parse(metin);
    if (!v || !Array.isArray(v.ogrenciler) || !Array.isArray(v.bepler)) throw new Error('Geçersiz yedek dosyası');
    db = goc(v);
    kaydet();
  }

  function sifirla() { db = bos(); kaydet(); }

  return { yukle, kaydet, id, disaAktar, iceAktar, sifirla, get db() { return db; } };
})();
