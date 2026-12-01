// Evrak motoru: şablonlar (App.sablonEkle; Hazırla kataloğunda listelenir), evrak düzenleyici (#/ev/<id>),
// sınıf listeleri (#/sinif/<id>), Evraklarım (#/evraklarim) ve "E-postama gönder" (PDF + paylaş menüsü).
// Yeni evrak türü eklemek için js/evrak/ altına bir dosya yazıp App.sablonEkle({...}) çağırmak yeterli:
//   { id, ad, kategori, aciklama, yeni(): veri, duzenle(ev): html, belge(ev): html, yatay?(ev): bool }
// Düzenleyici alanları data-ctx="ev:<id>" (ev.veri) içinde fld(...) ile yazılır; iç içe yol desteklenir ("gorusmeler.2").
(() => {
'use strict';
const { h, fld, toast, kaydet, D, render, gun } = App;

const sablonlar = {};
App.sablonEkle = s => { sablonlar[s.id] = s; };
App.sablon = id => sablonlar[id];

const ev = id => D().evraklar.find(e => e.id === id);
const snf = id => D().siniflar.find(s => s.id === id);
App.ekNesne.ev = a => ev(a)?.veri;
App.ekNesne.evk = a => ev(a);
App.ekNesne.sinif = a => snf(a);
App.ekKok.ev = App.ekKok.evk = a => ev(a);

// "12 Ali Yılmaz" / "12. Ali Yılmaz" / "Ali Yılmaz" satırlarını öğrenciye çevirir
App.sinifOgrencileri = s => (s?.liste || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => {
  const m = /^(\d+)[\s.)-]+(.+)$/.exec(x);
  return m ? { no: m[1], ad: m[2].trim(), etiket: `${m[1]} ${m[2].trim()}` } : { no: '', ad: x, etiket: x };
});
App.sinifSecenekleri = secili => `<option value="">Sınıf seçin</option>` +
  D().siniflar.map(s => `<option value="${s.id}"${s.id === secili ? ' selected' : ''}>${h(s.ad || 'Adsız sınıf')}</option>`).join('');
App.satirlar = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);

// Şablonlar Hazırla kataloğunda listelenir (js/hazirla.js)
App.sablonlariListele = () => Object.values(sablonlar);

// ---------- Evrak düzenleyici ----------
App.sayfalar.ev = ([, id]) => {
  const e = ev(id), s = e && sablonlar[e.sablon];
  if (!s) return App.yok();
  return `
  <a href="#/evraklarim" class="geri">← Evraklarım</a>
  <section class="hero">
    <div><span class="badge">${h(s.kategori)}</span><h1 style="margin-top:6px">${h(s.ad)}</h1></div>
    <div class="row">
      <button class="btn primary" data-a="evCikti" data-id="${id}" data-t="yazdir">Yazdır / PDF</button>
      <button class="btn" data-a="evCikti" data-id="${id}" data-t="word">Word indir</button>
      <button class="btn" data-a="belgeGonder" data-k="ev:${id}">E-postama gönder (PDF)</button>
    </div>
  </section>
  <div class="card" data-ctx="evk:${id}">${fld('Evrak adı (listelerde ve dosya adında görünür)', 'baslik', e.baslik)}</div>
  ${s.duzenle(e)}
  <details class="onizleme"><summary>Belge önizlemesi</summary>
    <div class="paper-wrap"><div class="paper${s.yatay?.(e) ? '' : ' dikey'}">${s.belge(e)}</div></div></details>`;
};

App.belgeKaynaklari.push(() => D().evraklar.filter(e => sablonlar[e.sablon]).map(e => {
  const s = sablonlar[e.sablon];
  return { k: 'ev:' + e.id, tur: s.ad, grup: s.kategori, baslik: e.baslik, tarih: e.guncelleme, link: '#/ev/' + e.id,
    sil: () => App.eylem.evSil({ id: e.id }),
    uret: async () => ({ baslik: s.ad, govde: s.belge(e), yatay: !!s.yatay?.(e), dosyaAdi: e.baslik }) };
}));

// ---------- Sınıf listesi ----------
App.sayfalar.sinif = ([, id]) => {
  const s = snf(id); if (!s) return App.yok();
  const n = App.sinifOgrencileri(s).length;
  return `<a href="#/ogrenciler/siniflar" class="geri">← Sınıf listeleri</a>
  <section class="hero"><div><h1>Sınıf listesi</h1><p class="muted">${n} öğrenci · yalnızca bu cihazda saklanır.</p></div>
    <button class="btn ghost danger" data-a="sinifSil" data-id="${id}">Sınıfı sil</button></section>
  <div class="card" data-ctx="sinif:${id}"><div class="form">
    ${fld('Sınıf / şube', 'ad', s.ad, { ph: 'Örn. 3/B' })}<span></span>
    ${fld('Öğrenciler (her satıra bir öğrenci: "No Ad Soyad")', 'liste', s.liste, { ta: 1, full: 1, rows: 16, r: 1, ph: '1 Ali Yılmaz\n2 Ayşe Demir\n3 Mehmet Kaya' })}
  </div><p class="muted small">İpucu: e-Okul'daki sınıf listesini kopyalayıp buraya yapıştırabilirsiniz.</p></div>`;
};

// ---------- Evraklarım ----------
// Tüm evraklar tek listede: gruba göre süzme, arama, seçip PDF olarak e-postaya gönderme, satırdan aç/gönder/sil.
const GRUPLAR = ['Özel eğitim', 'Planlar', 'Kurullar ve toplantılar', 'Ölçme ve değerlendirme', 'Sınıf yönetimi'];
let secili = new Set(), filtre = '';
App.sayfalar.evraklarim = () => {
  const hepsi = App.belgeler().sort((a, b) => (b.tarih || 0) - (a.tarih || 0));
  const liste = hepsi.filter(b => !filtre || b.grup === filtre);
  secili = new Set([...secili].filter(k => hepsi.some(b => b.k === k)));
  const A = D().ayarlar, sayi = g => hepsi.filter(b => b.grup === g).length;
  return `
  <section class="hero"><div><h1>Evraklarım</h1>
    <p class="muted">Hazırladığınız her şey burada. Seçtiklerinizi PDF olarak e-postanıza gönderebilirsiniz.</p></div>
    <a class="btn primary" href="#/hazirla">Yeni evrak hazırla</a></section>
  ${hepsi.length ? `
  <div class="arac-cubugu">
    <input id="evAra" type="search" placeholder="Evraklarda ara" aria-label="Evraklarda ara">
    <div class="chips">${['', ...GRUPLAR.filter(sayi)].map(g => `<button type="button" class="chip${g === filtre ? ' on' : ''}" data-a="evFiltre" data-t="${h(g)}">${h(g || 'Tümü')} <span class="sayac">${g ? sayi(g) : hepsi.length}</span></button>`).join('')}</div>
  </div>
  <div class="dizin evlist">
    <label class="dizin-bas"><input type="checkbox" id="hepsiniSec"${liste.length && liste.every(b => secili.has(b.k)) ? ' checked' : ''}> Görünenlerin tümünü seç</label>
    ${liste.map(b => `<div class="evsatir" data-ara="${h((b.baslik + ' ' + b.tur + ' ' + (b.alt || '')).toLocaleLowerCase('tr'))}">
      <input type="checkbox" class="evsec" value="${h(b.k)}" aria-label="${h(b.baslik)} seç"${secili.has(b.k) ? ' checked' : ''}>
      <a class="evbilgi" href="${b.link}"><b>${h(b.baslik)}</b><span class="muted small">${h(App.belgeAlt(b))}</span></a>
      <span class="row evislem">
        <button class="btn sm" data-a="belgeGonder" data-k="${h(b.k)}">Gönder</button>
        ${b.sil ? `<button class="btn sm ghost danger" data-a="belgeSil" data-k="${h(b.k)}">Sil</button>` : ''}
      </span></div>`).join('')}
  </div>`
  : `<div class="empty"><h2>Henüz evrak yok</h2><p>BEP, plan, tutanak ya da ölçme aracı hazırladığınızda burada listelenir.</p>
     <a class="btn primary" href="#/hazirla">İlk evrakı hazırla</a></div>`}
  ${secili.size ? `<div class="secim-cubugu" role="region" aria-label="Seçili evraklar"><span><b>${secili.size}</b> evrak seçildi</span>
    <button class="btn primary" data-a="seciliGonder">E-postama gönder</button><button class="btn ghost" data-a="secimTemizle">Seçimi temizle</button></div>` : ''}
  ${A.eposta ? '' : '<p class="muted small">İpucu: E-posta adresinizi <a href="#/ayarlar">Ayarlar</a>\'a yazarsanız, paylaşım menüsü olmayan tarayıcılarda e-posta taslağı size hazır açılır.</p>'}`;
};
App.sayfalar.talepler = App.sayfalar.evraklarim;

document.addEventListener('input', e => {
  if (e.target.id !== 'evAra') return;
  const q = e.target.value.trim().toLocaleLowerCase('tr');
  document.querySelectorAll('.evsatir').forEach(r => { r.hidden = q && !r.dataset.ara.includes(q); });
});

document.addEventListener('change', e => {
  if (e.target.classList.contains('evsec')) {
    e.target.checked ? secili.add(e.target.value) : secili.delete(e.target.value); render();
  } else if (e.target.id === 'hepsiniSec') {
    document.querySelectorAll('.evsec').forEach(c => e.target.checked ? secili.add(c.value) : secili.delete(c.value)); render();
  }
});

// ---------- E-postama gönder: PDF üret, paylaş menüsü ya da indir + e-posta taslağı ----------
let hazirDosyalar = [];
function modal(icerik) {
  let m = document.getElementById('modal');
  if (!m) {
    m = document.createElement('div'); m.id = 'modal'; m.className = 'modal';
    m.addEventListener('click', e => { if (e.target === m) m.remove(); });
    document.body.appendChild(m);
  }
  m.innerHTML = `<div class="modal-kutu" role="dialog" aria-modal="true">${icerik}</div>`;
}
const kapat = () => document.getElementById('modal')?.remove();

async function gonder(anahtarlar) {
  const tum = App.belgeler();
  const kayitlar = anahtarlar.map(k => tum.find(b => b.k === k)).filter(Boolean);
  if (!kayitlar.length) return toast('Gönderilecek evrak seçin.');
  modal(`<h2>E-postama gönder</h2><p>${kayitlar.length} evrak PDF'e dönüştürülüyor…</p>`);
  try {
    hazirDosyalar = [];
    for (const k of kayitlar) {
      const b = await k.uret();
      const blob = await Cikti.pdf(b.baslik, b.govde, b.yatay);
      hazirDosyalar.push(new File([blob], Cikti.dosyaAdi(b.dosyaAdi) + '.pdf', { type: 'application/pdf' }));
    }
    const paylasilir = !!navigator.canShare?.({ files: hazirDosyalar });
    const A = D().ayarlar;
    modal(`<h2>${hazirDosyalar.length} PDF hazır</h2>
      <ul class="small">${hazirDosyalar.map(f => `<li>${h(f.name)} <span class="muted">(${Math.max(1, Math.round(f.size / 1024))} KB)</span></li>`).join('')}</ul>
      ${paylasilir
        ? '<p class="muted small">"E-posta ile paylaş"a basın, açılan menüden Gmail, Outlook ya da Posta uygulamasını seçin; dosyalar ekli gelir.</p>'
        : `<p class="muted small">Bu tarayıcı dosya paylaşımını desteklemiyor. PDF'leri indirip ${A.eposta ? 'açılacak e-posta taslağına' : 'e-postanıza'} ekleyin.</p>`}
      <div class="row" style="margin-top:12px">
        ${paylasilir ? '<button class="btn primary" data-a="modalPaylas">E-posta ile paylaş…</button>' : ''}
        <button class="btn${paylasilir ? '' : ' primary'}" data-a="modalIndir">PDF'leri indir${A.eposta && !paylasilir ? ' ve e-posta taslağı aç' : ''}</button>
        <button class="btn ghost" data-a="modalKapat">Kapat</button></div>`);
  } catch (e) {
    modal(`<h2>PDF oluşturulamadı</h2><p>${h(e.message)}</p>
      <div class="row"><button class="btn" data-a="modalKapat">Kapat</button></div>`);
  }
}
App.gonder = gonder;
App.modal = modal;      // Hazırla kataloğundaki oluşturma pencereleri de kullanır
App.modalKapat = kapat;

const epostaMetni = () => `Hazırladığım evraklar ekte:\n${hazirDosyalar.map(f => '• ' + f.name).join('\n')}`;

// ---------- Eylemler ----------
Object.assign(App.eylem, {
  belgeGonder({ k }) { gonder(k.split(',')); },
  seciliGonder() { gonder([...secili]); },
  secimTemizle() { secili.clear(); render(); },
  belgeSil({ k }) { App.belgeler().find(b => b.k === k)?.sil?.(); secili.delete(k); },
  evFiltre({ t }) { filtre = t; render(); },
  async modalPaylas() {
    try { await navigator.share({ files: hazirDosyalar, title: 'Evraklarım', text: epostaMetni() }); kapat(); toast('Paylaşım tamamlandı.'); }
    catch (e) { if (e.name !== 'AbortError') toast('Paylaşılamadı: ' + e.message); }
  },
  modalIndir() {
    hazirDosyalar.forEach((f, i) => setTimeout(() => Cikti.indir(f, f.name), i * 300));
    const A = D().ayarlar;
    if (A.eposta && !navigator.canShare?.({ files: hazirDosyalar })) {
      setTimeout(() => Cikti.eposta(A.eposta, 'Evraklarım', epostaMetni() + '\n\n(İndirilen PDF dosyalarını bu e-postaya ekleyin.)'), hazirDosyalar.length * 300 + 300);
    }
    toast(`${hazirDosyalar.length} PDF indiriliyor.`);
  },
  modalKapat: kapat,
  evYeni({ s }) {
    const S = sablonlar[s], e = { id: Store.id(), sablon: s, baslik: S.baslik ? S.baslik() : `${S.ad} – ${new Date().toLocaleDateString('tr-TR')}`,
      veri: S.yeni(), olusturma: Date.now(), guncelleme: Date.now() };
    D().evraklar.push(e); kaydet(); location.hash = '#/ev/' + e.id;
  },
  evKopyala({ id }) {
    const k = JSON.parse(JSON.stringify(ev(id)));
    k.id = Store.id(); k.baslik += ' (kopya)'; k.olusturma = k.guncelleme = Date.now();
    D().evraklar.push(k); kaydet(); render(); toast('Evrak kopyalandı.');
  },
  evSil({ id }) {
    if (!confirm('Bu evrak kalıcı olarak silinecek. Devam edilsin mi?')) return;
    D().evraklar = D().evraklar.filter(e => e.id !== id); kaydet();
    location.hash === '#/evraklarim' ? render() : (location.hash = '#/evraklarim');
  },
  evCikti({ id, t }) {
    const e = ev(id), s = sablonlar[e.sablon];
    t === 'word' ? Cikti.word(s.ad, s.belge(e), !!s.yatay?.(e), e.baslik) : Cikti.yazdir(s.ad, s.belge(e), !!s.yatay?.(e));
  },
  sinifYeni() {
    const s = { id: Store.id(), ad: '', liste: '' };
    D().siniflar.push(s); kaydet(); location.hash = '#/sinif/' + s.id;
  },
  sinifSil({ id }) {
    if (!confirm('Sınıf listesi silinecek. Bu listeyi kullanan oturma planları boş kalır. Devam edilsin mi?')) return;
    D().siniflar = D().siniflar.filter(s => s.id !== id); kaydet(); location.hash = '#/ogrenciler/siniflar';
  }
});
})();
