// Sınıf oturma planı: sınıf listesinden sıra düzeni. Dokun-yerleştir etkileşimi (telefonda da çalışır):
// öğrenciye dokun -> koltuğa dokun; iki koltuğa art arda dokununca yer değiştirir.
// Rastgele / numaraya göre yerleştirmede "ön sıraya" işaretli öğrenciler önce ön sıralara konur.
(() => {
'use strict';
const { h, fld, D, render, kaydet, toast } = App;

let secim = null; // { tip: 'ogr', ad } | { tip: 'koltuk', s }
const evrak = id => D().evraklar.find(x => x.id === id);
const ogrenciler = v => App.sinifOgrencileri(D().siniflar.find(s => s.id === v.sinifId));
const boyut = v => ({ sira: +v.sira || 1, sutun: +v.sutun || 1, kisi: +v.kisi || 1 });
const koltukSayisi = v => { const b = boyut(v); return b.sira * b.sutun * b.kisi; };
// Koltuk sırası: önden arkaya, soldan sağa
const koltuk = (v, r, c, k) => (r * boyut(v).sutun + c) * boyut(v).kisi + k;

function masalar(v, hucre) {
  const b = boyut(v);
  return Array.from({ length: b.sira }, (_, r) => Array.from({ length: b.sutun }, (_, c) =>
    hucre(Array.from({ length: b.kisi }, (_, k) => koltuk(v, r, c, k)), r, c)));
}

App.sablonEkle({
  id: 'oturma', ad: 'Sınıf oturma planı', kategori: 'Sınıf yönetimi',
  aciklama: 'Sınıf listesinden sıra düzeni; dokun-yerleştir, rastgele ya da numaraya göre.',
  yeni: () => ({ sinifId: D().siniflar[0]?.id || '', sira: '5', sutun: '3', kisi: '2', yerlesim: {}, onSira: [], not: '' }),
  duzenle(e) {
    const v = e.veri, L = ogrenciler(v), yer = v.yerlesim || {};
    const yerlesen = new Set(Object.values(yer));
    const bekleyen = L.filter(o => !yerlesen.has(o.etiket));
    const fazla = L.length > koltukSayisi(v);
    return `<div class="card" data-ctx="ev:${e.id}"><h2>Sınıf ve düzen</h2><div class="form">
      <label class="f">Sınıf listesi<select data-f="sinifId" data-r="1">${App.sinifSecenekleri(v.sinifId)}</select></label>
      <div class="toplu">${fld('Sıra (satır)', 'sira', v.sira, { type: 'number', r: 1 })}${fld('Sütun', 'sutun', v.sutun, { type: 'number', r: 1 })}
        ${fld('Kişi / sıra', 'kisi', v.kisi, { sel: ['1', '2', '3'], r: 1 })}</div>
      ${fld('Not (belgede görünür)', 'not', v.not, { full: 1, ph: 'Örn. Plan her ay güncellenir.' })}
    </div>
    ${!D().siniflar.length ? '<p class="notice">Önce <a href="#/ogrenciler/siniflar">Öğrenciler → Sınıf listeleri</a> bölümünden bir sınıf ekleyin.</p>' : ''}
    ${fazla ? `<p class="notice">${L.length} öğrenci var ama ${koltukSayisi(v)} koltuk var; sıra veya sütun sayısını artırın.</p>` : ''}
    </div>
    ${L.length ? `<div class="card"><h2>Ön sıraya yerleştirilecekler</h2>
      <p class="muted small">Görme/işitme ihtiyacı olan, BEP'li ya da dikkat desteği gereken öğrenciler. Otomatik yerleştirmede önce bunlar ön sıralara konur.</p>
      <div class="chips" data-ctx="ev:${e.id}">${L.map(o => `<button type="button" class="chip${v.onSira.includes(o.etiket) ? ' on' : ''}" data-a="chip" data-f="onSira" data-v="${h(o.etiket)}">${h(o.etiket)}</button>`).join('')}</div>
    </div>` : ''}
    <div class="card"><div class="row between"><h2>Yerleşim</h2>
      <div class="row"><button class="btn sm" data-a="opOtomatik" data-id="${e.id}" data-t="rastgele">Rastgele yerleştir</button>
        <button class="btn sm" data-a="opOtomatik" data-id="${e.id}" data-t="numara">Numaraya göre</button>
        <button class="btn sm ghost danger" data-a="opTemizle" data-id="${e.id}">Temizle</button></div></div>
      <p class="muted small">Öğrenciye dokunun, sonra boş ya da dolu bir koltuğa dokunun. İki koltuğa art arda dokunarak yer değiştirin.</p>
      ${bekleyen.length ? `<div class="havuz">${bekleyen.map(o => `<button type="button" class="chip${secim?.tip === 'ogr' && secim.ad === o.etiket ? ' on' : ''}" data-a="opOgr" data-ad="${h(o.etiket)}">${h(o.etiket)}</button>`).join('')}</div>`
        : L.length ? '<p class="small" style="color:var(--ok)">Tüm öğrenciler yerleşti ✓</p>' : ''}
      <div class="tahta">Yazı tahtası · Öğretmen masası</div>
      <div class="sinif-plan" style="grid-template-columns:repeat(${boyut(v).sutun},1fr)">
        ${masalar(v, ks => `<div class="masa">${ks.map(s => `<button type="button" class="koltuk${yer[s] ? ' dolu' : ''}${secim?.tip === 'koltuk' && String(secim.s) === String(s) ? ' secili' : ''}${v.onSira.includes(yer[s]) ? ' on-sira' : ''}" data-a="opKoltuk" data-id="${e.id}" data-s="${s}">${h(yer[s] || '·')}</button>`).join('')}</div>`).flat().join('')}
      </div>
    </div>`;
  },
  belge(e) {
    const v = e.veri, yer = v.yerlesim || {}, sinif = D().siniflar.find(s => s.id === v.sinifId);
    const sutun = boyut(v).sutun;
    return `<h2>${h((sinif?.ad || '').toLocaleUpperCase('tr'))} SINIFI OTURMA PLANI</h2>
    <p class="alt">${h(D().ayarlar.okul)}</p>
    <table><tr><th colspan="${sutun}" class="orta">YAZI TAHTASI · ÖĞRETMEN MASASI</th></tr>
      ${masalar(v, ks => `<td class="orta" style="height:34pt">${ks.map(s => h(yer[s] || '—')).join('<br>')}</td>`).map(r => `<tr>${r.join('')}</tr>`).join('')}</table>
    ${v.not ? `<p class="kucuk">${h(v.not)}</p>` : ''}
    <p class="kucuk">Sınıf öğretmeni / rehber öğretmen: ${h(D().ayarlar.adSoyad)} &nbsp;&nbsp; İmza: ……………</p>`;
  }
});

Object.assign(App.eylem, {
  opOgr({ ad }) { secim = secim?.tip === 'ogr' && secim.ad === ad ? null : { tip: 'ogr', ad }; render(); },
  opKoltuk({ id, s }) {
    const e = evrak(id), yer = e.veri.yerlesim = e.veri.yerlesim || {};
    if (secim?.tip === 'ogr') {
      Object.keys(yer).forEach(k => { if (yer[k] === secim.ad) delete yer[k]; });
      yer[s] = secim.ad; secim = null; // koltuktaki eski öğrenci havuza döner
    } else if (secim?.tip === 'koltuk') {
      if (secim.s !== s) { const a = yer[secim.s], b = yer[s]; a ? (yer[s] = a) : delete yer[s]; b ? (yer[secim.s] = b) : delete yer[secim.s]; }
      secim = null;
    } else if (yer[s]) {
      secim = { tip: 'koltuk', s };
    }
    e.guncelleme = Date.now(); kaydet(); render();
  },
  opOtomatik({ id, t }) {
    const e = evrak(id), v = e.veri, L = ogrenciler(v);
    if (!L.length) return toast('Önce sınıf listesi seçin.');
    let sira = t === 'numara' ? [...L].sort((a, b) => (+a.no || 0) - (+b.no || 0)) : [...L].sort(() => Math.random() - 0.5);
    sira = [...sira.filter(o => v.onSira.includes(o.etiket)), ...sira.filter(o => !v.onSira.includes(o.etiket))];
    v.yerlesim = {};
    sira.slice(0, koltukSayisi(v)).forEach((o, i) => { v.yerlesim[i] = o.etiket; });
    if (L.length > koltukSayisi(v)) toast(`${L.length - koltukSayisi(v)} öğrenci için koltuk yok.`);
    secim = null; e.guncelleme = Date.now(); kaydet(); render();
  },
  opTemizle({ id }) { const e = evrak(id); e.veri.yerlesim = {}; secim = null; e.guncelleme = Date.now(); kaydet(); render(); }
});
})();
