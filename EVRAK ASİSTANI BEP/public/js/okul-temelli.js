// Okul temelli planlama (OTP): isteğe bağlı etkinlik planı. Çerçeve plandaki OTP saatlerinden ("3+(2)*" ya da
// tüm hafta) oluşturulur; o ayın belirli gün ve haftalarını, önceki OTP'den bu yana işlenen öğrenme çıktılarını
// ve okul profilini (Ayarlar: fiziki imkânlar, yakın çevre) kullanır. TYMM'ye göre akış: ihtiyacın belirlenmesi →
// etkinlik → etkinin değerlendirilmesi. Kayıtlar dersPlanlari içinde tur:'otp' olarak tutulur (js/ders-plani.js düzenler).
(() => {
'use strict';
const { h, fld, toast, kaydet, D, render } = App;

const IMKANLAR = ['Okul bahçesi', 'Spor salonu', 'Kütüphane', 'Fen laboratuvarı', 'Bilişim sınıfı', 'Görsel sanatlar atölyesi',
  'Müzik sınıfı', 'Konferans salonu', 'Akıllı tahta', 'İnternet erişimi', 'Ekim-dikim alanı', 'Sergi alanı / pano'];
// tymm.meb.gov.tr/okul-temelli-planlama ve çerçeve planlardaki OTP açıklamasında sayılan çalışma türleri
const TURLER = ['Araştırma ve gözlem', 'Sosyal etkinlik', 'Proje çalışması', 'Yerel çalışma', 'Okuma etkinliği', 'Okul dışı öğrenme etkinliği'];
const IHTIYACLAR = ['Öğrenme çıktılarının pekiştirilmesi', 'Öğrenme eksiklerinin giderilmesi', 'Zenginleştirme', 'Sosyal-duygusal gelişim',
  'Okuma alışkanlığı', 'Yakın çevreyi tanıma', 'Belirli gün ve haftaların anlamı', 'Kaynaştırma öğrencilerinin etkin katılımı'];
const AYLAR = ['EYLÜL', 'EKİM', 'KASIM', 'ARALIK', 'OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN'];

const chip = (f, v, dizi) => `<button type="button" class="chip${(dizi || []).includes(v) ? ' on' : ''}" data-a="chip" data-f="${f}" data-v="${h(v)}">${h(v)}</button>`;
const liste = d => d.length ? `<ul>${d.map(x => `<li>${h(x)}</li>`).join('')}</ul>` : '—';
const cevre = () => (D().ayarlar.yakinCevre || '').split(',').map(s => s.trim()).filter(Boolean);

// ---------- OTP haftaları ----------
// "3+(2)*" -> '2', "2+1*" -> '1', "OKUL TEMELLİ PLANLAMA*" -> 'tam', normal hafta -> null
function otpSaat(s) {
  if (/OKUL TEMELL/i.test(s || '')) return 'tam';
  const m = /\(?(\d+)\)?\s*\*/.exec(s || '');
  return m ? m[1] : null;
}
const aylari = ay => AYLAR.filter(a => (ay || '').toLocaleUpperCase('tr').includes(a));

// Düz haftalardan (Cerceve.hafta ya da yıllık plan haftaları) OTP dönemlerini çıkarır.
function donemler(haftalar) {
  const W = haftalar.filter(w => w.no);
  const normal = W.find(w => !otpSaat(w.saat) && /\d/.test(w.saat || ''));
  const haftalik = normal ? normal.saat.match(/\d+/g).reduce((s, x) => s + +x, 0) : '';
  const sonuc = [];
  let onceki = -1;
  W.forEach((w, i) => {
    const s = otpSaat(w.saat);
    if (!s) return;
    const aylar = aylari(w.ay);
    const gunler = [...new Set(W.filter(x => aylari(x.ay).some(a => aylar.includes(a)))
      .flatMap(x => (x.gun || '').split(/\s*\/\s*/)).map(t => t.trim()).filter(t => t.length > 3))];
    const oc = new Map();
    W.slice(onceki + 1, i + 1).forEach(x => (x.ciktilar || []).forEach(c => { if (!oc.has(c.kod)) oc.set(c.kod, JSON.parse(JSON.stringify(c))); }));
    sonuc.push({ no: w.no, ay: w.ay, tarih: w.tarih, saat: s === 'tam' ? String(haftalik) : s, tam: s === 'tam', gunler, ciktilar: [...oc.values()] });
    onceki = i;
  });
  return sonuc;
}
const donemEtiketi = d => `${d.no}. hafta · ${d.tarih} · ${d.saat ? d.saat + ' saat' : ''}${d.tam ? ' (tüm hafta)' : ''}`;

// ---------- Taslak ----------
function taslak(p) {
  const A = D().ayarlar;
  // Uzun listede kodları tek tek yazmak yerine belgedeki 4. bölüme atıf yapılır
  const kodlar = p.ciktilar.length > 6 ? 'işlenen öğrenme çıktıları' : p.ciktilar.map(c => c.kod.replace(/\.$/, '')).join(', ');
  const buyuk = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  const gun = p.gunler[0], yer = p.mekanlar.filter(m => m !== 'Sınıf')[0];
  const yakin = cevre()[0];
  const cumleler = {
    'Araştırma ve gözlem': `Öğrenciler gruplar hâlinde ${yer ? yer.toLocaleLowerCase('tr') + ' ortamında' : 'okul çevresinde'} gözlem yapar; gözlemlerini ${p.dersAd} dersinde öğrendikleriyle ilişkilendirerek gözlem formuna kaydeder ve sınıfla paylaşır.`,
    'Sosyal etkinlik': `${gun ? gun + ' kapsamında ' : ''}öğrencilerin hazırladığı sunum, drama veya sergiyle ${yer ? yer.toLocaleLowerCase('tr') + ' ortamında' : 'sınıfta'} bir etkinlik düzenlenir; her öğrenciye bir görev verilir.`,
    'Proje çalışması': `Öğrenciler ${kodlar || 'işlenen öğrenme çıktıları'} ile ilişkili, gerçek yaşamdan bir probleme dayalı küçük bir proje veya ürün hazırlar; ürünler ${A.imkanlar?.includes('Sergi alanı / pano') ? 'okul sergi alanında' : 'sınıf panosunda'} sergilenir.`,
    'Yerel çalışma': `${yakin ? yakin + ' başta olmak üzere ' : ''}yakın çevrenin kültürel, doğal ve ekonomik özellikleri araştırılır; bulgular ${p.dersAd} dersi konularıyla ilişkilendirilir.`,
    'Okuma etkinliği': `${p.mekanlar.includes('Kütüphane') ? 'Okul kütüphanesinde' : 'Sınıf kitaplığından seçilen kitaplarla'} ${gun ? gun + ' ile ilgili ' : ''}metinler okunur; okunanlar üzerine soru-cevap, özetleme ve paylaşım yapılır.`,
    'Okul dışı öğrenme etkinliği': `${yakin || 'Yakın çevredeki uygun bir öğrenme ortamına'}${yakin ? ' ziyaret edilir' : ' gezi düzenlenir'}; öğrenciler gezi öncesi hazırladıkları sorulara yanıt arar, gezi sonrası izlenimlerini ürüne dönüştürür.`
  };
  const disari = p.turler.includes('Okul dışı öğrenme etkinliği') || p.turler.includes('Yerel çalışma');
  return {
    konu: p.konu || `${gun || p.dersAd} ${(p.turler[0] || 'etkinlik').toLocaleLowerCase('tr')}`,
    hazirlik: [
      p.ihtiyaclar.length ? `Belirlenen ihtiyaç: ${p.ihtiyaclar.join(', ').toLocaleLowerCase('tr')}.` : '',
      `Etkinliğin amacı, süresi ve görev dağılımı öğrencilerle birlikte planlanır${gun ? `; ${gun} hakkında kısa bir söyleşi yapılır` : ''}.`,
      A.okulNotu ? `Okulun fiziki şartları dikkate alınmıştır (${A.okulNotu.replace(/\.$/, '')}).` : '',
      disari ? 'Okul dışı çalışma için idare onayı, veli izinleri ve güvenlik önlemleri önceden alınır.' : ''
    ].filter(Boolean).join(' '),
    uygulama: [
      ...p.turler.map(t => '• ' + buyuk(cumleler[t])),
      p.ciktilar.length ? `\nEtkinlik, ${p.ciktilar.length > 6 ? '4. bölümdeki öğrenme çıktılarıyla' : kodlar + ' öğrenme çıktılarıyla'} ilişkilendirilerek pekiştirilir.` : '',
      p.bep.length ? 'Kaynaştırma öğrencilerine etkinlikte görev verilir; uyarlamalar aşağıda belirtilmiştir.' : ''
    ].filter(Boolean).join('\n') || '• (Etkinlik türü seçin ve taslağı yeniden oluşturun.)',
    kapanis: 'Öğrenciler etkinlikte öğrendiklerini ve yaşadıklarını paylaşır; ürünler ve gözlemler sınıfça değerlendirilir. Öğrencilerin önerileri bir sonraki okul temelli planlama için not edilir.',
    olcme: `Gözlem formu, öğrenci ürünleri ve öz değerlendirme formuyla etkinliğin belirlenen ihtiyacı${p.ihtiyaclar.length ? ` (${p.ihtiyaclar.join(', ').toLocaleLowerCase('tr')})` : ''} karşılama düzeyi değerlendirilir. Sonuçlar zümre öğretmenler kurulunda paylaşılır ve sonraki planlamada dikkate alınır.`
  };
}

function yeniOtp(kaynak, d) {
  const A = D().ayarlar;
  const p = {
    tur: 'otp', id: Store.id(), ders: kaynak.ders, dersAd: kaynak.dersAd, sinif: kaynak.sinif, sube: kaynak.sube || '',
    yil: kaynak.yil, okul: kaynak.okul || A.okul, ogretmen: kaynak.ogretmen || A.adSoyad, mudur: kaynak.mudur || '',
    haftaNo: d.no, tarih: d.tarih, ay: d.ay, sure: d.saat ? `${d.saat} ders saati` : '', tema: 'Okul temelli planlama', konu: '',
    ciktilar: d.ciktilar, kavramlar: '', materyaller: '', zumreKarari: '',
    ihtiyaclar: ['Öğrenme çıktılarının pekiştirilmesi'], ihtiyacNot: '', turler: ['Proje çalışması'],
    gunSecenekleri: d.gunler, gunler: [], mekanlar: ['Sınıf'],
    hazirlik: '', uygulama: '', kapanis: '', olcme: '', fark: '', pab: '', gun: '', bep: [],
    olusturma: Date.now(), guncelleme: Date.now()
  };
  Object.assign(p, taslak(p));
  D().dersPlanlari.push(p); kaydet(); location.hash = '#/dersplani/' + p.id;
}

// ---------- Düzenleyici kartı (ders-plani.js sayfasına eklenir) ----------
function kart(p) {
  const A = D().ayarlar;
  const ortamlar = ['Sınıf', ...(A.imkanlar || []), ...cevre()];
  return `<div class="card" data-ctx="dp:${p.id}"><h2>Okul temelli planlama</h2>
    <p class="muted small">Okul temelli planlama, zümre öğretmenler kurulunun kararlaştırdığı araştırma-gözlem, sosyal etkinlik, proje, yerel çalışma ve okuma etkinliklerine ayrılan süredir. Seçimlerinizi yapıp taslağı oluşturun; metinleri aşağıda düzenleyebilirsiniz.</p>
    <div class="lbl">1. İhtiyaç (neden bu etkinlik?)</div>
    <div class="chips">${IHTIYACLAR.map(x => chip('ihtiyaclar', x, p.ihtiyaclar)).join('')}</div>
    <div style="margin-top:8px">${fld('İhtiyaçla ilgili not', 'ihtiyacNot', p.ihtiyacNot, { ta: 1, rows: 2, ph: 'Örn. Sınavda sayı karşılaştırmada yanlışlar yoğun.' })}</div>
    <div class="lbl" style="margin-top:12px">2. Etkinlik türü</div>
    <div class="chips">${TURLER.map(x => chip('turler', x, p.turler)).join('')}</div>
    <div class="lbl" style="margin-top:12px">3. ${h(p.ay || 'Bu ay')} ayının belirli gün ve haftaları</div>
    <div class="chips">${(p.gunSecenekleri || []).length ? p.gunSecenekleri.map(x => chip('gunler', x, p.gunler)).join('') : '<span class="muted small">Çerçeve planda bu ay için belirli gün ve hafta yok.</span>'}</div>
    <div class="lbl" style="margin-top:12px">4. Öğrenme ortamı</div>
    <div class="chips">${ortamlar.map(x => chip('mekanlar', x, p.mekanlar)).join('')}</div>
    ${(A.imkanlar || []).length || cevre().length ? '' : '<p class="muted small">İpucu: <a href="#/ayarlar">Ayarlar → Okul profili</a> bölümünde okulunuzun imkânlarını ve yakın çevresini girerseniz burada seçenek olarak çıkar.</p>'}
    <div class="row" style="margin-top:14px"><button class="btn primary" data-a="otpTaslak" data-id="${p.id}">Taslağı seçimlerime göre yaz</button></div>
  </div>`;
}

// ---------- Belge ----------
function belge(p) {
  const { satirlar, bepTablosu } = App.dp;
  const satir = (b, d) => d ? `<tr><th style="width:26%">${b}</th><td>${d}</td></tr>` : '';
  const A = D().ayarlar;
  return `<h2>OKUL TEMELLİ PLANLAMA ETKİNLİK PLANI</h2><p class="alt">${h(p.okul)}<br>${h(p.yil)} Eğitim Öğretim Yılı</p>
  <h3>1. Genel Bilgiler</h3>
  <table>${satir('Ders / Sınıf / Şube', `${h(p.dersAd)} · ${h(p.sinif)}. sınıf ${h(p.sube)}`)}
    ${satir('Hafta / Tarih', `${p.haftaNo}. hafta · ${h(p.tarih)}`)}${satir('Süre', h(p.sure))}
    ${satir('Etkinlik adı', h(p.konu))}${satir('Zümre öğretmenler kurulu kararı', h(p.zumreKarari))}</table>
  <h3>2. İhtiyacın Belirlenmesi</h3>${liste(p.ihtiyaclar)}${p.ihtiyacNot ? `<p>${satirlar(p.ihtiyacNot)}</p>` : ''}
  <h3>3. Etkinlik Türü ve Öğrenme Ortamı</h3>
  <table>${satir('Etkinlik türü', h(p.turler.join(', ')) || '—')}${satir('Öğrenme ortamı', h(p.mekanlar.join(', ')) || '—')}
    ${satir('Belirli gün ve haftalar', h(p.gunler.join(', ')))}${satir('Okulun fiziki şartları', h(A.okulNotu))}
    ${satir('Araç-gereç ve materyaller', h(p.materyaller))}</table>
  <h3>4. İlişkili Öğrenme Çıktıları</h3>${App.ciktiHtml(p.ciktilar)}
  <h3>5. Uygulama Süreci</h3>
  <table>${satir('Hazırlık', satirlar(p.hazirlik))}${satir('Uygulama', satirlar(p.uygulama))}${satir('Kapanış', satirlar(p.kapanis))}</table>
  <h3>6. Etkinliğin Değerlendirilmesi</h3><p>${satirlar(p.olcme) || '—'}</p>
  ${bepTablosu(p, 7)}
  <table class="imzalar" data-pdfmake='{"layout":"noBorders"}'><tr><td><br><br>${h(p.ogretmen)}<br>Ders Öğretmeni</td>
    <td>UYGUNDUR<br>……<br><br>${h(p.mudur)}<br>Okul Müdürü</td></tr></table>`;
}

// ---------- Planlar sayfası kartı ----------
function planlarKarti() {
  return `<div class="card"><h2>Okul temelli planlama <span class="badge">İsteğe bağlı</span></h2>
    <p class="muted small">Çerçeve plandaki okul temelli planlama saatleri için okulunuzun imkânlarına ve o ayın belirli gün ve haftalarına uygun etkinlik planı hazırlayın.</p>
    <div class="form">
      <label class="f">Ders ve sınıf<select id="otpPlan"><option value="">Seçin</option>${App.planSecenekleri()}</select></label>
      <label class="f">Okul temelli planlama haftası<select id="otpDonem" disabled><option>Önce ders seçin</option></select></label>
    </div>
    <div class="row" style="margin-top:12px"><button class="btn primary" data-a="otpOlustur">+ Etkinlik planı oluştur</button></div>
  </div>`;
}

const donemOnbellek = {};
async function cerceveDonemleri(dosya) {
  if (!donemOnbellek[dosya]) {
    const c = await Cerceve.plan(dosya);
    donemOnbellek[dosya] = donemler(c.haftalar.filter(w => w.no).map(w => Cerceve.hafta(c, w)));
  }
  return donemOnbellek[dosya];
}

document.addEventListener('change', async e => {
  if (e.target.id !== 'otpPlan') return;
  const s = document.getElementById('otpDonem');
  if (!e.target.value) { s.disabled = true; s.innerHTML = '<option>Önce ders seçin</option>'; return; }
  const ds = await cerceveDonemleri(e.target.value);
  s.innerHTML = ds.length ? ds.map(d => `<option value="${d.no}">${h(donemEtiketi(d))}</option>`).join('') : '<option value="">Bu planda okul temelli planlama haftası yok</option>';
  s.disabled = !ds.length;
});

// Ayarlar sayfasına okul profili kartı
App.ayarEkleri.push(() => {
  const A = D().ayarlar;
  return `<div class="card" data-ctx="ayar"><h2>Okul profili</h2>
    <p class="muted small">Okul temelli planlama taslakları bu bilgilere göre hazırlanır.</p>
    <div class="lbl">Okulun fiziki imkânları</div>
    <div class="chips">${IMKANLAR.map(x => chip('imkanlar', x, A.imkanlar)).join('')}</div>
    <div class="form" style="margin-top:14px">
      ${fld('Yakın çevredeki öğrenme ortamları (virgülle ayırın)', 'yakinCevre', A.yakinCevre, { full: 1, ph: 'Örn. halk kütüphanesi, şehir müzesi, mahalle parkı, itfaiye' })}
      ${fld('Fiziki şartlarla ilgili not', 'okulNotu', A.okulNotu, { ta: 1, full: 1, rows: 2, ph: 'Örn. Bahçe küçük, spor salonu yok, ikili öğretim yapılıyor.' })}
    </div>
  </div>`;
});

App.otp = { kart, belge, planlarKarti, donemler, otpSaat };

Object.assign(App.eylem, {
  async otpOlustur() {
    const dosya = document.getElementById('otpPlan').value, no = +document.getElementById('otpDonem').value;
    if (!dosya || !no) return toast('Ders ve okul temelli planlama haftası seçin.');
    const c = await Cerceve.plan(dosya), d = (await cerceveDonemleri(dosya)).find(x => x.no === no);
    yeniOtp(c, d);
  },
  otpYilliktan({ id, no }) {
    const y = D().yillikPlanlar.find(x => x.id === id), d = donemler(y.haftalar).find(x => x.no === +no);
    yeniOtp(y, d);
  },
  otpTaslak({ id }) {
    const p = D().dersPlanlari.find(x => x.id === id);
    if ((p.hazirlik || p.uygulama) && !confirm('Hazırlık, uygulama, kapanış ve değerlendirme metinleri seçimlerinize göre yeniden yazılacak. Elle yaptığınız değişiklikler kaybolur. Devam edilsin mi?')) return;
    const t = taslak(p);
    if (p.konu) delete t.konu;
    Object.assign(p, t); p.guncelleme = Date.now(); kaydet(); render(); toast('Taslak güncellendi.');
  }
});
})();
