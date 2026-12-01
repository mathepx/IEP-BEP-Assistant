// Hazırla: tüm evrak türleri tek katalogda (BEP, planlar ve Evrak motoru şablonları). Oluşturma pencereleri,
// ikon seti (App.ikon) ve yıllık plandan "bu hafta" hesabı (App.buHafta) burada; ana sayfa da bunları kullanır.
(() => {
'use strict';
const { h, D, render, toast, egitimYili } = App;

// Çerçeve plandaki TAMAMI BÜYÜK temaları okunur yazar: "SAYILAR VE NİCELİKLER (1)" -> "Sayılar ve Nicelikler (1)"
const BAGLAC = ['ve', 'ile', 'ya', 'da', 'de', 'ki', 'veya'];
App.baslikYaz = s => !s || s !== s.toLocaleUpperCase('tr') ? (s || '') : s.toLocaleLowerCase('tr').split(' ')
  .map((k, i) => i && BAGLAC.includes(k) ? k : k.charAt(0).toLocaleUpperCase('tr') + k.slice(1)).join(' ');
// Evrak listelerinde alt satır: başlık zaten türü içeriyorsa yalnızca ek bilgi ve tarih
App.belgeAlt = b => [b.baslik.startsWith(b.tur) ? '' : b.tur, b.alt, App.gun(b.tarih)].filter(Boolean).join(', ');

// ---------- İkonlar (24×24, çizgi) ----------
const IKONLAR = {
  bep: '<circle cx="10" cy="8" r="3.2"/><path d="M4 19c0-3.3 2.7-5.5 6-5.5 1.5 0 2.8.4 3.8 1.2"/><path d="M15 18l2 2 4-4"/>',
  yillik: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  ders: '<path d="M12 6c-2-1.5-5-2-8-1.5V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6z"/><path d="M12 6v13.5"/>',
  otp: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  tutanak: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  rubrik: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9 4.5v15"/>',
  kontrol: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9"/>',
  oturma: '<rect x="3.5" y="5" width="7" height="5" rx="1"/><rect x="13.5" y="5" width="7" height="5" rx="1"/><rect x="3.5" y="14" width="7" height="5" rx="1"/><rect x="13.5" y="14" width="7" height="5" rx="1"/>',
  nobet: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  belge: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'
};
App.ikon = ad => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKONLAR[ad] || IKONLAR.belge}</svg>`;

// ---------- "Bu hafta": yıllık plan haftasının tarih aralığı ("28 Eylül-2 Ekim", "5- 9 Ekim") ----------
const AYLAR = ['oca', 'şub', 'mar', 'nis', 'may', 'haz', 'tem', 'ağu', 'eyl', 'eki', 'kas', 'ara'];
const ayNo = s => s ? AYLAR.indexOf(s.toLocaleLowerCase('tr').slice(0, 3)) : -1;
function haftaAraligi(y, w) {
  const m = /(\d{1,2})\s*([^\d\s–-]+)?\s*[–-]\s*(\d{1,2})\s*([^\d\s–-]+)/u.exec(w.tarih || '');
  if (!m) return null;
  const m2 = ayNo(m[4]), m1 = m[2] ? ayNo(m[2]) : m2;
  if (m1 < 0 || m2 < 0) return null;
  const [y1, y2] = (y.yil || egitimYili()).split('-').map(Number);
  const yil = ay => ay >= 7 ? y1 : y2; // Ağustos-Aralık ilk yıl, Ocak-Temmuz ikinci yıl
  return { bas: new Date(yil(m1), m1, +m[1]), bit: new Date(yil(m2), m2, +m[3], 23, 59) };
}
// İçinde bulunulan ya da (hafta sonu/tatilde) sıradaki eğitim haftası; yoksa null
App.buHafta = y => {
  const simdi = new Date();
  for (let i = 0; i < y.haftalar.length; i++) {
    const w = y.haftalar[i];
    if (!w.no) continue;
    const r = haftaAraligi(y, w);
    if (r && simdi <= r.bit) return { i, w, aralik: r, simdi: simdi >= r.bas };
  }
  return null;
};

// ---------- Katalog ----------
const KATEGORILER = ['Özel eğitim', 'Planlar', 'Kurullar ve toplantılar', 'Ölçme ve değerlendirme', 'Sınıf yönetimi'];
const SABLON_IKON = { zumre: 'tutanak', sok: 'tutanak', rubrik: 'rubrik', kontrol: 'kontrol', oturma: 'oturma', nobet: 'nobet' };
const SABIT = [
  { id: 'bep', ad: 'BEP', aciklama: 'Kaba değerlendirme, uzun ve kısa dönemli amaçlar, BEP geliştirme birimi; TYMM öğrenme çıktılarıyla.', kategori: 'Özel eğitim', ikon: 'bep', ac: () => bepPenceresi() },
  { id: 'yillik', ad: 'Yıllık plan', aciklama: 'TYMM çerçeve planından okulunuza ve şubenize özel yıllık plan.', kategori: 'Planlar', ikon: 'yillik', ac: () => yillikPenceresi() },
  { id: 'ders', ad: 'Ders planı', aciklama: 'Haftanın öğrenme çıktılarından taslak; kaynaştırma uyarlamalarıyla.', kategori: 'Planlar', ikon: 'ders', ac: () => dersPenceresi() },
  { id: 'otp', ad: 'Okul temelli planlama', aciklama: 'İsteğe bağlı etkinlik planı; okulunuzun imkânları ve o ayın belirli gün ve haftalarıyla.', kategori: 'Planlar', ikon: 'otp', ac: () => otpPenceresi() }
];
const ogeler = () => [...SABIT, ...App.sablonlariListele().map(s => ({ id: s.id, ad: s.ad, aciklama: s.aciklama, kategori: s.kategori,
  ikon: SABLON_IKON[s.id], ac: () => App.eylem.evYeni({ s: s.id }) }))];
App.hazirlaAc = id => ogeler().find(o => o.id === id)?.ac();
App.hazirlaOge = id => ogeler().find(o => o.id === id);

App.sayfalar.hazirla = () => {
  const L = ogeler();
  return `
  <section class="hero"><div><h1>Hazırla</h1><p class="muted">Ne hazırlamak istediğinizi seçin. Hazırladıklarınız Evraklarım'da toplanır.</p></div>
    <input id="hzAra" type="search" placeholder="Evrak türü ara" aria-label="Evrak türü ara" style="max-width:280px"></section>
  ${KATEGORILER.map(k => {
    const ss = L.filter(o => o.kategori === k);
    return ss.length ? `<section class="katalog-grup"><h2>${h(k)}</h2><div class="katalog">${ss.map(o =>
      `<button type="button" class="katalog-oge" data-a="hazirla" data-id="${o.id}" data-ara="${h((o.ad + ' ' + o.aciklama).toLocaleLowerCase('tr'))}">
        <span class="ikon">${App.ikon(o.ikon)}</span><span><b>${h(o.ad)}</b><span class="muted">${h(o.aciklama)}</span></span></button>`).join('')}</div></section>` : '';
  }).join('')}`;
};
App.sayfalar.evrak = App.sayfalar.planlar = App.sayfalar.hazirla;

document.addEventListener('input', e => {
  if (e.target.id !== 'hzAra') return;
  const q = e.target.value.trim().toLocaleLowerCase('tr');
  document.querySelectorAll('.katalog-oge').forEach(k => { k.hidden = q && !k.dataset.ara.includes(q); });
  document.querySelectorAll('.katalog-grup').forEach(g => { g.hidden = ![...g.querySelectorAll('.katalog-oge')].some(x => !x.hidden); });
});
window.addEventListener('hashchange', () => App.modalKapat());

// ---------- Oluşturma pencereleri ----------
const vazgec = '<button class="btn ghost" data-a="modalKapat">Vazgeç</button>';

function bepPenceresi() {
  const L = D().ogrenciler;
  App.modal(`<h2>BEP hazırla</h2>
    <p class="muted">${L.length ? 'BEP hazırlayacağınız öğrenciyi seçin.' : 'Önce BEP hazırlayacağınız öğrenciyi ekleyin.'}</p>
    ${L.length ? `<div class="dizin">${L.map(o => {
      const n = D().bepler.filter(b => b.ogrenciId === o.id).length;
      return `<button type="button" class="dizin-satir" data-a="bepIcinSec" data-id="${o.id}"><span class="avatar">${h(App.tamAd(o).split(/\s+/).map(p => p[0]).join('').slice(0, 2).toLocaleUpperCase('tr'))}</span>
        <span><b>${h(App.tamAd(o))}</b><span class="muted small">${o.sinif ? h(o.sinif) + '. sınıf ' + h(o.sube || '') : 'Sınıf girilmedi'}${n ? `, ${n} BEP kayıtlı` : ''}</span></span></button>`;
    }).join('')}</div>` : ''}
    <div class="row"><button class="btn${L.length ? '' : ' primary'}" data-a="bepYeniOgrenci">Yeni öğrenci ekle</button>${vazgec}</div>`);
}

function yillikPenceresi() {
  App.modal(`<h2>Yıllık plan</h2>
    <p class="muted">TYMM taslak çerçeve planından okulunuza ve şubenize özel yıllık plan oluşturulur; haftaları sonra düzenleyebilirsiniz.</p>
    <div class="form">
      <label class="f">Ders ve sınıf<select id="ypPlan">${App.planSecenekleri()}</select></label>
      <label class="f">Şube<input id="ypSube" placeholder="Örn. A"></label>
    </div>
    <div class="row"><button class="btn primary" data-a="yillikOlustur">Yıllık planı oluştur</button>${vazgec}</div>`);
}

function dersPenceresi() {
  const Y = D().yillikPlanlar.map(y => ({ y, b: App.buHafta(y) })).filter(x => x.b);
  App.modal(`<h2>Ders planı</h2>
    ${Y.length ? `<p class="muted">Yıllık planlarınızdaki bu haftanın ders planı:</p>
      <div class="dizin">${Y.map(({ y, b }) => `<button type="button" class="dizin-satir" data-a="dpHaftadan" data-id="${y.id}" data-i="${b.i}">
        <span class="ikon">${App.ikon('ders')}</span><span><b>${h(y.dersAd)} ${h(y.sinif)}${y.sube ? '/' + h(y.sube) : ''}, ${b.w.no}. hafta</b>
        <span class="muted small">${h(b.w.tarih)}: ${h(App.baslikYaz(b.w.tema))}</span></span></button>`).join('')}</div>
      <p class="muted">ya da çerçeve plandan başka bir hafta seçin:</p>`
    : '<p class="muted">Ders ve haftayı seçin; taslak, haftanın öğrenme çıktıları ve süreç bileşenlerinden hazırlanır.</p>'}
    <div class="form">
      <label class="f">Ders ve sınıf<select id="dpPlan"><option value="">Seçin</option>${App.planSecenekleri()}</select></label>
      <label class="f">Hafta<select id="dpHafta" disabled><option>Önce ders seçin</option></select></label>
    </div>
    <div class="row"><button class="btn primary" data-a="dersPlaniOlustur">Ders planını oluştur</button>${vazgec}</div>`);
}

function otpPenceresi() {
  App.modal(`<h2>Okul temelli planlama</h2>
    <p class="muted">Çerçeve plandaki okul temelli planlama saatleri için etkinlik planı. Okulunuzun imkânlarını Ayarlar'daki okul profilinden alır.</p>
    <div class="form">
      <label class="f">Ders ve sınıf<select id="otpPlan"><option value="">Seçin</option>${App.planSecenekleri()}</select></label>
      <label class="f">Hafta<select id="otpDonem" disabled><option>Önce ders seçin</option></select></label>
    </div>
    <div class="row"><button class="btn primary" data-a="otpOlustur">Etkinlik planını oluştur</button>${vazgec}</div>`);
}

Object.assign(App.eylem, {
  hazirla({ id }) { App.hazirlaAc(id); },
  bepIcinSec({ id }) { App.modalKapat(); App.eylem.yeniBep({ id }); },
  bepYeniOgrenci() { App.modalKapat(); App.eylem.yeniOgrenci(); toast('Öğrencinin bilgilerini girin, sonra "Yeni BEP"e basın.'); }
});
})();
