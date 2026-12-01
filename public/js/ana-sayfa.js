// Ana sayfa: "bu hafta" (yıllık plandaki haftanın konusu + ders planı kısayolu), hızlı başlangıç, dikkat edilecekler
// (RAM raporu, okul temelli planlama haftası, yedek), son evraklar. İlk açılışta başlangıç adımlarını gösterir.
(() => {
'use strict';
const { h, D, gun } = App;

const HIZLI = ['bep', 'ders', 'yillik', 'zumre', 'rubrik', 'oturma'];
const KISA_AD = { zumre: 'Zümre tutanağı', rubrik: 'Rubrik', oturma: 'Oturma planı' };
const selam = () => { const s = new Date().getHours(); return s < 12 ? 'Günaydın' : s < 18 ? 'İyi günler' : 'İyi akşamlar'; };
const tarihUzun = () => new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });

function buHaftaBloklari() {
  const Y = D().yillikPlanlar.map(y => ({ y, b: App.buHafta(y) })).filter(x => x.b);
  if (!D().yillikPlanlar.length) {
    return `<section class="bu-hafta"><h2>Haftanızı buradan yönetin</h2>
      <p class="muted">Yıllık planınızı oluşturduğunuzda burada her hafta o haftanın konusu ve öğrenme çıktıları görünür; ders planını tek dokunuşla hazırlarsınız.</p>
      <button class="btn primary" data-a="hazirla" data-id="yillik">Yıllık plan oluştur</button></section>`;
  }
  return Y.map(({ y, b }) => {
    const otp = App.otp?.otpSaat(b.w.saat);
    return `<section class="bu-hafta">
      <p class="ust">${b.simdi ? 'Bu hafta' : 'Gelecek hafta'}: ${h(y.dersAd)} ${h(y.sinif)}${y.sube ? '/' + h(y.sube) : ''}, ${b.w.no}. hafta (${h(b.w.tarih)})</p>
      <h2>${h(App.baslikYaz(b.w.tema) || 'Tema belirtilmemiş')}</h2>
      ${b.w.ciktilar.length ? `<ul>${b.w.ciktilar.slice(0, 3).map(c => `<li>${h(c.metin)}</li>`).join('')}${b.w.ciktilar.length > 3 ? `<li>ve ${b.w.ciktilar.length - 3} öğrenme çıktısı daha</li>` : ''}</ul>` : ''}
      <div class="row">
        <button class="btn primary" data-a="dpHaftadan" data-id="${y.id}" data-i="${b.i}">Bu haftanın ders planını hazırla</button>
        ${otp ? `<button class="btn" data-a="otpYilliktan" data-id="${y.id}" data-no="${b.w.no}">Okul temelli planlama etkinliği</button>` : ''}
        <a class="btn ghost" href="#/yillik/${y.id}">Yıllık planı aç</a>
      </div></section>`;
  }).join('') || '<section class="bu-hafta"><h2>Yıllık planlarınızın haftaları sona erdi</h2><p class="muted">Yeni eğitim yılı için yıllık plan oluşturabilirsiniz.</p></section>';
}

function dikkat() {
  const L = [];
  D().ogrenciler.forEach(o => {
    const d = App.ramDurum(o);
    if (d) L.push(`<a href="#/ogrenci/${o.id}">${h(App.tamAd(o))}</a>: RAM raporunun ${d === 'doldu' ? 'süresi doldu' : 'süresi 60 günden az kaldı'}.`);
  });
  D().bepler.forEach(b => {
    if (b.bitis && b.bitis < new Date().toISOString().slice(0, 10)) {
      const o = App.ogr(b.ogrenciId);
      if (o) L.push(`<a href="#/bep/${b.id}/4">${h(App.tamAd(o))}</a>: ${h(b.yil)} BEP'inin süresi bitti; değerlendirme ve yeni BEP zamanı.`);
    }
  });
  return L;
}

function baslangic() {
  const A = D().ayarlar;
  const adim = (tamam, metin) => `<li class="${tamam ? 'tamam' : ''}"><span class="tik">${tamam ? '✓' : ''}</span><span>${metin}</span></li>`;
  return `<section class="card"><h2>Başlarken</h2><ol class="adimlar">
    ${adim(A.adSoyad && A.okul, '<a href="#/ayarlar">Ayarlar</a>\'a adınızı ve okulunuzu yazın; evraklara otomatik eklenir.')}
    ${adim(D().siniflar.length, '<a href="#/ogrenciler/siniflar">Sınıf listenizi</a> ekleyin; oturma planı ve nöbet listesi bununla hazırlanır.')}
    ${adim(D().yillikPlanlar.length, '<a href="#/hazirla">Yıllık planınızı</a> oluşturun; ana sayfa her hafta o haftanın konusunu gösterir.')}
    ${adim(App.belgeler().length, 'İlk evrakınızı <a href="#/hazirla">hazırlayın</a> ve Evraklarım\'dan e-postanıza gönderin.')}
  </ol></section>`;
}

App.sayfalar[''] = () => {
  const A = D().ayarlar, son = App.belgeler().sort((a, b) => (b.tarih || 0) - (a.tarih || 0)).slice(0, 5);
  const uyarilar = dikkat(), yeni = !A.adSoyad || !D().yillikPlanlar.length || !App.belgeler().length || !D().siniflar.length;
  return `
  <section class="karsilama"><h1>${selam()}${A.adSoyad ? ', ' + h(A.adSoyad.split(' ')[0]) : ''}</h1><p class="muted">${tarihUzun()}</p></section>
  ${App.yedekUyarisi()}
  ${buHaftaBloklari()}
  <section><h2 class="muted" style="font-size:17px">Hızlı başla</h2>
    <div class="hizli">${HIZLI.map(id => App.hazirlaOge(id)).filter(Boolean).map(o =>
      `<button type="button" data-a="hazirla" data-id="${o.id}"><span class="ikon">${App.ikon(o.ikon)}</span>${h(KISA_AD[o.id] || o.ad)}</button>`).join('')}</div></section>
  <div class="iki-sutun">
    <section class="card"><div class="row between"><h2>Son evraklar</h2><a href="#/evraklarim" class="small">Tümünü gör</a></div>
      ${son.length ? `<div class="dizin">${son.map(b => `<a class="dizin-satir" href="${b.link}"><span class="ikon">${App.ikon('belge')}</span>
        <span><b>${h(b.baslik)}</b><span class="muted small">${h(App.belgeAlt(b))}</span></span></a>`).join('')}</div>`
        : '<p class="muted">Henüz evrak hazırlamadınız.</p>'}</section>
    ${yeni && !uyarilar.length ? baslangic() : `<section class="card"><h2>Dikkat edilecekler</h2>
      ${uyarilar.length ? `<ul class="adimlar">${uyarilar.map(u => `<li><span class="tik">!</span><span>${u}</span></li>`).join('')}</ul>`
        : '<p class="muted">Şu an dikkat gerektiren bir şey yok.</p>'}</section>`}
  </div>`;
};
})();
