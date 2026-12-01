// Planlar: TYMM çerçeve plan verisini (data/cerceve, tools/cerceve_donustur.py üretir) yükler
// ve ortak yardımcıları sağlar (plan seçenekleri, öğrenme çıktısı listesi, hafta seçimi).
// Ortak yardımcılar: Cerceve.hafta (haftayı düz biçime çevirir), App.ciktiHtml (öğrenme çıktısı listesi).
const Cerceve = (() => {
  let dizin = null, yuklendi = false;
  const onbellek = {}, durumlar = {}; // durum: 'yukleniyor' | 'hazir' | 'hata'

  async function liste() {
    if (!dizin) {
      try { dizin = (await (await fetch('data/cerceve/index.json', { cache: 'no-cache' })).json()).planlar; } catch (e) { dizin = []; }
      yuklendi = true;
    }
    return dizin;
  }

  async function plan(dosya) {
    if (!onbellek[dosya]) {
      durumlar[dosya] = 'yukleniyor';
      try {
        onbellek[dosya] = await (await fetch('data/cerceve/' + dosya, { cache: 'no-cache' })).json();
        durumlar[dosya] = 'hazir';
      } catch (e) { durumlar[dosya] = 'hata'; throw e; }
    }
    return onbellek[dosya];
  }

  // Senkron erişim (render içinde): yüklenmişse plan, değilse null
  const hazir = dosya => onbellek[dosya] || null;
  const yukle = dosyalar => Promise.allSettled(dosyalar.map(plan));

  // Sıkıştırılmış haftayı (süreç numaraları, ortak metin numaraları) kullanılabilir biçime çevirir.
  function hafta(p, w) {
    return {
      no: w.no, ay: w.ay, tarih: w.tarih, saat: w.saat, tema: w.tema, konu: w.konu,
      ciktilar: w.oc.map(([kod, sira]) => ({ kod, metin: p.ciktilar[kod] || '', surec: sira.map(i => p.surec[kod][i]) })),
      olcme: w.olcme, sdb: w.sdb, deger: w.deger, okur: w.okur, gun: w.gun,
      fark: w.fark != null ? p.ortak[w.fark] : '', otp: w.otp != null ? p.ortak[w.otp] : ''
    };
  }

  return { liste, plan, hafta, hazir, yukle, durum: f => durumlar[f],
    get dizin() { return dizin || []; }, get yuklendi() { return yuklendi; } };
})();

(() => {
'use strict';
const { h, D, render, gun } = App;

App.ciktiHtml = ciktilar => ciktilar.length
  ? `<ul class="oc">${ciktilar.map(o => `<li><b>${h(o.kod)}</b> ${h(o.metin)}${o.surec.length
      ? `<ul>${o.surec.map(s => `<li>${h(s)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`
  : '<p class="muted">—</p>';

App.planSecenekleri = () => Cerceve.dizin.map(d => `<option value="${h(d.dosya)}">${h(d.dersAd)} – ${h(d.sinif)}. sınıf${d.program !== 'Maarif Modeli' ? ' (önceki program)' : ''}</option>`).join('');

// Ders listesi (BEP dahil) çerçeve dizinine bağlı: yüklenince ekranı yenile
Cerceve.liste().then(render);

// Oluşturma pencereleri js/hazirla.js'te; listeler Evraklarım'da.

// Ders seçilince o planın haftalarını listele
document.addEventListener('change', async e => {
  if (e.target.id !== 'dpPlan') return;
  const s = document.getElementById('dpHafta');
  if (!e.target.value) { s.disabled = true; s.innerHTML = '<option>Önce ders seçin</option>'; return; }
  const p = await Cerceve.plan(e.target.value);
  s.innerHTML = p.haftalar.filter(w => w.no).map(w => `<option value="${w.no}">${w.no}. hafta · ${h(w.tarih)} · ${h(w.tema.slice(0, 45))}</option>`).join('');
  s.disabled = false;
});

const anahtar = tur => tur === 'dp' ? 'dersPlanlari' : 'yillikPlanlar';
Object.assign(App.eylem, {
  planKopyala({ tur, id }) {
    const k = JSON.parse(JSON.stringify(D()[anahtar(tur)].find(p => p.id === id)));
    k.id = Store.id(); k.olusturma = k.guncelleme = Date.now();
    D()[anahtar(tur)].push(k); App.kaydet(); App.toast('Plan kopyalandı.'); render();
  },
  planSil({ tur, id }) {
    if (!confirm('Bu plan kalıcı olarak silinecek. Devam edilsin mi?')) return;
    D()[anahtar(tur)] = D()[anahtar(tur)].filter(p => p.id !== id); App.kaydet(); render();
  }
});
})();
