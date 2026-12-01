// Ders planı: çerçeve plan haftasından (veya yıllık plandaki bir haftadan) taslak ders planı üretir;
// hazırlık/uygulama/kapanış taslağını süreç bileşenlerinden kurar, kaynaştırma öğrencisinin BEP amaçlarını
// ve uyarlamalarını plana bağlar. Bağlam tipleri: dp:<id>, dpb:<id>:<öğrenci sırası>.
(() => {
'use strict';
const { h, fld, toast, kaydet, D, render, tarih, tamAd, ciktiAd } = App;

const UYARLAMALAR = ['Ek süre verilir', 'Görev kısaltılır / bölünür', 'Görsel destek kullanılır', 'Somut materyal kullanılır',
  'Ön sıraya oturtulur', 'Akran desteği sağlanır', 'Yönerge kısa ve bireysel verilir', 'Büyük puntolu materyal',
  'Sözlü değerlendirme yapılır', 'Sık geri bildirim ve pekiştirme'];
const dp = id => D().dersPlanlari.find(p => p.id === id);

App.ekNesne.dp = a => dp(a);
App.ekNesne.dpb = (a, b) => dp(a)?.bep[+b];
App.ekKok.dp = App.ekKok.dpb = a => dp(a);

const madde = s => s.replace(/^[a-zçğıöşü]\)\s*/, '');
const satirlar = s => h(s).replace(/\n/g, '<br>');

// Haftanın öğrenme çıktılarından düzenlenebilir taslak üretir.
function yeniPlan(kaynak, w, fark) {
  const A = D().ayarlar;
  return {
    id: Store.id(), ders: kaynak.ders, dersAd: kaynak.dersAd, sinif: kaynak.sinif, sube: kaynak.sube || '',
    yil: kaynak.yil, okul: kaynak.okul || A.okul, ogretmen: kaynak.ogretmen || A.adSoyad, mudur: kaynak.mudur || '',
    haftaNo: w.no, tarih: w.tarih, sure: w.saat ? `${w.saat} ders saati` : '', tema: w.tema, konu: w.konu,
    ciktilar: JSON.parse(JSON.stringify(w.ciktilar)), kavramlar: '', materyaller: '',
    hazirlik: `Öğrencilerin "${w.konu || w.tema}" ile ilgili ön bilgileri sorularla yoklanır; günlük yaşamdan bir örnekle derse ilgi çekilir. Dersin öğrenme çıktıları öğrencilerle paylaşılır.`,
    uygulama: w.ciktilar.map(o => `${o.kod} ${o.metin}\n` +
      (o.surec.length ? o.surec.map(s => '• ' + madde(s)).join('\n') : '• (Etkinliği yazınız)')).join('\n\n'),
    kapanis: 'Öğrenciler dersin ana fikirlerini kendi cümleleriyle özetler. Çıkış kartıyla öğrenme düzeyleri kontrol edilir; bir sonraki derse hazırlık için kısa bir görev verilir.',
    olcme: w.olcme, fark: fark || '', pab: [w.sdb, w.deger, w.okur].filter(Boolean).join(' / '), gun: w.gun,
    bep: [], olusturma: Date.now(), guncelleme: Date.now()
  };
}

// Öğrencinin en güncel BEP'inden bu derse ait uzun dönemli amaçlar (ders eşleşmezse tüm amaçlar)
function bepAmaclari(ogrenciId, ders) {
  const b = D().bepler.filter(x => x.ogrenciId === ogrenciId).sort((x, y) => y.guncelleme - x.guncelleme)[0];
  if (!b) return [];
  const alanlar = b.alanlar.filter(a => a.ders === ders);
  return (alanlar.length ? alanlar : b.alanlar).flatMap(a => a.amaclar.map(m => m.metin)).filter(Boolean);
}

function bepTablosu(p, no) {
  return p.bep.length ? `<h3>${no}. Kaynaştırma Öğrencilerine Yönelik Uyarlamalar</h3>
    <table><tr><th style="width:16%">Öğrenci</th><th>Bu derste çalışılacak BEP amaçları</th><th>Uyarlamalar</th><th style="width:20%">Not</th></tr>
    ${p.bep.map(b => { const o = App.ogr(b.ogrenciId); return `<tr><td>${h(o ? ciktiAd(o) : 'Silinmiş öğrenci')}</td>
      <td>${b.udalar.length ? `<ul>${b.udalar.map(u => `<li>${h(u)}</li>`).join('')}</ul>` : '—'}</td>
      <td>${h(b.uyarlamalar.join(', ')) || '—'}</td><td>${satirlar(b.not)}</td></tr>`; }).join('')}</table>` : '';
}
// Okul temelli planlama modülü (js/okul-temelli.js) aynı altyapıyı kullanır
App.dp = { bepTablosu, satirlar };
const belgeSec = p => p.tur === 'otp' ? App.otp.belge(p) : belge(p);

function belge(p) {
  const satir =(b, d) => d ? `<tr><th style="width:24%">${b}</th><td colspan="3">${satirlar(d)}</td></tr>` : '';
  return `<h2>DERS PLANI</h2><p class="alt">${h(p.okul)}<br>${h(p.yil)} Eğitim Öğretim Yılı</p>
  <h3>1. Genel Bilgiler</h3>
  <table>
    <tr><th style="width:24%">Ders</th><td>${h(p.dersAd)}</td><th>Sınıf / Şube</th><td>${h(p.sinif)}. sınıf ${h(p.sube)}</td></tr>
    <tr><th>Hafta / Tarih</th><td>${p.haftaNo ? p.haftaNo + '. hafta · ' : ''}${h(p.tarih)}</td><th>Süre</th><td>${h(p.sure)}</td></tr>
    ${satir('Ünite / Tema', p.tema)}${satir('Konu / İçerik Çerçevesi', p.konu)}${satir('Kavramlar', p.kavramlar)}
  </table>
  <h3>2. Öğrenme Çıktıları ve Süreç Bileşenleri</h3>${App.ciktiHtml(p.ciktilar)}
  <h3>3. Öğrenme-Öğretme Uygulamaları</h3>
  <table>${satir('Araç-gereç ve materyaller', p.materyaller)}${satir('Hazırlık', p.hazirlik)}${satir('Uygulama', p.uygulama)}${satir('Kapanış', p.kapanis)}</table>
  <h3>4. Ölçme ve Değerlendirme</h3><p>${satirlar(p.olcme) || '—'}</p>
  <h3>5. Farklılaştırma</h3><p>${satirlar(p.fark) || '—'}</p>
  ${p.pab || p.gun ? `<h3>6. Programlar Arası Bileşenler</h3><table>${satir('Sosyal-duygusal beceriler / değerler / okuryazarlık', p.pab)}${satir('Belirli gün ve haftalar', p.gun)}</table>` : ''}
  ${bepTablosu(p, p.pab || p.gun ? 7 : 6)}
  <table class="imzalar" data-pdfmake='{"layout":"noBorders"}'><tr><td><br><br>${h(p.ogretmen)}<br>Ders Öğretmeni</td>
    <td>UYGUNDUR<br>${tarih('')}<br><br>${h(p.mudur)}<br>Okul Müdürü</td></tr></table>`;
}

function sayfa([, id]) {
  const p = dp(id); if (!p) return App.yok();
  const ekli = p.bep.map(b => b.ogrenciId);
  const adaylar = D().ogrenciler.filter(o => !ekli.includes(o.id));
  const otp = p.tur === 'otp';
  return `
  <a href="#/evraklarim" class="geri">← Evraklarım</a>
  <section class="hero">
    <div><h1>${otp ? 'Okul temelli planlama' : 'Ders planı'} · ${h(p.dersAd)} ${h(p.sinif)}. sınıf</h1>
      <p class="muted">${p.haftaNo ? p.haftaNo + '. hafta · ' : ''}${h(p.tarih)} · Taslak metinler süreç bileşenlerinden üretildi; düzenleyebilirsiniz.</p></div>
    <div class="row">
      <button class="btn primary" data-a="dpCikti" data-id="${id}" data-t="yazdir">Yazdır / PDF</button>
      <button class="btn" data-a="dpCikti" data-id="${id}" data-t="word">Word indir</button>
      <button class="btn" data-a="belgeGonder" data-k="dp:${id}">E-postama gönder (PDF)</button>
      <button class="btn" data-a="dpEposta" data-id="${id}">İdareye e-posta</button>
    </div>
  </section>
  <div class="card" data-ctx="dp:${id}"><h2>Genel bilgiler</h2>
    <div class="form">
      ${fld('Okul', 'okul', p.okul)}${fld('Şube', 'sube', p.sube, { ph: 'Örn. A' })}
      ${fld('Tarih', 'tarih', p.tarih)}${fld('Süre', 'sure', p.sure, { ph: 'Örn. 2 ders saati (40+40)' })}
      ${otp ? fld('Etkinlik adı', 'konu', p.konu, { ph: 'Örn. Mahallemizdeki sayılar gezisi' }) + fld('Zümre öğretmenler kurulu kararı', 'zumreKarari', p.zumreKarari, { ph: 'Örn. 15.09.2026 tarih, 3 no.lu karar' })
        : fld('Ünite / tema', 'tema', p.tema) + fld('Konu / içerik çerçevesi', 'konu', p.konu)}
      ${fld('Kavramlar', 'kavramlar', p.kavramlar, { ph: 'Örn. sıra sayısı, önce, sonra' })}${fld('Araç-gereç ve materyaller', 'materyaller', p.materyaller, { ph: 'Örn. sayı kartları, akıllı tahta' })}
      ${fld('Ders öğretmeni', 'ogretmen', p.ogretmen)}${fld('Okul müdürü', 'mudur', p.mudur)}
    </div>
  </div>
  ${otp ? App.otp.kart(p) : ''}
  <div class="card"><h2>${otp ? 'İlişkili öğrenme çıktıları' : 'Öğrenme çıktıları ve süreç bileşenleri'}</h2>
    ${otp ? '<p class="muted small">Önceki okul temelli planlamadan bu haftaya kadar işlenen çıktılar. Etkinlikle ilişkilendirmeyeceklerinizi çıkarın.</p>' : ''}
    ${p.ciktilar.length ? p.ciktilar.map((o, j) => `<div class="kz"><div>${App.ciktiHtml([o])}</div>
      <button class="btn ghost danger sm" data-a="dpCiktiSil" data-id="${id}" data-j="${j}">Çıkar</button></div>`).join('')
      : '<p class="muted">Bu planda öğrenme çıktısı yok.</p>'}
  </div>
  <div class="card" data-ctx="dp:${id}"><h2>${otp ? 'Uygulama süreci' : 'Öğrenme-öğretme uygulamaları'}</h2>
    <div class="form">
      ${fld('Hazırlık', 'hazirlik', p.hazirlik, { ta: 1, full: 1, rows: 3 })}
      ${fld('Uygulama', 'uygulama', p.uygulama, { ta: 1, full: 1, rows: 10 })}
      ${fld('Kapanış', 'kapanis', p.kapanis, { ta: 1, full: 1, rows: 3 })}
      ${otp ? fld('Etkinliğin değerlendirilmesi', 'olcme', p.olcme, { ta: 1, full: 1, rows: 3 }) : `
      ${fld('Ölçme ve değerlendirme', 'olcme', p.olcme, { ta: 1, rows: 3 })}${fld('Belirli gün ve haftalar', 'gun', p.gun, { ta: 1, rows: 3 })}
      ${fld('Farklılaştırma (zenginleştirme / destekleme)', 'fark', p.fark, { ta: 1, full: 1, rows: 4 })}
      ${fld('Programlar arası bileşenler', 'pab', p.pab, { ta: 1, full: 1, rows: 2 })}`}
    </div>
  </div>
  <div class="card"><h2>Kaynaştırma öğrencileri</h2>
    <p class="muted small">Öğrenciyi ekleyin; BEP'indeki bu derse ait amaçlardan bu derste çalışılacakları ve uyarlamaları seçin.</p>
    ${p.bep.map((b, j) => { const o = App.ogr(b.ogrenciId), udalar = bepAmaclari(b.ogrenciId, p.ders); return `
    <div class="amac" data-ctx="dpb:${id}:${j}">
      <div class="row between"><b>${h(o ? tamAd(o) : 'Silinmiş öğrenci')}</b>
        <button class="btn ghost danger sm" data-a="dpOgrenciSil" data-id="${id}" data-j="${j}">Kaldır</button></div>
      <div class="lbl" style="margin-top:8px">Bu derste çalışılacak BEP amaçları</div>
      <div class="chips">${udalar.length ? udalar.map(u => chip('udalar', u, b.udalar)).join('') : '<span class="muted small">Bu öğrencinin BEP\'inde amaç yok.</span>'}</div>
      <div class="lbl" style="margin-top:10px">Uyarlamalar</div>
      <div class="chips">${UYARLAMALAR.map(u => chip('uyarlamalar', u, b.uyarlamalar)).join('')}</div>
      <div style="margin-top:10px">${fld('Not', 'not', b.not, { ta: 1, rows: 2, ph: 'Örn. Etkinliğin ilk iki adımını öğretmen desteğiyle yapacak.' })}</div>
    </div>`; }).join('')}
    ${adaylar.length ? `<div class="row ekle"><select id="dpOgr">${adaylar.map(o => `<option value="${o.id}">${h(tamAd(o))}</option>`).join('')}</select>
      <button class="btn" data-a="dpOgrenciEkle" data-id="${id}">+ Öğrenci ekle</button></div>`
      : `<p class="muted small">${D().ogrenciler.length ? 'Tüm öğrenciler eklendi.' : 'Önce Öğrenciler sayfasından öğrenci ekleyin.'}</p>`}
  </div>
  <details class="onizleme"><summary>Belge önizlemesi</summary>
    <div class="paper-wrap"><div class="paper dikey">${belgeSec(p)}</div></div></details>`;
}
const chip = (f, v, dizi) => `<button type="button" class="chip${dizi.includes(v) ? ' on' : ''}" data-a="chip" data-f="${f}" data-v="${h(v)}">${h(v)}</button>`;
App.sayfalar.dersplani = sayfa;
App.belgeKaynaklari.push(() => D().dersPlanlari.map(p => {
  const otp = p.tur === 'otp';
  return {
    k: 'dp:' + p.id, tur: otp ? 'Okul temelli planlama' : 'Ders planı', grup: 'Planlar', sil: () => App.eylem.planSil({ tur: 'dp', id: p.id }), baslik: `${p.dersAd} ${p.sinif}. sınıf – ${p.konu || p.tema || ''}`,
    alt: `${p.haftaNo ? p.haftaNo + '. hafta · ' : ''}${p.tarih || ''}`, tarih: p.guncelleme, link: '#/dersplani/' + p.id,
    uret: async () => ({ baslik: otp ? 'Okul Temelli Planlama' : 'Ders Planı', govde: belgeSec(p), yatay: false,
      dosyaAdi: `${otp ? 'Okul Temelli Planlama' : 'Ders Plani'} ${p.dersAd} ${p.sinif}${p.sube} ${p.haftaNo || ''}. hafta` })
  };
}));

function ekle(p) { D().dersPlanlari.push(p); kaydet(); location.hash = '#/dersplani/' + p.id; }

Object.assign(App.eylem, {
  async dersPlaniOlustur() {
    const dosya = document.getElementById('dpPlan').value, no = +document.getElementById('dpHafta').value;
    if (!dosya || !no) return toast('Ders ve hafta seçin.');
    const c = await Cerceve.plan(dosya), w = Cerceve.hafta(c, c.haftalar.find(x => x.no === no));
    ekle(yeniPlan({ ...c, yil: c.yil }, w, w.fark));
  },
  dpHaftadan({ id, i }) {
    const y = D().yillikPlanlar.find(x => x.id === id), w = y.haftalar[+i];
    ekle(yeniPlan(y, w, y.ortak[w.fark]));
  },
  dpCiktiSil({ id, j }) { const p = dp(id); p.ciktilar.splice(+j, 1); p.guncelleme = Date.now(); kaydet(); render(); },
  dpOgrenciEkle({ id }) {
    const ogrenciId = document.getElementById('dpOgr').value;
    dp(id).bep.push({ ogrenciId, udalar: [], uyarlamalar: [], not: '' }); kaydet(); render();
  },
  dpOgrenciSil({ id, j }) { dp(id).bep.splice(+j, 1); kaydet(); render(); },
  dpCikti({ id, t }) {
    const p = dp(id), ad = `Ders Plani ${p.dersAd} ${p.sinif}${p.sube} ${p.haftaNo || ''}. hafta`;
    t === 'word' ? Cikti.word('Ders Planı', belgeSec(p), false, ad) : Cikti.yazdir('Ders Planı', belgeSec(p), false);
  },
  dpEposta({ id }) {
    const p = dp(id), A = D().ayarlar;
    App.eylem.dpCikti({ id, t: 'word' });
    const govde = `Sayın ilgili,\n\n${p.sinif}. sınıf${p.sube ? ' ' + p.sube + ' şubesi' : ''} ${p.dersAd} dersi ${p.haftaNo ? p.haftaNo + '. hafta ' : ''}(${p.tarih}) ${p.tur === 'otp' ? 'okul temelli planlama etkinlik planı' : 'ders planı'} ekte sunulmuştur.\n\nSaygılarımla,\n${[A.adSoyad, A.gorev, A.okul].filter(Boolean).join('\n')}`;
    setTimeout(() => Cikti.eposta(A.idareEposta, `${p.tur === 'otp' ? 'Okul temelli planlama' : 'Ders planı'} – ${p.dersAd} ${p.sinif}${p.sube} – ${p.tarih}`, govde), 400);
    toast('Word dosyası indirildi. Açılan e-postaya dosyayı ekleyip gönderin.');
  }
});
})();
