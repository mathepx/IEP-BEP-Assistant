// Sınıf nöbet listesi: teneffüslerde sınıftan sorumlu nöbetçi öğrenciler. Sınıf listesinden sırayla (ya da
// karıştırılmış sırayla) her nöbet gününe belirlenen sayıda öğrenci atanır; hafta sonu, seçilmeyen günler ve
// atlanacak günler (tatiller; çerçeve plandaki tatil satırlarından eklenebilir) atlanır.
// Çıktı: haftalık çizelge (haftalar × günler) ya da günlük liste.
(() => {
'use strict';
const { h, fld, D, render, kaydet, toast, tarih } = App;

const GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
const GOREVLER = ['Teneffüste sınıfta kalır, sınıfın güvenliğini ve düzenini sağlar.', 'Tahtayı siler, ders araçlarını hazırlar.',
  'Pencereleri açarak sınıfı havalandırır, çıkışta ışıkları kapatır.', 'Sınıfın temiz ve düzenli kalmasına özen gösterir.'];
const AY = ['oca', 'şub', 'mar', 'nis', 'may', 'haz', 'tem', 'ağu', 'eyl', 'eki', 'kas', 'ara'];
const evrak = id => D().evraklar.find(x => x.id === id);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const gg = d => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
const tarihOku = s => { const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; };
const gunAdi = d => ['Pazar', ...GUNLER, 'Cumartesi'][d.getDay()];
const sinif = v => D().siniflar.find(s => s.id === v.sinifId);
// Sıra metnindeki öğrenciler; boşsa sınıf listesi sırası
const sira = v => App.satirlar(v.sira).length ? App.satirlar(v.sira) : App.sinifOgrencileri(sinif(v)).map(o => o.etiket);

// "16.11.2026" ya da "16.11.2026 - 20.11.2026" satırlarından atlanacak gün kümesi
function atlanacaklar(v) {
  const k = new Set();
  App.satirlar(v.atla).forEach(s => {
    const [a, b] = s.split(/\s*[-–]\s*/).map(tarihOku); // tarihlerde tire yok; her tire aralık ayıracıdır
    if (!a) return;
    for (let d = new Date(a); d <= (b || a); d.setDate(d.getDate() + 1)) k.add(iso(d));
  });
  return k;
}

// Nöbet günleri ve atanan öğrenciler
function cizelge(v) {
  const L = sira(v), kisi = Math.max(1, +v.kisi || 1), atla = atlanacaklar(v), gunler = [];
  const bas = v.baslangic && new Date(v.baslangic + 'T00:00'), bit = v.bitis && new Date(v.bitis + 'T00:00');
  if (!bas || !bit || !L.length || bit < bas) return gunler;
  let n = 0;
  for (let d = new Date(bas); d <= bit && gunler.length < 400; d.setDate(d.getDate() + 1)) {
    if (!v.gunler.includes(gunAdi(d)) || atla.has(iso(d))) continue;
    gunler.push({ d: new Date(d), ogrenciler: Array.from({ length: Math.min(kisi, L.length) }, () => L[n++ % L.length]) });
  }
  return gunler;
}

function haftalikTablo(v, G) {
  const sutun = GUNLER.concat('Cumartesi').filter(g => v.gunler.includes(g));
  const haftalar = new Map();
  G.forEach(x => {
    const pzt = new Date(x.d); pzt.setDate(pzt.getDate() - ((pzt.getDay() + 6) % 7));
    if (!haftalar.has(iso(pzt))) haftalar.set(iso(pzt), { pzt, gun: {} });
    haftalar.get(iso(pzt)).gun[gunAdi(x.d)] = x.ogrenciler;
  });
  return `<table><tr><th style="width:16%">Hafta</th>${sutun.map(g => `<th>${g}</th>`).join('')}</tr>
    ${[...haftalar.values()].map(w => { const cuma = new Date(w.pzt); cuma.setDate(cuma.getDate() + 4);
      return `<tr><td>${gg(w.pzt).slice(0, 5)} – ${gg(cuma).slice(0, 5)}</td>${sutun.map(g => `<td>${(w.gun[g] || []).map(h).join('<br>') || '—'}</td>`).join('')}</tr>`; }).join('')}</table>`;
}
const gunlukTablo = G => `<table><tr><th style="width:18%">Tarih</th><th style="width:16%">Gün</th><th>Nöbetçi öğrenciler</th></tr>
  ${G.map(x => `<tr><td>${gg(x.d)}</td><td>${gunAdi(x.d)}</td><td>${x.ogrenciler.map(h).join(', ')}</td></tr>`).join('')}</table>`;

function varsayilanTarihler() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7)); // bu ya da gelecek pazartesi
  const b = new Date(d); b.setDate(b.getDate() + 7 * 8 - 3); // 8 hafta sonraki cuma
  return { baslangic: iso(d), bitis: iso(b) };
}

App.sablonEkle({
  id: 'nobet', ad: 'Sınıf nöbet listesi', kategori: 'Sınıf yönetimi',
  aciklama: 'Teneffüste sınıftan sorumlu nöbetçi öğrenciler; sınıf listesinden sırayla, tatiller atlanarak.',
  yeni: () => ({ sinifId: D().siniflar[0]?.id || '', ...varsayilanTarihler(), gunler: [...GUNLER], kisi: '2', sira: '', atla: '',
    gorevler: GOREVLER.join('\n'), bicim: 'haftalik', not: '' }),
  duzenle(e) {
    const v = e.veri, L = sira(v), G = cizelge(v);
    return `<div class="card" data-ctx="ev:${e.id}"><h2>Sınıf ve tarihler</h2><div class="form">
      <label class="f">Sınıf listesi<select data-f="sinifId" data-r="1">${App.sinifSecenekleri(v.sinifId)}</select></label>
      ${fld('Günde kaç öğrenci', 'kisi', v.kisi, { sel: ['1', '2', '3', '4'], r: 1 })}
      ${fld('Başlangıç', 'baslangic', v.baslangic, { type: 'date', r: 1 })}${fld('Bitiş', 'bitis', v.bitis, { type: 'date', r: 1 })}
      <div class="full"><div class="lbl">Nöbet günleri</div><div class="chips">${[...GUNLER, 'Cumartesi'].map(g => `<button type="button" class="chip${v.gunler.includes(g) ? ' on' : ''}" data-a="nbGun" data-id="${e.id}" data-g="${g}">${g}</button>`).join('')}</div></div>
      ${fld('Atlanacak günler (her satıra bir tarih ya da aralık: 16.11.2026 - 20.11.2026)', 'atla', v.atla, { ta: 1, full: 1, rows: 3, r: 1, ph: '16.11.2026 - 20.11.2026\n29.10.2026' })}
      <div class="full row"><button class="btn sm" data-a="nbTatil" data-id="${e.id}">Ara tatil ve yarıyıl tatilini ekle</button>
        <span class="muted small">Çerçeve plandaki tatil tarihlerini ekler; resmî tatilleri ve okulunuza özel günleri siz ekleyin.</span></div>
    </div>
    ${!D().siniflar.length ? '<p class="notice" style="margin-top:14px">Önce <a href="#/ogrenciler/siniflar">Öğrenciler → Sınıf listeleri</a> bölümünden sınıfınızı ekleyin.</p>' : ''}</div>
    <div class="card" data-ctx="ev:${e.id}"><div class="row between"><h2>Nöbet sırası</h2>
      <div class="row"><button class="btn sm" data-a="nbSira" data-id="${e.id}" data-t="numara">Numaraya göre</button>
        <button class="btn sm" data-a="nbSira" data-id="${e.id}" data-t="karistir">Karıştır</button></div></div>
      <p class="muted small">Öğrenciler bu sırayla, her nöbet gününe ${h(v.kisi)} kişi olarak atanır; liste bitince başa dönülür. Satırların yerini değiştirerek sırayı düzenleyebilir, nöbet tutmayacak öğrenciyi silebilirsiniz.</p>
      ${fld('Sıra (her satıra bir öğrenci)', 'sira', v.sira || L.join('\n'), { ta: 1, rows: Math.min(14, Math.max(5, L.length)), r: 1 })}
    </div>
    <div class="card" data-ctx="ev:${e.id}"><h2>Görevler ve biçim</h2><div class="form">
      ${fld('Nöbetçi öğrencinin görevleri (her satıra bir görev)', 'gorevler', v.gorevler, { ta: 1, full: 1, rows: 4 })}
      ${fld('Çıktı biçimi', 'bicim', v.bicim, { sel: [['haftalik', 'Haftalık çizelge (haftalar × günler)'], ['gunluk', 'Günlük liste (tarih tarih)']], r: 1 })}
      ${fld('Not (belgede görünür)', 'not', v.not, { ph: 'Örn. Nöbetçi öğrenci gelmezse sıradaki öğrenci nöbet tutar.' })}
    </div>
    <p class="muted small" style="margin:12px 0 0">${G.length ? `${G.length} nöbet günü, ${new Set(G.flatMap(x => x.ogrenciler)).size} öğrenci.` : 'Sınıf, tarih ve gün seçince çizelge oluşur.'}</p></div>`;
  },
  belge(e) {
    const v = e.veri, G = cizelge(v), s = sinif(v), A = D().ayarlar;
    return `<h2>${h((s?.ad || '').toLocaleUpperCase('tr'))} SINIFI NÖBETÇİ ÖĞRENCİ LİSTESİ</h2>
    <p class="alt">${h(A.okul)}<br>${tarih(v.baslangic)} – ${tarih(v.bitis)}</p>
    ${App.satirlar(v.gorevler).length ? `<p><b>Nöbetçi öğrencinin görevleri:</b></p><ul>${App.satirlar(v.gorevler).map(g => `<li>${h(g)}</li>`).join('')}</ul>` : ''}
    ${G.length ? (v.bicim === 'gunluk' ? gunlukTablo(G) : haftalikTablo(v, G)) : '<p>Çizelge için sınıf, tarih aralığı ve nöbet günleri seçin.</p>'}
    ${v.not ? `<p class="kucuk">${h(v.not)}</p>` : ''}
    <table class="imzalar" data-pdfmake='{"layout":"noBorders"}'><tr><td></td><td><br>${h(A.adSoyad)}<br>Sınıf Öğretmeni</td></tr></table>`;
  }
});

Object.assign(App.eylem, {
  nbGun({ id, g }) {
    const e = evrak(id), G = e.veri.gunler, k = G.indexOf(g);
    k < 0 ? G.push(g) : G.splice(k, 1);
    e.guncelleme = Date.now(); kaydet(); render();
  },
  nbSira({ id, t }) {
    const e = evrak(id), L = App.sinifOgrencileri(sinif(e.veri));
    if (!L.length) return toast('Önce sınıf listesi seçin.');
    const s = t === 'numara' ? [...L].sort((a, b) => (+a.no || 0) - (+b.no || 0)) : [...L].sort(() => Math.random() - 0.5);
    e.veri.sira = s.map(o => o.etiket).join('\n'); e.guncelleme = Date.now(); kaydet(); render();
  },
  // Çerçeve plandaki "… TATİLİ: 16- 20 Kasım 2026" satırlarından tarih aralıkları
  async nbTatil({ id }) {
    const e = evrak(id), dizin = await Cerceve.liste();
    if (!dizin.length) return toast('Çerçeve planlar yüklenemedi.');
    // Tatil satırları her planda yok; ilk bulunan planı kullan (tatil takvimi tüm derslerde aynı)
    let p = null;
    for (const d of dizin) {
      const aday = await Cerceve.plan(d.dosya);
      if (aday.haftalar.some(w => w.etiket && /TATİL/i.test(w.etiket))) { p = aday; break; }
    }
    if (!p) return toast('Çerçeve planlarda tatil tarihi bulunamadı; tarihleri elle ekleyin.');
    const eklenecek = [];
    p.haftalar.filter(w => w.etiket && /TATİL/i.test(w.etiket)).forEach(w => {
      const m = /(\d{1,2})\s*([^\d\s–-]+)?\s*[–-]\s*(\d{1,2})\s+([^\d\s]+)\s+(\d{4})/u.exec(w.etiket);
      if (!m) return;
      const ay2 = AY.indexOf(m[4].toLocaleLowerCase('tr').slice(0, 3)), ay1 = m[2] ? AY.indexOf(m[2].toLocaleLowerCase('tr').slice(0, 3)) : ay2;
      if (ay1 < 0 || ay2 < 0) return;
      const y2 = +m[5], y1 = ay1 > ay2 ? y2 - 1 : y2;
      eklenecek.push(`${gg(new Date(y1, ay1, +m[1]))} - ${gg(new Date(y2, ay2, +m[3]))}`);
    });
    const mevcut = App.satirlar(e.veri.atla), yeni = eklenecek.filter(x => !mevcut.includes(x));
    if (!yeni.length) return toast(eklenecek.length ? 'Tatiller zaten ekli.' : 'Çerçeve planda tatil tarihi bulunamadı.');
    e.veri.atla = [...mevcut, ...yeni].join('\n'); e.guncelleme = Date.now(); kaydet(); render();
    toast(`${yeni.length} tatil aralığı eklendi.`);
  }
});
})();
