(() => {
'use strict';

const $app = document.getElementById('app');
let K = { dersler: [], yontemler: [], degerlendirme: [], materyaller: [], surum: '-', kaynak: '' };
const D = () => Store.db;

// ---------- Yardımcılar ----------
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bugun = () => new Date().toISOString().slice(0, 10);
const tarih = s => s ? s.split('-').reverse().join('.') : '……';
const gun = ts => ts ? new Date(ts).toLocaleDateString('tr-TR') : '';

function toast(m) {
  const t = document.getElementById('toast');
  t.textContent = m; t.classList.add('on');
  clearTimeout(t._z); t._z = setTimeout(() => t.classList.remove('on'), 3200);
}
function kaydet() { if (!Store.kaydet()) toast('Kaydedilemedi: tarayıcı depolaması kapalı veya dolu olabilir.'); }

const TANILAR = ['Hafif düzeyde zihinsel yetersizlik', 'Özel öğrenme güçlüğü', 'Otizm spektrum bozukluğu',
  'Dikkat eksikliği ve hiperaktivite bozukluğu', 'Dil ve konuşma güçlüğü', 'İşitme yetersizliği',
  'Görme yetersizliği', 'Bedensel yetersizlik', 'Süreğen hastalık'];
const BIRIM = ['Okul müdürü / müdür yardımcısı (Başkan)', 'Rehber öğretmen', 'Sınıf öğretmeni',
  'Dersi okutan öğretmen', 'Veli', 'Öğrenci (uygun durumda)'];
const GOREV = ['Sınıf öğretmeni', 'Branş öğretmeni', 'Rehber öğretmen', 'Özel eğitim öğretmeni', 'Müdür yardımcısı', 'Okul müdürü'];
const SINIFLAR = Array.from({ length: 12 }, (_, i) => [String(i + 1), `${i + 1}. sınıf`]);

const ogr = id => D().ogrenciler.find(o => o.id === id);
const bep = id => D().bepler.find(b => b.id === id);
const tamAd = o => (o && `${o.ad || ''} ${o.soyad || ''}`.trim()) || 'Adsız öğrenci';
const ciktiAd = o => o?.basHarf ? tamAd(o).split(/\s+/).map(p => p[0].toLocaleUpperCase('tr') + '.').join(' ') : tamAd(o);
const basHarf = o => tamAd(o).split(/\s+/).map(p => p[0]).join('').slice(0, 2).toLocaleUpperCase('tr');
// Kazanım kaynağı: ders-sınıf için TYMM çerçeve planı varsa resmî öğrenme çıktıları (süreç bileşenleri =
// kısa dönemli amaç adımları), yoksa data/kazanimlar.json'daki örnek liste.
// Cerceve js/planlar.js'te tanımlı (global const, window özelliği değil); render'dan önce yüklenir.
const DERS_SIRA = ['TUR', 'MAT', 'HAY', 'FEN', 'SOS', 'SOB', 'DIGER'];
const cerceveDosya = a => `${a.ders}-${a.duzey}.json`;
const resmiMi = a => !!Cerceve.dizin.some(p => p.dosya === cerceveDosya(a));
function dersler() {
  const m = new Map();
  const ekle = (kod, ad, duzey) => {
    if (!m.has(kod)) m.set(kod, { kod, ad, duzeyler: [] });
    if (!m.get(kod).duzeyler.includes(duzey)) m.get(kod).duzeyler.push(duzey);
  };
  Cerceve.dizin.forEach(p => ekle(p.ders, p.dersAd, p.sinif));
  K.dersler.forEach(d => Object.keys(d.siniflar).forEach(s => ekle(d.kod, d.ad, s)));
  const sira = k => (DERS_SIRA.indexOf(k) + 1) || DERS_SIRA.length - 1;
  return [...m.values()].sort((x, y) => sira(x.kod) - sira(y.kod))
    .map(d => ({ ...d, duzeyler: d.duzeyler.sort((x, y) => (x === '-') - (y === '-') || x - y) }));
}
const ders = kod => dersler().find(d => d.kod === kod);
const dersAdi = a => (a.ders === 'DIGER' && a.dersAdi) || ders(a.ders)?.ad || a.ders;
const duzeyAdi = a => a.duzey && a.duzey !== '-' ? `${a.duzey}. sınıf düzeyi` : '';
// Çerçeve planda aynı süreç bileşeni haftadan haftaya küçük yazım farklarıyla tekrar edebilir
// ("b) ...sembolleri/harfleri" / "b) ...sembolü/harfi"): BEP için her harften ilk madde alınır.
const surecAdimlari = maddeler => maddeler
  .filter((m, i) => maddeler.findIndex(x => x.split(')')[0] === m.split(')')[0]) === i)
  .map(s => s.replace(/^[a-zçğıöşü]\)\s*/, ''));
function kazanimlar(a) {
  const c = Cerceve.hazir(cerceveDosya(a));
  const temel = c
    ? Object.entries(c.ciktilar).map(([kod, metin]) => ({ kod, metin, adimlar: surecAdimlari(c.surec[kod] || []) }))
    : (K.dersler.find(d => d.kod === a.ders)?.siniflar?.[a.duzey] || []);
  return [...temel, ...(a.ozel || [])];
}
function durumlar(a) {
  const r = { evet: [], kismen: [], hayir: [], bos: [] };
  kazanimlar(a).forEach(k => (r[a.kaba?.[k.kod]] || r.bos).push(k));
  return r;
}
function egitimYili() {
  const n = new Date(), y = n.getMonth() >= 8 ? n.getFullYear() : n.getFullYear() - 1;
  return `${y}-${y + 1}`;
}
function ramDurum(o) {
  if (!o.ramGecerlilik) return null;
  const g = (new Date(o.ramGecerlilik) - new Date()) / 864e5;
  return g < 0 ? 'doldu' : g < 60 ? 'yaklasti' : null;
}
function ramRozet(o) {
  const d = ramDurum(o);
  return d === 'doldu' ? '<span class="badge bad">RAM raporu süresi doldu</span>'
    : d === 'yaklasti' ? '<span class="badge warn">RAM raporu yenilenmeli</span>' : '';
}

// Form alanı üretici. data-f: nesnedeki alan adı; en yakın data-ctx hangi nesneye yazılacağını belirler.
function fld(etiket, f, v, o = {}) {
  const ek = `data-f="${f}"${o.r ? ' data-r="1"' : ''}${o.lines ? ' data-t="lines"' : ''}`;
  let girdi;
  if (o.ta) girdi = `<textarea ${ek} rows="${o.rows || 3}" placeholder="${h(o.ph || '')}">${h(v)}</textarea>`;
  else if (o.sel) girdi = `<select ${ek}>${o.sel.map(x => {
    const [val, txt] = Array.isArray(x) ? x : [x, x];
    return `<option value="${h(val)}"${String(val) === String(v ?? '') ? ' selected' : ''}>${h(txt)}</option>`;
  }).join('')}</select>`;
  else girdi = `<input type="${o.type || 'text'}" ${ek} value="${h(v)}"${o.list ? ` list="${o.list}"` : ''} placeholder="${h(o.ph || '')}">`;
  return `<label class="f${o.full ? ' full' : ''}">${etiket}${girdi}</label>`;
}

function nesne(ctx) {
  const [t, a, b, c] = ctx.split(':');
  switch (t) {
    case 'ogr': return ogr(a);
    case 'bep': return bep(a);
    case 'alan': return bep(a)?.alanlar[+b];
    case 'amac': return bep(a)?.alanlar[+b]?.amaclar[+c];
    case 'uye': return bep(a)?.birim[+b];
    case 'ayar': return D().ayarlar;
    default: return ekNesne[t]?.(a, b, c);
  }
}
// Modüller (planlar, yıllık plan, ders planı) kendi bağlam tiplerini buraya kaydeder.
const ekNesne = {}, ekKok = {};
function kokDokun(ctx) {
  const [t, id] = ctx.split(':');
  if (t !== 'ogr' && t !== 'ayar') dokun(bep(id) || ekKok[t]?.(id));
}

// Veriler yalnızca cihazda: kayıt varken 30 günden uzun süredir yedek alınmadıysa hatırlat
function yedekUyarisi() {
  const d = D(), kayit = d.ogrenciler.length + d.yillikPlanlar.length + d.dersPlanlari.length + d.evraklar.length;
  if (!kayit) return '';
  const gunSay = d.ayarlar.sonYedek ? Math.floor((Date.now() - d.ayarlar.sonYedek) / 864e5) : null;
  if (gunSay !== null && gunSay < 30) return '';
  return `<div class="notice row between"><span>Kayıtlarınız yalnızca bu cihazda. ${gunSay === null ? 'Henüz yedek almadınız.' : `Son yedeğiniz ${gunSay} gün önce alındı.`}</span>
    <button class="btn sm" data-a="yedekAl">Şimdi yedek al</button></div>`;
}

// ---------- Sayfalar ----------
// Öğrenciler: kaynaştırma öğrencileri (BEP) ve sınıf listeleri (oturma planı, nöbet listesi, kontrol listesi) tek yerde
function ogrencilerSayfa(sekme) {
  const siniflar = sekme === 'siniflar', L = D().ogrenciler, S = D().siniflar;
  return `
  <section class="hero">
    <div><h1>Öğrenciler</h1><p class="muted">Kayıtlar yalnızca bu cihazda saklanır.</p></div>
    ${siniflar ? '<button class="btn primary" data-a="sinifYeni">Sınıf listesi ekle</button>'
      : '<button class="btn primary" data-a="yeniOgrenci">Öğrenci ekle</button>'}
  </section>
  <nav class="sekmeler" aria-label="Öğrenci türü">
    <a href="#/ogrenciler"${siniflar ? '' : ' class="on" aria-current="page"'}>Kaynaştırma öğrencileri <span class="sayac">${L.length}</span></a>
    <a href="#/ogrenciler/siniflar"${siniflar ? ' class="on" aria-current="page"' : ''}>Sınıf listeleri <span class="sayac">${S.length}</span></a>
  </nav>
  ${siniflar ? (S.length ? `<div class="dizin">${S.map(s => {
      const n = App.sinifOgrencileri(s).length;
      return `<a class="dizin-satir" href="#/sinif/${s.id}"><span class="avatar">${h((s.ad || '?').slice(0, 3))}</span>
        <span><b>${h(s.ad || 'Adsız sınıf')}</b><span class="muted small">${n} öğrenci</span></span></a>`;
    }).join('')}</div>`
    : `<div class="empty"><h2>Sınıf listesi yok</h2><p>Oturma planı, sınıf nöbet listesi ve sınıf kontrol listeleri için sınıfınızın listesini ekleyin. e-Okul'dan kopyalayıp yapıştırabilirsiniz.</p>
       <button class="btn primary" data-a="sinifYeni">Sınıf listesi ekle</button></div>`)
  : (L.length ? `<div class="dizin">${L.map(o => {
      const n = D().bepler.filter(b => b.ogrenciId === o.id).length;
      const bilgi = [o.sinif && `${o.sinif}. sınıf ${o.sube || ''}`.trim(), o.tani].filter(Boolean).map(h).join(', ') || 'Bilgiler eksik';
      return `<a class="dizin-satir" href="#/ogrenci/${o.id}"><span class="avatar">${h(basHarf(o))}</span>
        <span><b>${h(tamAd(o))}</b><span class="muted small">${bilgi}</span></span>
        <span class="chips"><span class="badge">${n ? n + ' BEP' : 'BEP yok'}</span>${ramRozet(o)}</span></a>`;
    }).join('')}</div>`
    : `<div class="empty"><h2>Kaynaştırma öğrencisi yok</h2><p>BEP hazırlayacağınız öğrenciyi ekleyin; sihirbaz sizi adım adım yönlendirir.</p>
       <button class="btn primary" data-a="yeniOgrenci">Öğrenci ekle</button></div>`)}`;
}

function ogrenciSayfa(id) {
  const o = ogr(id); if (!o) return yok();
  const bs = D().bepler.filter(b => b.ogrenciId === id);
  return `
  <a href="#/ogrenciler" class="geri">← Öğrenciler</a>
  <section class="hero">
    <div><h1>${h(tamAd(o))}</h1><p class="muted">Yazdıklarınız otomatik kaydedilir.</p></div>
    <button class="btn primary" data-a="yeniBep" data-id="${id}">+ Yeni BEP</button>
  </section>
  ${ramDurum(o) ? `<div class="notice">${ramDurum(o) === 'doldu' ? 'RAM raporunun geçerlilik süresi dolmuş.' : 'RAM raporunun geçerlilik süresi 60 günden az kaldı.'} Velinin yeniden değerlendirme için yönlendirilmesi gerekebilir.</div>` : ''}
  <div class="card"><h2>BEP kayıtları</h2>
    ${bs.length ? `<div class="tablo"><table class="t"><tr><th>Yıl</th><th>Dersler</th><th>Amaç</th><th>Güncelleme</th><th></th></tr>
      ${bs.map(b => `<tr><td>${h(b.yil)}</td><td>${h(b.alanlar.map(dersAdi).join(', '))}</td>
        <td>${b.alanlar.reduce((s, a) => s + a.amaclar.length, 0)}</td><td>${gun(b.guncelleme)}</td>
        <td class="row" style="justify-content:flex-end"><a class="btn sm" href="#/bep/${b.id}/1">Aç</a>
        <button class="btn sm" data-a="bepKopyala" data-b="${b.id}">Kopyala</button>
        <button class="btn sm ghost danger" data-a="bepSil" data-b="${b.id}">Sil</button></td></tr>`).join('')}
    </table></div>` : '<p class="muted">Bu öğrenci için henüz BEP hazırlanmadı.</p>'}
  </div>
  <div class="card" data-ctx="ogr:${id}"><h2>Öğrenci bilgileri</h2>
    <div class="form">
      ${fld('Adı', 'ad', o.ad)}${fld('Soyadı', 'soyad', o.soyad)}
      <label class="check full"><input type="checkbox" data-f="basHarf"${o.basHarf ? ' checked' : ''}> Çıktılarda ve e-postalarda adı baş harflerle yaz (KVKK için önerilir)</label>
      ${fld('Okulu', 'okul', o.okul)}${fld('Okul no', 'no', o.no)}
      ${fld('Sınıfı', 'sinif', o.sinif, { sel: [['', 'Seçin'], ...SINIFLAR] })}${fld('Şubesi', 'sube', o.sube, { ph: 'A' })}
      ${fld('Doğum tarihi', 'dogum', o.dogum, { type: 'date' })}${fld('Eğitsel tanı', 'tani', o.tani, { list: 'tanilar', ph: 'Listeden seçin veya yazın' })}
      ${fld('RAM rapor tarihi', 'ramTarih', o.ramTarih, { type: 'date' })}${fld('RAM raporu geçerlilik bitişi', 'ramGecerlilik', o.ramGecerlilik, { type: 'date', r: 1 })}
      ${fld('Veli adı soyadı', 'veliAd', o.veliAd)}${fld('Veli telefonu', 'veliTel', o.veliTel, { type: 'tel' })}
      ${fld('Veli e-postası', 'veliEposta', o.veliEposta, { type: 'email' })}${fld('Destek eğitim', 'destek', o.destek, { ph: 'Örn. Haftada 2 saat destek eğitim odası' })}
      ${fld('İlgi alanları ve pekiştireçler', 'ilgi', o.ilgi, { ta: 1, full: 1, ph: 'Örn. Arabalar, boyama; sözel övgü, yıldız çıkartma' })}
    </div>
    <datalist id="tanilar">${TANILAR.map(t => `<option value="${h(t)}">`).join('')}</datalist>
  </div>
  <button class="btn ghost danger" data-a="ogrenciSil" data-id="${id}">Öğrenciyi sil</button>`;
}

const ADIMLAR = ['Genel bilgiler', 'Kaba değerlendirme', 'Amaçlar', 'Önizleme ve gönder'];

function bepSayfa(id, adim) {
  const b = bep(id); if (!b) return yok();
  const o = ogr(b.ogrenciId) || {};
  adim = Math.min(4, Math.max(1, adim));
  // Resmî program dosyaları yüklenmeden kaba değerlendirme/amaç adımları gösterilmez (kodlar eşleşmeli)
  const gerekli = b.alanlar.filter(resmiMi).map(cerceveDosya);
  const yeni = gerekli.filter(f => !Cerceve.durum(f));
  if (yeni.length) Cerceve.yukle(yeni).then(render);
  const hazir = Cerceve.yuklendi && gerekli.every(f => ['hazir', 'hata'].includes(Cerceve.durum(f)));
  if (!hazir && adim > 1) {
    if (!Cerceve.yuklendi) Cerceve.liste().then(render);
    return `<a href="#/ogrenci/${o.id}" class="geri">← ${h(tamAd(o))}</a><div class="info">Öğretim programı yükleniyor…</div>`;
  }
  const hatali = b.alanlar.filter(a => resmiMi(a) && Cerceve.durum(cerceveDosya(a)) === 'hata').map(dersAdi);
  if (adim === 3 && b.alanlar.every(a => !a.amaclar.length)) { b.alanlar.forEach(a => amacUret(b, a)); kaydet(); }
  return `
  <a href="#/ogrenci/${o.id}" class="geri">← ${h(tamAd(o))}</a>
  <h1>BEP · ${h(b.yil)}</h1>
  <nav class="stepper">${ADIMLAR.map((t, i) => `<a href="#/bep/${id}/${i + 1}" class="${i + 1 === adim ? 'on' : i + 1 < adim ? 'done' : ''}"><b>${i + 1}</b><span>${t}</span></a>`).join('')}</nav>
  ${hatali.length ? `<div class="notice">${h(hatali.join(', '))} için öğretim programı dosyası yüklenemedi; internet bağlantınızı kontrol edip sayfayı yenileyin. Şimdilik örnek kazanımlar gösteriliyor.</div>` : ''}
  ${[adim1, adim2, adim3, adim4][adim - 1](b, o)}
  <div class="altnav">
    ${adim > 1 ? `<a class="btn" href="#/bep/${id}/${adim - 1}">← Geri</a>` : '<span></span>'}
    ${adim < 4 ? `<a class="btn primary" href="#/bep/${id}/${adim + 1}">İleri: ${ADIMLAR[adim]} →</a>` : ''}
  </div>`;
}

function adim1(b) {
  const dersOps = dersler().map(d => [d.kod, d.ad]);
  const duzeyOps = a => (ders(a.ders)?.duzeyler || []).map(s => [s, s === '-' ? 'Düzeyden bağımsız'
    : `${s}. sınıf${resmiMi({ ders: a.ders, duzey: s }) ? '' : ' (örnek kazanımlar)'}`]);
  return `
  <div class="card" data-ctx="bep:${b.id}"><h2>Program bilgileri</h2>
    <div class="form">
      ${fld('Eğitim-öğretim yılı', 'yil', b.yil)}<span></span>
      ${fld('BEP başlangıç tarihi', 'baslangic', b.baslangic, { type: 'date' })}${fld('BEP bitiş tarihi', 'bitis', b.bitis, { type: 'date' })}
    </div>
  </div>
  <div class="card"><h2>Dersler ve gelişim alanları</h2>
    <p class="muted small">Kazanım düzeyini öğrencinin gerçek performansına göre seçin; kaynaştırma öğrencilerinde sınıf düzeyinden düşük olabilir.</p>
    ${b.alanlar.map((a, i) => `<div class="satir uc" data-ctx="alan:${b.id}:${i}">
      ${fld('Ders', 'ders', a.ders, { sel: dersOps, r: 1 })}
      ${fld('Kazanım düzeyi', 'duzey', a.duzey, { sel: duzeyOps(a), r: 1 })}
      ${a.ders === 'DIGER' ? fld('Ders / alan adı', 'dersAdi', a.dersAdi, { ph: 'Örn. Fen Bilimleri' }) : '<span></span>'}
      <button class="btn ghost danger sm" data-a="alanSil" data-b="${b.id}" data-i="${i}">Kaldır</button>
    </div>`).join('')}
    <button class="btn" data-a="alanEkle" data-b="${b.id}">+ Ders / alan ekle</button>
  </div>
  <div class="card"><h2>BEP geliştirme birimi</h2>
    ${b.birim.map((u, i) => `<div class="satir" data-ctx="uye:${b.id}:${i}">
      ${fld('Adı soyadı', 'ad', u.ad)}${fld('Görevi', 'gorev', u.gorev)}
      <button class="btn ghost danger sm" data-a="uyeSil" data-b="${b.id}" data-i="${i}">Kaldır</button>
    </div>`).join('')}
    <button class="btn" data-a="uyeEkle" data-b="${b.id}">+ Üye ekle</button>
  </div>`;
}

function adim2(b) {
  if (!b.alanlar.length) return '<div class="empty">Önce 1. adımda en az bir ders ekleyin.</div>';
  const SEC = [['evet', 'Yapıyor', 'e'], ['kismen', 'Kısmen', 'k'], ['hayir', 'Yapamıyor', 'h']];
  return `<div class="info">Her öğrenme çıktısı için öğrencinin bugünkü durumunu işaretleyin. <b>Kısmen</b> ve <b>Yapamıyor</b> işaretlenenler bir sonraki adımda uzun dönemli amaca, süreç bileşenleri de kısa dönemli amaçlara dönüşür.</div>`
  + b.alanlar.map((a, i) => {
    const kz = kazanimlar(a), d = durumlar(a);
    const kaynak = resmiMi(a)
      ? `<span class="badge ok">${Cerceve.dizin.find(p => p.dosya === cerceveDosya(a)).program === 'Maarif Modeli' ? 'Maarif Modeli öğretim programı' : 'Önceki öğretim programı'}</span>`
      : '<span class="badge warn">Örnek kazanımlar</span>';
    return `<div class="card" data-ctx="alan:${b.id}:${i}">
      <div class="row between"><h2>${h(dersAdi(a))} <span class="muted small">${duzeyAdi(a)}</span> ${kaynak}</h2>
        <span class="small muted">${kz.length - d.bos.length}/${kz.length} değerlendirildi</span></div>
      ${kz.length ? kz.map(k => `<div class="kz">
        <div><span class="kod">${h(k.kod)}</span>${h(k.metin)}${k.ozel ? ` <button class="btn ghost danger sm" data-a="ozelSil" data-b="${b.id}" data-i="${i}" data-k="${h(k.kod)}">Sil</button>` : ''}</div>
        <div class="seg">${SEC.map(([v, t, c]) => `<label><input type="radio" name="kb-${i}-${h(k.kod)}" value="${v}" data-kaba="${h(k.kod)}" data-r="1"${a.kaba?.[k.kod] === v ? ' checked' : ''}><span class="${c}">${t}</span></label>`).join('')}</div>
      </div>`).join('') : '<p class="muted">Bu ders için bankada kazanım yok; aşağıdan kendi kazanımlarınızı ekleyin.</p>'}
      <div class="row ekle"><input id="oz-${i}" data-enter="kazanimEkle" placeholder="Kendi kazanımınızı yazın (örn. Yönergeleri takip eder.)">
        <button class="btn" data-a="kazanimEkle" data-b="${b.id}" data-i="${i}">Ekle</button></div>
      ${fld('Öğretmen gözlem notu (eğitsel performans düzeyine eklenir)', 'not', a.not, { ta: 1, ph: 'Örn. Görsel materyallerle daha başarılı; dikkat süresi yaklaşık 10 dakika.' })}
    </div>`;
  }).join('');
}

// Ölçütü ve (isteğe bağlı) amaç tarihlerini tüm amaçlara veya tek bir derse topluca uygular.
function topluAyarlar(b) {
  return `<div class="card" data-ctx="bep:${b.id}"><h2>Toplu ayarlar</h2>
    <div class="toplu">
      <label class="f">Ölçüt<input id="topluOlcut" value="${h(b.olcut || '%80')}" list="olcutler"></label>
      <label class="f">Uygulanacak dersler<select id="topluKapsam"><option value="">Tüm dersler</option>
        ${b.alanlar.map((a, i) => `<option value="${i}">${h(dersAdi(a))}</option>`).join('')}</select></label>
      <button class="btn" data-a="topluUygula" data-b="${b.id}" data-t="olcut">Ölçütü uygula</button>
    </div>
    <datalist id="olcutler">${['%80', '%90', '%100', "5 denemenin 4'ünde", "10 denemenin 8'inde", '3 ardışık oturumda %80']
      .map(x => `<option value="${h(x)}">`).join('')}</datalist>
    <label class="check" style="margin-top:14px"><input type="checkbox" data-f="amacTarihleri" data-r="1"${b.amacTarihleri ? ' checked' : ''}>
      Her amaç için başlama ve bitiş tarihi belirle (isteğe bağlı)</label>
    ${b.amacTarihleri ? `<div class="toplu">
      <label class="f">Başlama<input type="date" id="topluBas" value="${h(b.baslangic)}"></label>
      <label class="f">Bitiş<input type="date" id="topluBit" value="${h(b.bitis)}"></label>
      <button class="btn" data-a="topluUygula" data-b="${b.id}" data-t="tarih">Tarihleri uygula</button></div>
      <p class="muted small">Tarihleri buradan topluca verip gerekirse amaç bazında değiştirebilirsiniz.</p>`
    : '<p class="muted small">Tarih belirtilmezse belgede amaç tarihleri sütunu yer almaz; BEP süresi öğrenci bilgilerinde yazar.</p>'}
  </div>`;
}

function adim3(b) {
  if (!b.alanlar.length) return '<div class="empty">Önce 1. adımda en az bir ders ekleyin.</div>';
  return topluAyarlar(b) + b.alanlar.map((a, i) => `<div class="card">
    <div class="row between"><h2>${h(dersAdi(a))}</h2>
      <div class="row"><button class="btn sm" data-a="amacOlustur" data-b="${b.id}" data-i="${i}">↻ Kaba değerlendirmeden ekle</button>
      <button class="btn sm" data-a="amacEkle" data-b="${b.id}" data-i="${i}">+ Boş amaç</button></div></div>
    ${a.amaclar.length ? a.amaclar.map((m, j) => amacKart(b, i, j, m)).join('')
      : '<p class="muted">Henüz amaç yok. Kaba değerlendirmede "Kısmen" veya "Yapamıyor" işaretleyin ya da boş amaç ekleyin.</p>'}
  </div>`).join('') + `<datalist id="materyaller">${K.materyaller.map(m => `<option value="${h(m)}">`).join('')}</datalist>`;
}

const chip = (f, v, dizi) => `<button type="button" class="chip${dizi?.includes(v) ? ' on' : ''}" data-a="chip" data-f="${f}" data-v="${h(v)}">${h(v)}</button>`;

function amacKart(b, i, j, m) {
  return `<div class="amac" data-ctx="amac:${b.id}:${i}:${j}">
    <div class="row between"><b>Uzun dönemli amaç ${j + 1}</b>
      <button class="btn ghost danger sm" data-a="amacSil" data-b="${b.id}" data-i="${i}" data-j="${j}">Sil</button></div>
    <div class="form">
      ${fld('Uzun dönemli amaç', 'metin', m.metin, { ta: 1, full: 1, rows: 2 })}
      ${fld('Kısa dönemli amaçlar (her satıra bir tane)', 'kdalar', (m.kdalar || []).join('\n'), { ta: 1, full: 1, rows: 4, lines: 1 })}
      ${fld('Ölçüt', 'olcut', m.olcut, { ph: '%80' })}${fld('Materyaller', 'materyaller', m.materyaller, { list: 'materyaller', ph: 'Listeden seçin veya yazın' })}
      ${b.amacTarihleri ? fld('Başlama tarihi', 'baslama', m.baslama, { type: 'date' }) + fld('Bitiş tarihi', 'bitis', m.bitis, { type: 'date' }) : ''}
      <div class="full"><div class="lbl">Yöntem ve teknikler</div><div class="chips">${K.yontemler.map(y => chip('yontemler', y, m.yontemler)).join('')}</div></div>
      <div class="full"><div class="lbl">Değerlendirme</div><div class="chips">${K.degerlendirme.map(y => chip('degerlendirme', y, m.degerlendirme)).join('')}</div></div>
    </div>
  </div>`;
}

function eksikler(b, o) {
  const e = [];
  if (!o.ad) e.push('Öğrenci adı girilmedi.');
  if (!o.tani) e.push('Eğitsel tanı girilmedi.');
  if (ramDurum(o) === 'doldu') e.push('RAM raporunun süresi dolmuş.');
  if (!b.bitis) e.push('BEP bitiş tarihi girilmedi.');
  const bosUye = b.birim.filter(u => !u.ad.trim()).length;
  if (bosUye) e.push(`${bosUye} birim üyesinin adı boş.`);
  b.alanlar.forEach(a => {
    const d = durumlar(a);
    if (d.bos.length) e.push(`${dersAdi(a)}: ${d.bos.length} kazanım değerlendirilmedi.`);
    if (!a.amaclar.length) e.push(`${dersAdi(a)}: uzun dönemli amaç yok.`);
    const kdasiz = a.amaclar.filter(m => !(m.kdalar || []).some(s => s.trim())).length;
    if (kdasiz) e.push(`${dersAdi(a)}: ${kdasiz} amacın kısa dönemli amacı yok.`);
  });
  return e;
}

function adim4(b, o) {
  const A = D().ayarlar, e = eksikler(b, o);
  const adresler = [A.idareEposta, A.rehberEposta, o.veliEposta].filter(Boolean);
  return `
  ${e.length ? `<div class="notice"><b>Göndermeden önce kontrol edin:</b><ul>${e.map(x => `<li>${h(x)}</li>`).join('')}</ul></div>`
    : '<div class="info">Program eksiksiz görünüyor ✓</div>'}
  <div class="card"><h2>Çıktı al</h2>
    <div class="row">
      <button class="btn primary" data-a="yazdir" data-b="${b.id}" data-d="bep">BEP: yazdır / PDF</button>
      <button class="btn" data-a="word" data-b="${b.id}" data-d="bep">BEP: Word indir</button>
      <button class="btn" data-a="yazdir" data-b="${b.id}" data-d="kaba">Kaba değerlendirme: yazdır</button>
      <button class="btn" data-a="word" data-b="${b.id}" data-d="kaba">Kaba değerlendirme: Word</button>
      <button class="btn" data-a="belgeGonder" data-k="bep:${b.id},kaba:${b.id}">E-postama gönder (PDF)</button>
    </div>
    <h2 style="margin-top:20px">E-postayla gönder</h2>
    <div class="row ekle"><input id="alici" type="email" list="adresler" placeholder="Alıcı e-postası (idare, rehberlik servisi, veli)">
      <button class="btn" data-a="epostaBep" data-b="${b.id}">Hazırla ve gönder</button></div>
    <datalist id="adresler">${adresler.map(x => `<option value="${h(x)}">`).join('')}</datalist>
    <p class="muted small">Word dosyası indirilir ve e-posta uygulamanız hazır metinle açılır; indirilen dosyayı e-postaya ekleyin.</p>
  </div>
  <div class="paper-wrap"><div class="paper">${bepBelgesi(b, o)}</div></div>`;
}

function ayarSayfa() {
  const A = D().ayarlar;
  return `
  <section class="hero"><div><h1>Ayarlar</h1><p class="muted">Bu bilgiler yeni BEP'lere ve e-postalara otomatik eklenir.</p></div></section>
  <div class="card" data-ctx="ayar"><h2>Kullanıcı ve okul</h2>
    <div class="form">
      ${fld('Adınız soyadınız', 'adSoyad', A.adSoyad)}${fld('Göreviniz', 'gorev', A.gorev, { sel: GOREV })}
      ${fld('Okul adı', 'okul', A.okul)}${fld('E-posta adresiniz (evraklarınızı almak için)', 'eposta', A.eposta, { type: 'email' })}
      ${fld('İdare e-postası', 'idareEposta', A.idareEposta, { type: 'email' })}${fld('Rehberlik servisi e-postası', 'rehberEposta', A.rehberEposta, { type: 'email' })}
    </div>
  </div>
  ${App.ayarEkleri.map(f => f()).join('')}
  <div class="card"><h2>Yedekleme</h2>
    <p class="muted small">Veriler yalnızca bu tarayıcıda tutulur. Tarayıcı verileri silinirse kayıtlar kaybolur; düzenli yedek alın.</p>
    <div class="row">
      <button class="btn primary" data-a="yedekAl">Yedek indir (.json)</button>
      <button class="btn" data-a="yedekYukle">Yedekten geri yükle</button>
      <button class="btn ghost danger" data-a="hepsiniSil">Tüm verileri sil</button>
    </div>
  </div>
  <div class="card"><h2>Kazanım bankası</h2>
    <p>BEP'te çerçeve planı bulunan ders ve sınıflar için <b>TYMM öğretim programındaki resmî öğrenme çıktıları</b>
      (${Cerceve.dizin.length} ders-sınıf) kullanılır. Diğerlerinde (ör. sosyal ve öz bakım becerileri) örnek liste kullanılır.</p>
    <p class="notice" style="margin:0">Örnek liste (sürüm ${h(K.surum)}): ${h(K.kaynak)}</p>
  </div>`;
}

const yok = () => '<div class="empty"><h2>Kayıt bulunamadı</h2><p><a href="#/">Ana sayfaya dön</a></p></div>';

// data-f="gorusmeler.2" gibi iç içe yolları yazar (sayısal parça dizi, diğerleri nesne oluşturur)
function yaz(obj, yol, v) {
  const p = yol.split('.'), son = p.pop();
  p.forEach((k, i) => {
    if (obj[k] == null) obj[k] = /^\d+$/.test(p[i + 1] ?? son) ? [] : {};
    obj = obj[k];
  });
  obj[son] = v;
}

// Ortak evrak kaydı: her modül hazırladığı belgeleri buraya bildirir (Evraklarım, "E-postama gönder").
// Kayıt: { k, tur, baslik, alt, tarih, link, uret: async () => ({ baslik, govde, yatay, dosyaAdi }) }
const belgeKaynaklari = [() => D().bepler.flatMap(b => {
  const o = ogr(b.ogrenciId) || {}, ad = `${ciktiAd(o)} ${b.yil}`;
  // Resmî program dosyaları yüklenmeden belge üretilirse kazanımlar örnek listeye düşer
  const hazirla = async () => { await Cerceve.liste(); await Cerceve.yukle(b.alanlar.filter(resmiMi).map(cerceveDosya)); };
  return [
    { k: 'bep:' + b.id, tur: 'BEP', grup: 'Özel eğitim', sil: () => eylem.bepSil({ b: b.id }), baslik: `BEP – ${tamAd(o)}`, alt: `${b.yil} · ${b.alanlar.map(dersAdi).join(', ')}`,
      tarih: b.guncelleme, link: `#/bep/${b.id}/4`,
      uret: async () => { await hazirla(); return { baslik: 'BEP', govde: bepBelgesi(b, o), yatay: true, dosyaAdi: 'BEP ' + ad }; } },
    { k: 'kaba:' + b.id, tur: 'Kaba değerlendirme', grup: 'Özel eğitim', baslik: `Kaba değerlendirme – ${tamAd(o)}`, alt: b.yil,
      tarih: b.guncelleme, link: `#/bep/${b.id}/2`,
      uret: async () => { await hazirla(); return { baslik: 'Kaba Değerlendirme', govde: kabaBelgesi(b, o), yatay: false, dosyaAdi: 'Kaba Degerlendirme ' + ad }; } }
  ];
})];
const belgeler = () => belgeKaynaklari.flatMap(f => f());

// ---------- Belge şablonları ----------
function ogrenciTablosu(b, o) {
  return `<table>
    <tr><th>Adı Soyadı</th><td>${h(ciktiAd(o))}</td><th>Okul No</th><td>${h(o.no)}</td></tr>
    <tr><th>Sınıfı / Şubesi</th><td>${o.sinif ? h(o.sinif) + '. sınıf' : ''} ${h(o.sube)}</td><th>Doğum Tarihi</th><td>${tarih(o.dogum)}</td></tr>
    <tr><th>Eğitsel Tanı</th><td>${h(o.tani)}</td><th>RAM Rapor Tarihi</th><td>${tarih(o.ramTarih)}</td></tr>
    <tr><th>Velisi</th><td>${h(o.veliAd)}</td><th>BEP Süresi</th><td>${tarih(b.baslangic)} – ${tarih(b.bitis)}</td></tr>
    ${o.destek ? `<tr><th>Destek Eğitim</th><td colspan="3">${h(o.destek)}</td></tr>` : ''}
    ${o.ilgi ? `<tr><th>İlgi Alanları ve Pekiştireçler</th><td colspan="3">${h(o.ilgi)}</td></tr>` : ''}
  </table>`;
}

function bepBelgesi(b, o) {
  const A = D().ayarlar;
  const liste = arr => arr.length ? `<ul>${arr.map(k => `<li>${h(k.metin)}</li>`).join('')}</ul>` : '<p>—</p>';
  const performans = b.alanlar.map(a => {
    const d = durumlar(a);
    return `<h4>${h(dersAdi(a))}${duzeyAdi(a) ? ` (${duzeyAdi(a)})` : ''}</h4>
      <table><tr><th style="width:33%">Bağımsız yapabildikleri</th><th style="width:33%">Yardımla / kısmen yapabildikleri</th><th>Henüz yapamadıkları</th></tr>
      <tr><td>${liste(d.evet)}</td><td>${liste(d.kismen)}</td><td>${liste(d.hayir)}</td></tr></table>
      ${a.not ? `<p><b>Öğretmen gözlemi:</b> ${h(a.not)}</p>` : ''}`;
  }).join('');
  const amaclar = b.alanlar.map(a => `<h4>${h(dersAdi(a))}</h4>${a.amaclar.length ? `<table>
    <tr><th style="width:3%">No</th><th style="width:17%">Uzun Dönemli Amaç</th><th style="width:27%">Kısa Dönemli Amaçlar</th><th style="width:7%">Ölçüt</th>
    ${b.amacTarihleri ? '<th style="width:10%">Başlama – Bitiş</th>' : ''}<th style="width:14%">Yöntem ve Teknikler</th><th style="width:11%">Materyaller</th><th>Değerlendirme</th></tr>
    ${a.amaclar.map((m, j) => `<tr><td>${j + 1}</td><td>${h(m.metin)}</td>
      <td><ol>${(m.kdalar || []).filter(s => s.trim()).map(s => `<li>${h(s)}</li>`).join('')}</ol></td>
      <td>${h(m.olcut)}</td>${b.amacTarihleri ? `<td>${tarih(m.baslama)} –<br>${tarih(m.bitis)}</td>` : ''}
      <td>${h((m.yontemler || []).join(', '))}</td><td>${h(m.materyaller)}</td><td>${h((m.degerlendirme || []).join(', '))}</td></tr>`).join('')}
    </table>` : '<p>Bu ders için amaç belirlenmedi.</p>'}`).join('');
  return `<h2>BİREYSELLEŞTİRİLMİŞ EĞİTİM PROGRAMI (BEP)</h2>
    <p class="alt">${h(o.okul || A.okul)}<br>${h(b.yil)} Eğitim-Öğretim Yılı</p>
    <h3>1. Öğrenci Bilgileri</h3>${ogrenciTablosu(b, o)}
    <h3>2. Eğitsel Performans Düzeyi</h3>${performans}
    <h3>3. Uzun ve Kısa Dönemli Amaçlar</h3>${amaclar}
    <h3>4. BEP Geliştirme Birimi</h3>
    <table><tr><th style="width:38%">Adı Soyadı</th><th>Görevi</th><th style="width:25%">İmza</th></tr>
      ${b.birim.map(u => `<tr><td>${h(u.ad)}</td><td>${h(u.gorev)}</td><td class="imza"></td></tr>`).join('')}</table>
    <p class="kucuk">Veli bu program hakkında bilgilendirilmiş ve programın bir örneği kendisine verilmiştir.</p>`;
}

function kabaBelgesi(b, o) {
  const A = D().ayarlar, isaret = (v, x) => v === x ? '✓' : '';
  return `<h2>KABA DEĞERLENDİRME FORMU</h2>
    <p class="alt">${h(o.okul || A.okul)}<br>${h(b.yil)} Eğitim-Öğretim Yılı</p>
    <table><tr><th>Öğrenci</th><td>${h(ciktiAd(o))}</td><th>Sınıfı</th><td>${o.sinif ? h(o.sinif) + '. sınıf' : ''} ${h(o.sube)}</td></tr>
      <tr><th>Değerlendiren</th><td>${h(A.adSoyad)}</td><th>Tarih</th><td>${tarih(bugun())}</td></tr></table>
    ${b.alanlar.map(a => `<h4>${h(dersAdi(a))}${duzeyAdi(a) ? ` (${duzeyAdi(a)})` : ''}</h4>
      <table><tr><th style="width:5%">No</th><th>Kazanım</th><th class="orta" style="width:11%">Yapıyor (+)</th><th class="orta" style="width:11%">Kısmen (±)</th><th class="orta" style="width:11%">Yapamıyor (−)</th></tr>
      ${kazanimlar(a).map((k, n) => { const v = a.kaba?.[k.kod]; return `<tr><td>${n + 1}</td><td>${h(k.metin)}</td>
        <td class="orta">${isaret(v, 'evet')}</td><td class="orta">${isaret(v, 'kismen')}</td><td class="orta">${isaret(v, 'hayir')}</td></tr>`; }).join('')}
      </table>`).join('')}
    <p class="kucuk">(+) Bağımsız olarak yapıyor · (±) Yardımla veya kısmen yapıyor · (−) Yapamıyor</p>
    <p style="margin-top:20pt">Değerlendiren: ${h(A.adSoyad)} &nbsp;&nbsp;&nbsp; İmza: ……………………</p>`;
}

// ---------- İş mantığı ----------
function yeniAlan(kod, o) {
  const s = ders(kod)?.duzeyler || [];
  return { ders: kod, duzey: s.includes(o?.sinif) ? o.sinif : (s[0] || '-'), dersAdi: '', kaba: {}, ozel: [], not: '', amaclar: [] };
}
function yeniAmac(k, b) {
  return {
    kazanimKod: k?.kod || '', metin: k?.metin || '', kdalar: [...(k?.adimlar || [])], olcut: b.olcut || '%80',
    baslama: b.amacTarihleri ? b.baslangic : '', bitis: b.amacTarihleri ? b.bitis : '', materyaller: '',
    yontemler: ['Doğrudan öğretim', 'Gösterip yaptırma', 'Aşamalı yardımla öğretim'], degerlendirme: ['Gözlem', 'Kontrol listesi']
  };
}
function amacUret(b, a) {
  let n = 0;
  kazanimlar(a).forEach(k => {
    const d = a.kaba?.[k.kod];
    if ((d === 'kismen' || d === 'hayir') && !a.amaclar.some(m => m.kazanimKod === k.kod)) { a.amaclar.push(yeniAmac(k, b)); n++; }
  });
  return n;
}
const dokun = b => { if (b) b.guncelleme = Date.now(); };

function epostaImza() { const A = D().ayarlar; return [A.adSoyad, A.gorev, A.okul].filter(Boolean).join('\n'); }

// ---------- Eylemler ----------
const eylem = {
  yeniOgrenci() {
    const o = { id: Store.id(), ad: '', soyad: '', basHarf: false, okul: D().ayarlar.okul, sinif: '', sube: '', no: '', dogum: '',
      tani: '', ramTarih: '', ramGecerlilik: '', veliAd: '', veliTel: '', veliEposta: '', destek: '', ilgi: '' };
    D().ogrenciler.push(o); kaydet(); location.hash = '#/ogrenci/' + o.id;
  },
  ogrenciSil({ id }) {
    if (!confirm('Öğrenci ve tüm BEP kayıtları silinecek. Bu işlem geri alınamaz. Devam edilsin mi?')) return;
    D().ogrenciler = D().ogrenciler.filter(o => o.id !== id);
    D().bepler = D().bepler.filter(b => b.ogrenciId !== id);
    kaydet(); location.hash = '#/ogrenciler';
  },
  yeniBep({ id }) {
    const o = ogr(id), A = D().ayarlar;
    const kendisi = g => (g === A.gorev || (g.startsWith('Rehber') && A.gorev === 'Rehber öğretmen')) ? A.adSoyad : '';
    const b = {
      id: Store.id(), ogrenciId: id, yil: egitimYili(), baslangic: bugun(), bitis: '',
      birim: BIRIM.map(g => ({ ad: g === 'Veli' ? (o.veliAd || '') : kendisi(g), gorev: g })),
      alanlar: ['TUR', 'MAT'].filter(ders).map(k => yeniAlan(k, o)),
      olusturma: Date.now(), guncelleme: Date.now()
    };
    D().bepler.push(b); kaydet(); location.hash = `#/bep/${b.id}/1`;
  },
  bepKopyala({ b }) {
    const k = JSON.parse(JSON.stringify(bep(b)));
    k.id = Store.id(); k.olusturma = k.guncelleme = Date.now(); k.yil = egitimYili();
    D().bepler.push(k); kaydet(); toast('BEP kopyalandı; yeni dönem için düzenleyebilirsiniz.'); render();
  },
  bepSil({ b }) {
    if (!confirm('Bu BEP kalıcı olarak silinecek. Devam edilsin mi?')) return;
    D().bepler = D().bepler.filter(x => x.id !== b); kaydet(); render();
  },
  uyeEkle({ b }) { bep(b).birim.push({ ad: '', gorev: '' }); kaydet(); render(); },
  uyeSil({ b, i }) { bep(b).birim.splice(+i, 1); kaydet(); render(); },
  alanEkle({ b }) { const B = bep(b); B.alanlar.push(yeniAlan('SOB', ogr(B.ogrenciId))); kaydet(); render(); },
  alanSil({ b, i }) {
    const a = bep(b).alanlar[+i];
    if ((a.amaclar.length || Object.keys(a.kaba).length) && !confirm(`${dersAdi(a)} dersinin değerlendirme ve amaçları silinecek. Devam edilsin mi?`)) return;
    bep(b).alanlar.splice(+i, 1); kaydet(); render();
  },
  kazanimEkle({ b, i }) {
    const g = document.getElementById('oz-' + i), metin = g.value.trim();
    if (!metin) return g.focus();
    const a = bep(b).alanlar[+i];
    a.ozel.push({ kod: 'ÖZ' + (a.ozel.length + 1) + '-' + Store.id().slice(-3), metin, adimlar: [], ozel: true });
    dokun(bep(b)); kaydet(); render(); document.getElementById('oz-' + i)?.focus();
  },
  ozelSil({ b, i, k }) {
    const a = bep(b).alanlar[+i];
    a.ozel = a.ozel.filter(x => x.kod !== k); delete a.kaba[k]; kaydet(); render();
  },
  amacOlustur({ b, i }) {
    const n = amacUret(bep(b), bep(b).alanlar[+i]); kaydet(); render();
    toast(n ? `${n} amaç eklendi.` : 'Eklenecek yeni amaç yok. Kaba değerlendirmede "Kısmen" veya "Yapamıyor" işaretli kazanım olmalı.');
  },
  topluUygula({ b, t }) {
    const B = bep(b), k = document.getElementById('topluKapsam').value;
    const hedef = (k === '' ? B.alanlar : [B.alanlar[+k]]).flatMap(a => a.amaclar);
    if (t === 'olcut') {
      const v = document.getElementById('topluOlcut').value.trim();
      if (!v) return toast('Ölçüt yazın.');
      if (k === '') B.olcut = v; // yeni eklenecek amaçların da varsayılanı olur
      hedef.forEach(m => { m.olcut = v; });
      toast(`${hedef.length} amaca "${v}" ölçütü uygulandı.`);
    } else {
      const bas = document.getElementById('topluBas').value, bit = document.getElementById('topluBit').value;
      hedef.forEach(m => { m.baslama = bas; m.bitis = bit; });
      toast(`${hedef.length} amacın tarihleri güncellendi.`);
    }
    dokun(B); kaydet(); render();
  },
  amacEkle({ b, i }) { bep(b).alanlar[+i].amaclar.push(yeniAmac(null, bep(b))); kaydet(); render(); },
  amacSil({ b, i, j }) {
    if (!confirm('Bu amaç silinsin mi?')) return;
    bep(b).alanlar[+i].amaclar.splice(+j, 1); kaydet(); render();
  },
  chip(d, el) {
    const ctx = el.closest('[data-ctx]').dataset.ctx, m = nesne(ctx), dizi = m[d.f] = m[d.f] || [];
    const k = dizi.indexOf(d.v);
    k < 0 ? dizi.push(d.v) : dizi.splice(k, 1);
    el.classList.toggle('on', k < 0); kokDokun(ctx); kaydet();
  },
  yazdir({ b, d }) { const B = bep(b), o = ogr(B.ogrenciId); d === 'bep' ? Cikti.yazdir('BEP', bepBelgesi(B, o), true) : Cikti.yazdir('Kaba Değerlendirme', kabaBelgesi(B, o), false); },
  word({ b, d }) {
    const B = bep(b), o = ogr(B.ogrenciId), ad = `${ciktiAd(o)} ${B.yil}`;
    d === 'bep' ? Cikti.word('BEP', bepBelgesi(B, o), true, 'BEP ' + ad) : Cikti.word('Kaba Değerlendirme', kabaBelgesi(B, o), false, 'Kaba Degerlendirme ' + ad);
  },
  epostaBep({ b }) {
    const B = bep(b), o = ogr(B.ogrenciId), alici = document.getElementById('alici').value.trim();
    if (!alici) { toast('Alıcı e-posta adresini yazın.'); return document.getElementById('alici').focus(); }
    eylem.word({ b, d: 'bep' });
    const uda = B.alanlar.reduce((s, a) => s + a.amaclar.length, 0);
    const govde = `Sayın ilgili,\n\n${ciktiAd(o)} isimli öğrencinin ${B.yil} eğitim-öğretim yılına ait Bireyselleştirilmiş Eğitim Programı (BEP) ekte sunulmuştur.\n\n`
      + `Dersler: ${B.alanlar.map(dersAdi).join(', ')}\nBEP süresi: ${tarih(B.baslangic)} – ${tarih(B.bitis)}\nUzun dönemli amaç sayısı: ${uda}\n\nSaygılarımla,\n${epostaImza()}`;
    setTimeout(() => Cikti.eposta(alici, `BEP – ${ciktiAd(o)} – ${B.yil}`, govde), 400);
    toast('Word dosyası indirildi. Açılan e-postaya dosyayı ekleyip gönderin.');
  },
  yedekAl() {
    Cikti.indir(new Blob([Store.disaAktar()], { type: 'application/json' }), `bep-yedek-${bugun()}.json`);
    D().ayarlar.sonYedek = Date.now(); kaydet(); render();
  },
  yedekYukle() {
    if (!confirm('Yedek yüklenince bu cihazdaki mevcut kayıtların yerini alacak. Devam edilsin mi?')) return;
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
    i.onchange = async () => {
      try { Store.iceAktar(await i.files[0].text()); toast('Yedek yüklendi.'); render(); }
      catch (e) { toast('Yedek okunamadı: ' + e.message); }
    };
    i.click();
  },
  hepsiniSil() {
    if (!confirm('Bu cihazdaki TÜM öğrenci, BEP, plan ve evrak kayıtları silinecek. Geri alınamaz. Önce yedek almanız önerilir. Devam edilsin mi?')) return;
    Store.sifirla(); render(); toast('Tüm veriler silindi.');
  }
};

// ---------- Olaylar ----------
document.addEventListener('input', e => {
  const el = e.target, kap = el.closest('[data-ctx]'); if (!kap) return;
  const ctx = kap.dataset.ctx, obj = nesne(ctx); if (!obj) return;
  if (el.dataset.kaba) { obj.kaba = obj.kaba || {}; obj.kaba[el.dataset.kaba] = el.value; }
  else if (el.dataset.f) {
    const v = el.type === 'checkbox' ? el.checked : el.dataset.t === 'lines' ? el.value.split('\n') : el.value;
    yaz(obj, el.dataset.f, v);
    if (ctx.startsWith('alan') && el.dataset.f === 'ders') {
      const s = ders(v)?.duzeyler || [], sinif = ogr(bep(ctx.split(':')[1])?.ogrenciId)?.sinif;
      if (!s.includes(obj.duzey)) obj.duzey = s.includes(sinif) ? sinif : (s[0] || '-');
    }
  } else return;
  kokDokun(ctx);
  kaydet();
});
document.addEventListener('change', e => { if (e.target.dataset.r) render(); });
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  e.preventDefault(); eylem[el.dataset.a]?.(el.dataset, el);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset.enter) { e.preventDefault(); e.target.nextElementSibling?.click(); }
});

function rota() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  if (App.sayfalar[p[0]]) return App.sayfalar[p[0]](p);
  switch (p[0]) {
    case 'ogrenci': return ogrenciSayfa(p[1]);
    case 'bep': return bepSayfa(p[1], +p[2] || 1);
    case 'ayarlar': return ayarSayfa();
    case 'ogrenciler': return ogrencilerSayfa(p[1]);
    default: return ogrencilerSayfa();
  }
}
// Menü: Ana sayfa · Hazırla · Evraklarım · Öğrenciler · Ayarlar. Düzenleyici sayfalar ait oldukları bölümü işaretler.
const MENU = { '': '', hazirla: 'hazirla', planlar: 'hazirla', evrak: 'hazirla', evraklarim: 'evraklarim', talepler: 'evraklarim',
  yillik: 'evraklarim', dersplani: 'evraklarim', ev: 'evraklarim', ogrenciler: 'ogrenciler', ogrenci: 'ogrenciler', bep: 'ogrenciler',
  sinif: 'ogrenciler', ayarlar: 'ayarlar' };
function render() {
  // Modüller (hazirla.js, ana-sayfa.js …) sayfalarını yükleme sırasında kaydeder; hepsi yüklenmeden çizme
  if (document.readyState === 'loading') return;
  $app.innerHTML = rota();
  const bolum = location.hash.replace(/^#\/?/, '').split('/')[0];
  const menu = MENU[bolum] ?? '';
  document.querySelectorAll('[data-nav]').forEach(a => {
    const on = a.dataset.nav === menu;
    a.classList.toggle('on', on);
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
}

// Modüllerin kullandığı ortak arayüz (js/planlar.js, js/yillik-plan.js, js/ders-plani.js)
window.App = { h, fld, toast, kaydet, D, render, tarih, bugun, gun, egitimYili, ogr, tamAd, ciktiAd, dersAdi, yok,
  eylem, ekNesne, ekKok, sayfalar: {}, ayarEkleri: [], belgeKaynaklari, belgeler, yedekUyarisi, ramDurum,
  get K() { return K; } };
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

(async function basla() {
  Store.yukle();
  try { K = await (await fetch('data/kazanimlar.json', { cache: 'no-cache' })).json(); }
  catch (e) { toast('Kazanım bankası yüklenemedi. Uygulamayı bir sunucu üzerinden açın.'); }
  if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
  render();
  document.getElementById('surum').textContent = 'v' + (self.SURUM || '');
  if ('serviceWorker' in navigator) {
    // İlk kurulumda da controllerchange tetiklenir; bandı yalnızca daha önce bir sürüm çalışıyorsa göster
    const oncekiVar = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (oncekiVar) document.getElementById('guncelleme').hidden = false;
    });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  document.getElementById('yenile').addEventListener('click', () => location.reload());
})();
})();
