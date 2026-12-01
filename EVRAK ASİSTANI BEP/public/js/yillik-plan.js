// Yıllık plan: TYMM çerçeve planından okul/şubeye özel yıllık plan oluşturur, haftaları düzenletir,
// zümre/müdür imza bölümüyle yatay Word/PDF çıktısı verir. Bağlam tipleri: yillik:<id>, yh:<id>:<hafta sırası>.
(() => {
'use strict';
const { h, fld, toast, kaydet, D, render, tarih, egitimYili } = App;

const EK_SUTUNLAR = [['pab', 'Programlar arası bileşenler'], ['gun', 'Belirli gün ve haftalar'],
  ['fark', 'Farklılaştırma'], ['aciklama', 'Açıklama']];
const yp = id => D().yillikPlanlar.find(p => p.id === id);

App.ekNesne.yillik = a => yp(a);
App.ekNesne.yh = (a, b) => yp(a)?.haftalar[+b];
App.ekKok.yillik = App.ekKok.yh = a => yp(a);

function belge(y) {
  const S = y.sutunlar;
  const kol = 7 + EK_SUTUNLAR.filter(([k]) => S[k]).length;
  const pab = w => [w.sdb, w.deger, w.okur].filter(Boolean).join(' / ');
  const zumre = (y.zumre || '').split('\n').map(s => s.trim()).filter(Boolean);
  const imza = (ad, unvan) => `<td><br><br>${h(ad)}<br>${h(unvan)}</td>`;
  return `<h2>${h(y.yil)} EĞİTİM ÖĞRETİM YILI<br>${h((y.okul || '').toLocaleUpperCase('tr'))}<br>
    ${h(y.sinif)}. SINIF${y.sube ? ' ' + h(y.sube) + ' ŞUBESİ' : ''} ${h(y.dersAd.toLocaleUpperCase('tr'))} DERSİ YILLIK PLANI</h2>
  <table class="yogun">
    <tr><th>Ay</th><th>Hafta</th><th>Saat</th><th>Ünite / Tema</th><th>Konu / İçerik Çerçevesi</th>
      <th style="width:30%">Öğrenme Çıktıları ve Süreç Bileşenleri</th><th>Ölçme ve Değerlendirme</th>
      ${EK_SUTUNLAR.filter(([k]) => S[k]).map(([, t]) => `<th>${t}</th>`).join('')}</tr>
    ${y.haftalar.map(w => w.etiket ? `<tr><td colspan="${kol}" class="orta"><b>${h(w.etiket)}</b></td></tr>` : `<tr>
      <td>${h(w.ay)}</td><td>${w.no}. Hafta<br>${h(w.tarih)}</td><td>${h(w.saat)}</td><td>${h(w.tema)}</td><td>${h(w.konu)}</td>
      <td>${App.ciktiHtml(w.ciktilar)}</td><td>${h(w.olcme)}</td>
      ${S.pab ? `<td>${h(pab(w))}</td>` : ''}${S.gun ? `<td>${h(w.gun)}</td>` : ''}
      ${S.fark ? `<td>${h(y.ortak[w.fark] || '')}</td>` : ''}${S.aciklama ? `<td>${h(w.aciklama)}</td>` : ''}</tr>`).join('')}
  </table>
  <table class="imzalar" data-pdfmake='{"layout":"noBorders"}'><tr>${(zumre.length ? zumre : [y.ogretmen]).map(z => imza(z, 'Zümre Öğretmeni')).join('')}</tr></table>
  <p class="orta" style="margin-top:14pt">UYGUNDUR<br>${tarih(y.onayTarihi)}<br><br><br>${h(y.mudur)}<br>Okul Müdürü</p>`;
}

function sayfa([, id]) {
  const y = yp(id); if (!y) return App.yok();
  return `
  <a href="#/evraklarim" class="geri">← Evraklarım</a>
  <section class="hero">
    <div><h1>${h(y.dersAd)} · ${h(y.sinif)}. sınıf${y.sube ? ' / ' + h(y.sube) : ''} yıllık planı</h1>
      <p class="muted">${h(y.yil)} · ${h(y.program)} · TYMM taslak çerçeve planından oluşturuldu</p></div>
    <div class="row">
      <button class="btn primary" data-a="ypCikti" data-id="${id}" data-t="yazdir">Yazdır / PDF</button>
      <button class="btn" data-a="ypCikti" data-id="${id}" data-t="word">Word indir</button>
      <button class="btn" data-a="belgeGonder" data-k="yp:${id}">E-postama gönder (PDF)</button>
      <button class="btn" data-a="ypEposta" data-id="${id}">İdareye e-posta</button>
    </div>
  </section>
  <div class="card" data-ctx="yillik:${id}"><h2>Plan bilgileri</h2>
    <div class="form">
      ${fld('Okul', 'okul', y.okul)}${fld('Şube', 'sube', y.sube, { ph: 'Örn. A' })}
      ${fld('Ders öğretmeni', 'ogretmen', y.ogretmen)}${fld('Okul müdürü', 'mudur', y.mudur)}
      ${fld('Zümre öğretmenleri (her satıra bir kişi)', 'zumre', y.zumre, { ta: 1, rows: 3 })}${fld('Onay tarihi', 'onayTarihi', y.onayTarihi, { type: 'date' })}
      <div class="full"><div class="lbl">Çıktıdaki ek sütunlar</div>
        <div class="chips">${EK_SUTUNLAR.map(([k, t]) => `<button type="button" class="chip${y.sutunlar[k] ? ' on' : ''}" data-a="ypSutun" data-id="${id}" data-k="${k}">${t}</button>`).join('')}</div></div>
    </div>
  </div>
  <div class="card"><h2>Haftalar</h2>
    <p class="muted small">Haftayı açarak düzenleyin. Okul temelli planlama ve BEP öğrencinize yönelik notları "Açıklama" alanına yazabilirsiniz.</p>
    ${y.haftalar.map((w, i) => w.etiket ? `<div class="etiket">${h(w.etiket)}</div>` : `
    <details class="hafta" data-ctx="yh:${id}:${i}">
      <summary><b>${w.no}. hafta</b><span class="muted small">${h(w.tarih)} · ${h(w.saat)} saat</span>
        <span class="tema">${h(w.tema)}</span>${App.otp.otpSaat(w.saat) ? '<span class="badge warn">Okul temelli planlama</span>' : ''}<span class="badge">${w.ciktilar.length} çıktı</span></summary>
      <div class="form">
        ${fld('Ünite / tema', 'tema', w.tema)}${fld('Konu / içerik çerçevesi', 'konu', w.konu)}
        <div class="full"><div class="lbl">Öğrenme çıktıları ve süreç bileşenleri</div>${App.ciktiHtml(w.ciktilar)}</div>
        ${fld('Ölçme ve değerlendirme', 'olcme', w.olcme, { ta: 1, rows: 2 })}${fld('Belirli gün ve haftalar', 'gun', w.gun, { ta: 1, rows: 2 })}
        ${fld('Açıklama', 'aciklama', w.aciklama, { ta: 1, full: 1, rows: 2, ph: 'Örn. BEP öğrencisi için somut materyalle tekrar yapılacak.' })}
      </div>
      <div class="row" style="margin-top:10px">
        <button class="btn sm primary" data-a="dpHaftadan" data-id="${id}" data-i="${i}">Bu haftanın ders planını oluştur →</button>
        ${App.otp.otpSaat(w.saat) ? `<button class="btn sm" data-a="otpYilliktan" data-id="${id}" data-no="${w.no}">Okul temelli planlama etkinlik planı (isteğe bağlı) →</button>` : ''}</div>
    </details>`).join('')}
  </div>
  <details class="onizleme"><summary>Belge önizlemesi</summary>
    <div class="paper-wrap"><div class="paper">${belge(y)}</div></div></details>`;
}
App.sayfalar.yillik = sayfa;
App.belgeKaynaklari.push(() => D().yillikPlanlar.map(y => ({
  k: 'yp:' + y.id, tur: 'Yıllık plan', grup: 'Planlar', sil: () => App.eylem.planSil({ tur: 'yp', id: y.id }), baslik: `${y.dersAd} ${y.sinif}${y.sube ? '/' + y.sube : ''} yıllık planı`, alt: y.yil,
  tarih: y.guncelleme, link: '#/yillik/' + y.id,
  uret: async () => ({ baslik: 'Yıllık Plan', govde: belge(y), yatay: true, dosyaAdi: `Yillik Plan ${y.dersAd} ${y.sinif}${y.sube} ${y.yil}` })
})));

Object.assign(App.eylem, {
  async yillikOlustur() {
    const dosya = document.getElementById('ypPlan').value;
    if (!dosya) return toast('Ders ve sınıf seçin.');
    const p = await Cerceve.plan(dosya), A = D().ayarlar;
    const y = {
      id: Store.id(), dosya, ders: p.ders, dersAd: p.dersAd, sinif: p.sinif, program: p.program,
      sube: document.getElementById('ypSube').value.trim(), yil: p.yil || egitimYili(),
      okul: A.okul, ogretmen: A.adSoyad, mudur: '', zumre: A.adSoyad, onayTarihi: '',
      sutunlar: { pab: true, gun: true, fark: false, aciklama: true }, ortak: p.ortak,
      // farklılaştırma metni uzun ve tekrarlı: haftada yalnızca numarası tutulur (y.ortak)
      haftalar: p.haftalar.map(w => w.etiket ? { etiket: w.etiket }
        : { ...Cerceve.hafta(p, w), fark: w.fark ?? null, otp: undefined, aciklama: '' }),
      olusturma: Date.now(), guncelleme: Date.now()
    };
    D().yillikPlanlar.push(y); kaydet(); location.hash = '#/yillik/' + y.id;
  },
  ypSutun({ id, k }, el) {
    const y = yp(id); y.sutunlar[k] = !y.sutunlar[k]; y.guncelleme = Date.now();
    el.classList.toggle('on', y.sutunlar[k]); kaydet(); render();
  },
  ypCikti({ id, t }) {
    const y = yp(id), ad = `Yillik Plan ${y.dersAd} ${y.sinif}${y.sube} ${y.yil}`;
    t === 'word' ? Cikti.word('Yıllık Plan', belge(y), true, ad) : Cikti.yazdir('Yıllık Plan', belge(y), true);
  },
  ypEposta({ id }) {
    const y = yp(id), A = D().ayarlar;
    App.eylem.ypCikti({ id, t: 'word' });
    const govde = `Sayın ilgili,\n\n${y.yil} eğitim öğretim yılı ${y.sinif}. sınıf${y.sube ? ' ' + y.sube + ' şubesi' : ''} ${y.dersAd} dersi yıllık planı ekte sunulmuştur.\n\nSaygılarımla,\n${[A.adSoyad, A.gorev, A.okul].filter(Boolean).join('\n')}`;
    setTimeout(() => Cikti.eposta(A.idareEposta, `Yıllık plan – ${y.dersAd} ${y.sinif}${y.sube}`, govde), 400);
    toast('Word dosyası indirildi. Açılan e-postaya dosyayı ekleyip gönderin.');
  }
});
})();
