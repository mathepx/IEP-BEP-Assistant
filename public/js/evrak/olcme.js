// Ölçme araçları: dereceli puanlama anahtarı (analitik ya da bütüncül) ve kontrol listesi.
// Ölçütler TYMM çerçeve planındaki bir öğrenme çıktısının süreç bileşenlerinden ya da hazır şablonlardan gelir.
// Rubrik: ağırlıklı ölçütler, 100'lük puana dönüşüm, ayrıntılı/kısa betimleme, öz değerlendirme sütunu,
// öğretmen geri bildirimi ve sınıf listesiyle puanlama çizelgesi. Ölçütler rubrikte dizi ({metin, agirlik}),
// kontrol listesinde satır metni olarak tutulur.
(() => {
'use strict';
const { h, fld, D, render, kaydet, toast } = App;

const HAZIR = {
  'Ödev': ['Ödevi zamanında teslim eder.', 'Ödevin yönergesine uyar.', 'Bilgileri doğru ve eksiksiz yazar.', 'Kaynak kullanır ve belirtir.', 'Düzenli ve okunaklı sunar.'],
  'Proje': ['Proje konusunu ve amacını açıkça belirler.', 'Çalışma takvimi hazırlar ve uyar.', 'Farklı kaynaklardan bilgi toplar.',
    'Toplanan bilgileri düzenler ve yorumlar.', 'Özgün bir ürün ortaya koyar.', 'Projeyi etkili biçimde sunar.'],
  'Sunum': ['Konuyu açık ve anlaşılır anlatır.', 'Görsel materyalleri etkili kullanır.', 'Sesini ve beden dilini uygun kullanır.',
    'Süreyi etkili kullanır.', 'Soruları doğru yanıtlar.'],
  'Performans görevi': ['Görevin amacını belirler.', 'Uygun yöntem ve araçları seçer.', 'Süreci planlı yürütür.',
    'Ürünü ölçütlere uygun hazırlar.', 'Sürecini ve ürününü değerlendirir.'],
  'Grup çalışması': ['Grup içinde görevini yerine getirir.', 'Arkadaşlarının fikirlerini dinler.', 'Fikirlerini saygılı biçimde ifade eder.', 'Ortak karara katkı sağlar.'],
  'Okuma (sesli okuma)': ['Kelimeleri doğru okur.', 'Uygun hızda ve akıcı okur.', 'Noktalama işaretlerine uygun tonlama yapar.', 'Okuduğunu anlatır.'],
  'Yazılı anlatım': ['Konuya uygun başlık seçer.', 'Giriş, gelişme ve sonuç bölümlerini oluşturur.', 'Yazım ve noktalama kurallarına uyar.', 'Kelimeleri yerinde kullanır.', 'Okunaklı ve düzenli yazar.']
};
const DUZEY_HAZIR = {
  '4': [['Çok iyi', '4'], ['İyi', '3'], ['Geliştirilmeli', '2'], ['Başlangıç', '1']],
  '3': [['Yeterli', '3'], ['Kısmen yeterli', '2'], ['Geliştirilmeli', '1']],
  '5': [['Örnek düzeyde', '5'], ['Çok iyi', '4'], ['İyi', '3'], ['Geliştirilmeli', '2'], ['Başlangıç', '1']]
};

// Betimlemeler: en yüksek düzeyden en düşüğe. Düzey sayısına göre ölçeklenir; öğretmen hücre hücre değiştirebilir.
const AYRINTILI = [
  'Bağımsız olarak, eksiksiz ve doğru yapar; ne yaptığını açıklayabilir ve farklı durumlara uygular.',
  'Büyük ölçüde doğru yapar; küçük eksiklerini kısa bir yönlendirmeyle fark edip düzeltir.',
  'Öğretmen ya da akran desteğiyle kısmen yapar; benzer hatalar tekrarlanır.',
  'Destekle de yapmakta zorlanır; ön koşul becerilerde desteğe ihtiyaç duyar.'
];
const KISA = ['Bağımsız ve eksiksiz yapar.', 'Küçük eksiklerle yapar.', 'Destekle kısmen yapar.', 'Destekle de yapmakta zorlanır.'];
const BUTUNCUL = [
  'Ölçütlerin tamamını bağımsız ve doğru biçimde karşılar; ürünü özenli, özgün ve eksiksizdir.',
  'Ölçütlerin büyük bölümünü karşılar; küçük eksikler ürünün bütününü etkilemez.',
  'Ölçütlerin bir kısmını destekle karşılar; ürünün önemli bölümleri eksik ya da hatalıdır.',
  'Ölçütlerin çoğunu destekle de karşılayamaz; ürün başlangıç düzeyindedir.'
];
const olcekle = (dizi, j, n) => dizi[Math.min(dizi.length - 1, Math.round(j * (dizi.length - 1) / Math.max(1, n - 1)))];
const betim = (v, j) => olcekle(v.betimStili === 'kisa' ? KISA : AYRINTILI, j, v.duzeyler.length);

// Ölçütler: rubrikte [{metin, agirlik}], eski kayıtlarda/kontrol listesinde satır metni
const olcutler = v => Array.isArray(v.olcutler) ? v.olcutler.filter(o => (o.metin || '').trim())
  : App.satirlar(v.olcutler).map(metin => ({ metin, agirlik: '1' }));
const agirlik = o => Math.max(0, parseFloat(String(o.agirlik).replace(',', '.')) || 0) || 1;
const agirlikliMi = v => olcutler(v).some(o => agirlik(o) !== 1);
const enYuksek = v => Math.max(0, ...v.duzeyler.map(d => +d.puan || 0));
const toplamEnYuksek = v => olcutler(v).reduce((s, o) => s + agirlik(o) * enYuksek(v), 0);
const sayi = x => Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ',');

// Çerçeve plan ders/çıktı seçimi (iki aşamalı: ders seçilince çıktılar yüklenir)
document.addEventListener('change', async e => {
  if (e.target.id !== 'olDers') return;
  const s = document.getElementById('olCikti');
  if (!e.target.value) { s.innerHTML = '<option value="">Önce ders seçin</option>'; return; }
  const p = await Cerceve.plan(e.target.value);
  s.innerHTML = Object.entries(p.ciktilar).map(([k, m]) => `<option value="${h(k)}">${h(k)} ${h(m.slice(0, 80))}</option>`).join('');
});

function kaynakKarti(e) {
  return `<div class="card"><h2>Ölçütleri getir</h2>
    <div class="toplu">
      <label class="f">Ders ve sınıf<select id="olDers"><option value="">Seçin</option>${App.planSecenekleri()}</select></label>
      <label class="f" style="flex:2">Öğrenme çıktısı<select id="olCikti"><option value="">Önce ders seçin</option></select></label>
      <button class="btn" data-a="olcutCikti" data-id="${e.id}">Süreç bileşenlerini ölçüt yap</button>
    </div>
    <div class="toplu" style="margin-top:10px">
      <label class="f">ya da hazır şablon<select id="olHazir">${Object.keys(HAZIR).map(k => `<option>${h(k)}</option>`).join('')}</select></label>
      <button class="btn" data-a="olcutHazir" data-id="${e.id}">Hazır ölçütleri getir</button>
    </div>
    <p class="muted small">Getirilen ölçütler mevcut listenin yerine geçer.</p></div>`;
}

const bilgiAlanlari = v => `${fld('Ders', 'ders', v.ders)}${fld('Sınıf / şube', 'sinif', v.sinif)}
  ${fld('Görev / konu', 'konu', v.konu, { full: 1, ph: 'Örn. Sayılarla günlük yaşam afişi' })}`;
const bilgiTablosu = (v, ekSatir = '') => `<table>
  <tr><th style="width:18%">Ders</th><td>${h(v.ders)}</td><th style="width:18%">Sınıf / şube</th><td>${h(v.sinif)}</td></tr>
  ${v.konu ? `<tr><th>Görev / konu</th><td colspan="3">${h(v.konu)}</td></tr>` : ''}
  ${v.cikti ? `<tr><th>Öğrenme çıktısı</th><td colspan="3">${h(v.cikti)}</td></tr>` : ''}${ekSatir}</table>`;

// ---------- Dereceli puanlama anahtarı ----------
function rubrikDuzenle(e) {
  const v = e.veri, O = Array.isArray(v.olcutler) ? v.olcutler : olcutler(v), n = v.duzeyler.length, analitik = v.tur !== 'butuncul';
  return `${kaynakKarti(e)}
  <div class="card" data-ctx="ev:${e.id}"><h2>Bilgiler ve biçim</h2><div class="form">
    ${bilgiAlanlari(v)}
    ${fld('Rubrik türü', 'tur', v.tur, { sel: [['analitik', 'Analitik: her ölçüt ayrı puanlanır'], ['butuncul', 'Bütüncül: ürün tek düzeyle puanlanır']], r: 1 })}
    ${fld('Betimlemeler', 'betimStili', v.betimStili, { sel: [['ayrintili', 'Ayrıntılı'], ['kisa', 'Kısa']], r: 1 })}
    <div class="full row" style="gap:8px 22px">
      <label class="check"><input type="checkbox" data-f="yuzluk" data-r="1"${v.yuzluk ? ' checked' : ''}> 100'lük puana dönüştür</label>
      <label class="check"><input type="checkbox" data-f="ozDeg" data-r="1"${v.ozDeg ? ' checked' : ''}> Öz değerlendirme sütunu</label>
      <label class="check"><input type="checkbox" data-f="geribildirim" data-r="1"${v.geribildirim ? ' checked' : ''}> Öğretmen geri bildirim alanı</label>
    </div>
    <label class="f full">Sınıf puanlama çizelgesi (isteğe bağlı)<select data-f="sinifId" data-r="1"><option value="">Ekleme</option>${App.sinifSecenekleri(v.sinifId).replace('<option value="">Sınıf seçin</option>', '')}</select></label>
  </div></div>
  <div class="card" data-ctx="ev:${e.id}"><div class="row between"><h2>Ölçütler</h2>
    <button class="btn sm" data-a="olcutEkle" data-id="${e.id}">Ölçüt ekle</button></div>
    ${analitik ? '<p class="muted small">Ağırlık, ölçütün puan katsayısıdır (ör. 2 yazılan ölçüt iki kat puan getirir).</p>' : ''}
    ${O.map((o, i) => `<div class="olcut-satir"><span class="no">${i + 1}.</span>
      <input data-f="olcutler.${i}.metin" value="${h(o.metin)}" aria-label="${i + 1}. ölçüt">
      ${analitik ? `<input type="number" min="0.5" step="0.5" data-f="olcutler.${i}.agirlik" data-r="1" value="${h(o.agirlik)}" aria-label="${i + 1}. ölçüt ağırlığı" title="Ağırlık">` : '<span></span>'}
      <button class="btn sm ghost danger" data-a="olcutSil" data-id="${e.id}" data-i="${i}" aria-label="${i + 1}. ölçütü sil">Sil</button></div>`).join('') || '<p class="muted">Ölçüt yok; yukarıdan getirin ya da ekleyin.</p>'}
  </div>
  <div class="card" data-ctx="ev:${e.id}"><div class="row between"><h2>Düzeyler ve betimlemeler</h2>
    <div class="row"><label class="f" style="flex-direction:row;align-items:center;gap:8px">Hazır<select id="duzeyHazir" style="width:auto">${Object.keys(DUZEY_HAZIR).map(k => `<option value="${k}"${+k === n ? ' selected' : ''}>${k} düzey</option>`).join('')}</select></label>
      <button class="btn sm" data-a="duzeyUygula" data-id="${e.id}">Uygula</button></div></div>
    <div class="toplu">${v.duzeyler.map((d, j) => fld(`${j + 1}. düzey`, `duzeyler.${j}.ad`, d.ad, { r: 1 }) + fld('Puan', `duzeyler.${j}.puan`, d.puan, { type: 'number', r: 1 })).join('')}</div>
    <p class="muted small">Boş bırakılan hücrelerde gri görünen varsayılan betimleme kullanılır.</p>
    <div class="tablo"><table class="t rubrik">
      ${analitik ? `<tr><th>Ölçüt</th>${v.duzeyler.map(d => `<th>${h(d.ad)} (${h(d.puan)})</th>`).join('')}</tr>
        ${O.map((o, i) => `<tr><td><b>${i + 1}.</b> ${h(o.metin)}</td>${v.duzeyler.map((d, j) =>
          `<td><textarea rows="3" data-f="hucre.h${i}_${j}" placeholder="${h(betim(v, j))}">${h(v.hucre?.[`h${i}_${j}`] || '')}</textarea></td>`).join('')}</tr>`).join('')}`
      : `<tr><th>Düzey</th><th>Betimleme</th></tr>${v.duzeyler.map((d, j) => `<tr><td><b>${h(d.ad)}</b> (${h(d.puan)})</td>
          <td><textarea rows="2" data-f="hucre.b${j}" placeholder="${h(olcekle(BUTUNCUL, j, n))}">${h(v.hucre?.[`b${j}`] || '')}</textarea></td></tr>`).join('')}`}
    </table></div></div>`;
}

function rubrikBelge(e) {
  const v = e.veri, O = olcutler(v), n = v.duzeyler.length, analitik = v.tur !== 'butuncul', A = agirlikliMi(v);
  const max = analitik ? toplamEnYuksek(v) : enYuksek(v);
  const ogrenci = '<tr><th>Öğrencinin adı soyadı</th><td colspan="3"></td></tr>';
  const puanSatiri = `<p><b>Toplam puan:</b> ……… / ${sayi(max)}${v.yuzluk ? ` &nbsp;&nbsp; <b>100'lük puan:</b> ……… <span class="kucuk">(Toplam ÷ ${sayi(max)} × 100)</span>` : ''}</p>`;
  const tablo = analitik ? `<table>
      <tr><th style="width:22%">Ölçütler</th>${A ? '<th class="orta" style="width:6%">Ağırlık</th>' : ''}${v.duzeyler.map(d => `<th class="orta">${h(d.ad)}<br>(${h(d.puan)} puan)</th>`).join('')}${v.ozDeg ? '<th class="orta" style="width:7%">Öz değ.</th>' : ''}<th class="orta" style="width:7%">Puan</th></tr>
      ${O.map((o, i) => `<tr><td><b>${i + 1}.</b> ${h(o.metin)}</td>${A ? `<td class="orta">×${sayi(agirlik(o))}</td>` : ''}${v.duzeyler.map((d, j) => `<td>${h(v.hucre?.[`h${i}_${j}`] || betim(v, j))}</td>`).join('')}${v.ozDeg ? '<td></td>' : ''}<td></td></tr>`).join('')}
      <tr><th colspan="${n + 1 + (A ? 1 : 0) + (v.ozDeg ? 1 : 0)}" style="text-align:right">Toplam (en yüksek ${sayi(max)} puan)</th><td></td></tr></table>`
    : `<p><b>Değerlendirilen ölçütler:</b> ${O.map((o, i) => `${i + 1}) ${h(o.metin)}`).join(' ')}</p>
      <table><tr><th style="width:18%">Düzey</th><th>Betimleme</th><th class="orta" style="width:10%">Puan</th><th class="orta" style="width:10%">İşaret</th></tr>
      ${v.duzeyler.map((d, j) => `<tr><td><b>${h(d.ad)}</b></td><td>${h(v.hucre?.[`b${j}`] || olcekle(BUTUNCUL, j, n))}</td><td class="orta">${h(d.puan)}</td><td></td></tr>`).join('')}</table>`;
  const S = v.sinifId ? App.sinifOgrencileri(D().siniflar.find(s => s.id === v.sinifId)) : [];
  const cizelge = S.length ? `<h3>PUANLAMA ÇİZELGESİ</h3>
    <table class="yogun"><tr><th>No</th><th>Adı soyadı</th>${analitik ? O.map((_, i) => `<th class="orta">Ö${i + 1}${A ? ` (×${sayi(agirlik(O[i]))})` : ''}</th>`).join('') : ''}<th class="orta">Toplam</th>${v.yuzluk ? '<th class="orta">100\'lük</th>' : ''}</tr>
      ${S.map(s => `<tr><td>${h(s.no)}</td><td>${h(s.ad)}</td>${analitik ? O.map(() => '<td></td>').join('') : ''}<td></td>${v.yuzluk ? '<td></td>' : ''}</tr>`).join('')}</table>` : '';
  return `<h2>${analitik ? 'ANALİTİK' : 'BÜTÜNCÜL'} DERECELİ PUANLAMA ANAHTARI</h2>${bilgiTablosu(v, ogrenci)}
    ${tablo}${puanSatiri}
    ${v.geribildirim ? '<table><tr><th>Öğretmen görüşü ve geri bildirim</th></tr><tr><td style="height:60pt"></td></tr></table>' : ''}
    <p class="kucuk">Değerlendiren: ……………………… &nbsp;&nbsp; Tarih: …/…/20…</p>${cizelge}`;
}

App.sablonEkle({
  id: 'rubrik', ad: 'Dereceli puanlama anahtarı (rubrik)', kategori: 'Ölçme ve değerlendirme',
  aciklama: 'Analitik ya da bütüncül; ağırlıklı ölçütler, 100\'lük puan, öz değerlendirme ve sınıf puanlama çizelgesi.',
  yeni: () => ({ ders: '', sinif: '', konu: '', cikti: '', tur: 'analitik', betimStili: 'ayrintili', yuzluk: true, ozDeg: false, geribildirim: true,
    sinifId: '', olcutler: HAZIR['Performans görevi'].map(metin => ({ metin, agirlik: '1' })),
    duzeyler: DUZEY_HAZIR['4'].map(([ad, puan]) => ({ ad, puan })), hucre: {} }),
  yatay: e => e.veri.tur !== 'butuncul' && e.veri.duzeyler.length > 3,
  duzenle: rubrikDuzenle,
  belge: rubrikBelge
});

// ---------- Kontrol listesi ----------
App.sablonEkle({
  id: 'kontrol', ad: 'Kontrol listesi', kategori: 'Ölçme ve değerlendirme',
  aciklama: 'Ödev, proje veya öğrenme çıktısı için Evet/Hayır listesi; tek öğrenci ya da tüm sınıf.',
  yeni: () => ({ ders: '', sinif: '', konu: '', cikti: '', olcutler: HAZIR['Ödev'].join('\n'), bicim: 'tek', sinifId: '', secenekler: 'Evet, Hayır' }),
  yatay: e => e.veri.bicim === 'sinif' && App.satirlar(e.veri.olcutler).length > 6,
  duzenle(e) {
    const v = e.veri;
    return `${kaynakKarti(e)}
    <div class="card" data-ctx="ev:${e.id}"><h2>Bilgiler ve ölçütler</h2><div class="form">
      ${bilgiAlanlari(v)}
      ${fld('Biçim', 'bicim', v.bicim, { sel: [['tek', 'Tek öğrenci (Evet / Hayır sütunları)'], ['sinif', 'Tüm sınıf (öğrenciler × ölçütler)']], r: 1 })}
      ${v.bicim === 'sinif' ? `<label class="f">Sınıf listesi<select data-f="sinifId" data-r="1">${App.sinifSecenekleri(v.sinifId)}</select></label>`
        : fld('Seçenekler (virgülle)', 'secenekler', v.secenekler, { ph: 'Evet, Hayır' })}
      ${v.bicim === 'sinif' && !D().siniflar.length ? '<p class="muted small full">Önce <a href="#/ogrenciler/siniflar">Öğrenciler → Sınıf listeleri</a> bölümünden bir sınıf ekleyin.</p>' : ''}
      ${fld('Ölçütler (her satıra bir ölçüt)', 'olcutler', v.olcutler, { ta: 1, full: 1, rows: 7 })}
    </div></div>`;
  },
  belge(e) {
    const v = e.veri, O = App.satirlar(v.olcutler);
    if (v.bicim === 'sinif') {
      const S = App.sinifOgrencileri(D().siniflar.find(s => s.id === v.sinifId));
      return `<h2>KONTROL LİSTESİ</h2>${bilgiTablosu(v)}
      <table class="yogun"><tr><th>No</th><th>Adı soyadı</th>${O.map((_, i) => `<th class="orta">Ö${i + 1}</th>`).join('')}</tr>
        ${(S.length ? S : Array.from({ length: 10 }, () => ({ no: '', ad: '' }))).map(s => `<tr><td>${h(s.no)}</td><td>${h(s.ad)}</td>${O.map(() => '<td></td>').join('')}</tr>`).join('')}</table>
      <p class="kucuk"><b>Ölçütler:</b> ${O.map((o, i) => `Ö${i + 1}: ${h(o)}`).join('; ')}</p>`;
    }
    const sec = (v.secenekler || 'Evet, Hayır').split(',').map(s => s.trim()).filter(Boolean);
    return `<h2>KONTROL LİSTESİ</h2>${bilgiTablosu(v, '<tr><th>Öğrencinin adı soyadı</th><td colspan="3"></td></tr>')}
    <table><tr><th style="width:6%">No</th><th>Ölçütler</th>${sec.map(s => `<th class="orta" style="width:12%">${h(s)}</th>`).join('')}</tr>
      ${O.map((o, i) => `<tr><td>${i + 1}</td><td>${h(o)}</td>${sec.map(() => '<td></td>').join('')}</tr>`).join('')}</table>
    <p class="kucuk">Değerlendiren: ……………………… &nbsp;&nbsp; Tarih: …/…/20…</p>`;
  }
});

// ---------- Eylemler ----------
const evrak = id => D().evraklar.find(x => x.id === id);
const guncelle = e => { e.guncelleme = Date.now(); kaydet(); render(); };
// Ölçüt listesini evrak türüne göre yazar (rubrik: dizi, kontrol listesi: satır metni)
const olcutYaz = (e, liste) => { e.veri.olcutler = e.sablon === 'rubrik' ? liste.map(metin => ({ metin, agirlik: '1' })) : liste.join('\n'); };
Object.assign(App.eylem, {
  async olcutCikti({ id }) {
    const dosya = document.getElementById('olDers').value, kod = document.getElementById('olCikti').value;
    if (!dosya || !kod) return toast('Ders ve öğrenme çıktısı seçin.');
    const p = await Cerceve.plan(dosya), e = evrak(id);
    const maddeler = (p.surec[kod] || []).filter((m, i, a) => a.findIndex(x => x.split(')')[0] === m.split(')')[0]) === i)
      .map(m => m.replace(/^[a-zçğıöşü]\)\s*/, ''));
    if (!maddeler.length) return toast('Bu öğrenme çıktısında süreç bileşeni yok; ölçütleri elle yazın.');
    olcutYaz(e, maddeler);
    Object.assign(e.veri, { cikti: `${kod} ${p.ciktilar[kod]}`, hucre: {} });
    if (!e.veri.ders) e.veri.ders = p.dersAd;
    if (!e.veri.sinif) e.veri.sinif = `${p.sinif}. sınıf`;
    guncelle(e); toast(`${maddeler.length} ölçüt getirildi.`);
  },
  olcutHazir({ id }) {
    const e = evrak(id), k = document.getElementById('olHazir').value;
    olcutYaz(e, HAZIR[k]);
    Object.assign(e.veri, { cikti: '', hucre: {} });
    if (!e.veri.konu) e.veri.konu = k;
    guncelle(e);
  },
  olcutEkle({ id }) {
    const e = evrak(id);
    if (!Array.isArray(e.veri.olcutler)) e.veri.olcutler = olcutler(e.veri);
    e.veri.olcutler.push({ metin: '', agirlik: '1' }); guncelle(e);
    document.querySelector(`[data-f="olcutler.${e.veri.olcutler.length - 1}.metin"]`)?.focus();
  },
  olcutSil({ id, i }) {
    const e = evrak(id), v = e.veri;
    if (!Array.isArray(v.olcutler)) v.olcutler = olcutler(v);
    v.olcutler.splice(+i, 1);
    // silinen satırın betimlemelerini at, sonrakileri bir yukarı kaydır
    const yeni = {};
    Object.entries(v.hucre || {}).forEach(([k, m]) => {
      const r = /^h(\d+)_(\d+)$/.exec(k);
      if (!r) { yeni[k] = m; return; }
      if (+r[1] < +i) yeni[k] = m; else if (+r[1] > +i) yeni[`h${+r[1] - 1}_${r[2]}`] = m;
    });
    v.hucre = yeni; guncelle(e);
  },
  duzeyUygula({ id }) {
    const e = evrak(id), k = document.getElementById('duzeyHazir').value;
    if (Object.keys(e.veri.hucre || {}).length && !confirm('Düzey sayısı değişince elle yazdığınız betimlemeler silinecek. Devam edilsin mi?')) return;
    e.veri.duzeyler = DUZEY_HAZIR[k].map(([ad, puan]) => ({ ad, puan })); e.veri.hucre = {}; guncelle(e);
  }
});
})();
