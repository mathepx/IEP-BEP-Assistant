// Kurul tutanakları (zümre, şube öğretmenler kurulu) için ortak tutanak motoru.
// Gündem maddeleri düzenlenebilir; her maddenin görüşme metni için uygulamadaki verilerden öneri üretilir
// (yıllık planlar, okul temelli planlama haftaları, rubrikler, şubenin BEP'li öğrencileri). Metinler taslaktır.
(() => {
'use strict';
const { h, fld, D, render, kaydet, tarih, egitimYili, ciktiAd } = App;

const DONEMLER = ['Eğitim öğretim yılı başı', '1. dönem ortası', '1. dönem sonu', '2. dönem başı', '2. dönem ortası', '2. dönem sonu'];
const SINIFLAR = Array.from({ length: 12 }, (_, i) => String(i + 1));

const yillikOzet = () => D().yillikPlanlar.map(y => {
  const otp = App.otp ? App.otp.donemler(y.haftalar).map(d => d.no + '.') : [];
  return `${y.dersAd} ${y.sinif}. sınıf yıllık planı TYMM taslak çerçeve planı esas alınarak incelendi${otp.length ? `; okul temelli planlama için ${otp.join(', ')} haftalar belirlendi` : ''}.`;
}).join(' ');
const gunOzet = () => {
  const g = [...new Set(D().yillikPlanlar.flatMap(y => y.haftalar.flatMap(w => (w.gun || '').split(' / ')).filter(Boolean)))];
  return g.length ? `${g.slice(0, 8).join(', ')}${g.length > 8 ? ' vb.' : ''} belirli gün ve haftalarda ilgili etkinliklerin yapılmasına karar verildi.` : '';
};
const bepSayisi = () => new Set(D().bepler.map(b => b.ogrenciId)).size;
const subeOgrencileri = v => D().ogrenciler.filter(o => String(o.sinif) === String(v.sinif) && (o.sube || '').toLocaleUpperCase('tr') === (v.sube || '').toLocaleUpperCase('tr'));

function tutanakSablonu(t) {
  const yeni = () => {
    const A = D().ayarlar;
    const v = { okul: A.okul, yil: egitimYili(), donem: DONEMLER[0], tarih: '', saat: '', yer: 'Öğretmenler odası', no: '1',
      baskan: A.adSoyad, mudur: '', gundem: t.gundem.join('\n'), gorusmeler: [], kararlar: t.kararlar.join('\n'),
      katilimcilar: A.adSoyad ? `${A.adSoyad} - ${A.gorev || ''}` : '', ...(t.ekVarsayilan ? t.ekVarsayilan(A) : {}) };
    doldur(v);
    return v;
  };
  // Boş görüşme metinlerine öneri yazar
  function doldur(v) {
    App.satirlar(v.gundem).forEach((g, i) => {
      if ((v.gorusmeler[i] || '').trim()) return;
      const o = t.oneriler.find(x => x.anahtar.test(g));
      v.gorusmeler[i] = o ? o.metin(v) : '';
    });
  }
  return {
    id: t.id, ad: t.ad, kategori: 'Kurullar ve toplantılar', aciklama: t.aciklama, yeni,
    baslik: () => `${t.ad} – ${new Date().toLocaleDateString('tr-TR')}`,
    doldur,
    duzenle(e) {
      const v = e.veri, gundem = App.satirlar(v.gundem);
      return `<div class="card" data-ctx="ev:${e.id}"><h2>Toplantı bilgileri</h2><div class="form">
        ${fld('Okul', 'okul', v.okul)}${fld('Eğitim öğretim yılı', 'yil', v.yil)}
        ${t.kurulAlanlari(v)}
        ${fld('Toplantı dönemi', 'donem', v.donem, { sel: DONEMLER })}${fld('Toplantı no', 'no', v.no)}
        ${fld('Tarih', 'tarih', v.tarih, { type: 'date' })}${fld('Saat', 'saat', v.saat, { type: 'time' })}
        ${fld('Yer', 'yer', v.yer)}${fld(t.baskanEtiketi, 'baskan', v.baskan)}
        ${fld('Okul müdürü (onay)', 'mudur', v.mudur)}
      </div></div>
      <div class="card" data-ctx="ev:${e.id}"><h2>Gündem</h2>
        ${fld('Gündem maddeleri (her satıra bir madde)', 'gundem', v.gundem, { ta: 1, rows: Math.max(6, gundem.length + 1), r: 1 })}
      </div>
      <div class="card" data-ctx="ev:${e.id}"><div class="row between"><h2>Gündem maddelerinin görüşülmesi</h2>
        <button class="btn sm" data-a="tutanakOner" data-id="${e.id}">Boş maddelere öneri yaz</button></div>
        <p class="muted small">Öneriler uygulamadaki planlarınızdan ve öğrenci kayıtlarından üretilir; toplantıda konuşulanlara göre düzenleyin.</p>
        <div class="form">${gundem.map((g, i) => fld(`${i + 1}. ${g}`, `gorusmeler.${i}`, v.gorusmeler[i] || '', { ta: 1, full: 1, rows: 3 })).join('')}</div>
      </div>
      <div class="card" data-ctx="ev:${e.id}"><h2>Kararlar ve katılımcılar</h2><div class="form">
        ${fld('Alınan kararlar (her satıra bir karar)', 'kararlar', v.kararlar, { ta: 1, full: 1, rows: 6 })}
        ${fld('Katılımcılar (her satıra "Ad Soyad - Görevi")', 'katilimcilar', v.katilimcilar, { ta: 1, full: 1, rows: 5, ph: 'Ayşe Yılmaz - 1/A Sınıf Öğretmeni' })}
      </div></div>`;
    },
    belge(e) {
      const v = e.veri, gundem = App.satirlar(v.gundem);
      const kisiler = App.satirlar(v.katilimcilar).map(s => { const [ad, ...g] = s.split(/\s+[-–]\s+/); return [ad, g.join(' - ')]; });
      return `<h2>${h(v.yil)} EĞİTİM ÖĞRETİM YILI<br>${h((v.okul || '').toLocaleUpperCase('tr'))}<br>${h(t.baslikSatiri(v))} TOPLANTI TUTANAĞI</h2>
      <table><tr><th>Toplantı no</th><td>${h(v.no)}</td><th>Dönem</th><td>${h(v.donem)}</td></tr>
        <tr><th>Tarih / Saat</th><td>${tarih(v.tarih)} ${h(v.saat)}</td><th>Yer</th><td>${h(v.yer)}</td></tr></table>
      <h3>GÜNDEM</h3><ol>${gundem.map(g => `<li>${h(g)}</li>`).join('')}</ol>
      <h3>GÜNDEM MADDELERİNİN GÖRÜŞÜLMESİ</h3>
      ${gundem.map((g, i) => `<p><b>${i + 1}. ${h(g)}:</b> ${h(v.gorusmeler[i] || '')}</p>`).join('')}
      <h3>ALINAN KARARLAR</h3><ol>${App.satirlar(v.kararlar).map(k => `<li>${h(k)}</li>`).join('')}</ol>
      <h3>KATILIMCILAR</h3>
      <table><tr><th style="width:40%">Adı Soyadı</th><th>Görevi</th><th style="width:22%">İmza</th></tr>
        ${kisiler.map(([ad, g]) => `<tr><td>${h(ad)}</td><td>${h(g)}</td><td class="imza"></td></tr>`).join('')}</table>
      <p class="orta" style="margin-top:14pt">UYGUNDUR<br>…/…/20…<br><br><br>${h(v.mudur)}<br>Okul Müdürü</p>`;
    }
  };
}

const ortakOneriler = [
  { anahtar: /açılış|yoklama/i, metin: v => `Toplantı ${v.baskan || 'kurul başkanı'} başkanlığında açıldı ve yoklama yapıldı.` },
  { anahtar: /önceki toplantı/i, metin: () => 'Bir önceki toplantıda alınan kararlar okundu; uygulama durumları değerlendirildi.' },
  { anahtar: /dilek|temenni|kapanış/i, metin: () => 'Dilek ve temenniler alındı; toplantı iyi dileklerle sona erdi.' },
  { anahtar: /özel eğitim|bep|kaynaştırma|bütünleştirme/i, metin: v => v.sube !== undefined ? subeOzet(v)
      : `Zümrede özel eğitim ihtiyacı olan ${bepSayisi() || '…'} öğrenci için BEP geliştirme birimince hazırlanan bireyselleştirilmiş eğitim programlarının derslerde uygulanmasına ve öğrencilerin gelişiminin izlenmesine devam edileceği belirtildi.` }
];
function subeOzet(v) {
  const L = subeOgrencileri(v);
  if (!L.length) return 'Şubede özel eğitim ihtiyacı olan öğrenci kaydı bulunmamaktadır.';
  return L.map(o => {
    const b = D().bepler.filter(x => x.ogrenciId === o.id).sort((x, y) => y.guncelleme - x.guncelleme)[0];
    const ram = o.ramGecerlilik && o.ramGecerlilik < new Date().toISOString().slice(0, 10) ? ' RAM raporunun süresi dolduğundan velinin yönlendirilmesine karar verildi.' : '';
    return `${ciktiAd(o)} (${o.tani || 'tanı belirtilmemiş'}) için ${b ? `hazırlanan BEP (${b.alanlar.map(App.dersAdi).join(', ')}) gözden geçirildi; derslerde uyarlamalara devam edilecektir.` : 'BEP hazırlanması gerektiği belirtildi.'}${ram}`;
  }).join(' ');
}

App.sablonEkle(tutanakSablonu({
  id: 'zumre', ad: 'Zümre öğretmenler kurulu tutanağı',
  aciklama: 'Gündem, görüşmeler, kararlar ve imza listesi; planlarınızdan öneriler.',
  baskanEtiketi: 'Zümre başkanı',
  ekVarsayilan: () => ({ kurul: '' }),
  kurulAlanlari: v => fld('Zümre (ders / sınıf düzeyi)', 'kurul', v.kurul, { ph: 'Örn. 3. Sınıflar, Matematik' }) + '<span></span>',
  baslikSatiri: v => `${(v.kurul || '').toLocaleUpperCase('tr')} ZÜMRE ÖĞRETMENLER KURULU`,
  gundem: ['Açılış ve yoklama', 'Bir önceki toplantıda alınan kararların değerlendirilmesi',
    'Türkiye Yüzyılı Maarif Modeli öğretim programlarının incelenmesi',
    'Yıllık planların incelenmesi ve okul temelli planlama çalışmalarının belirlenmesi',
    'Ölçme ve değerlendirme uygulamalarının planlanması (ortak sınavlar, performans görevleri, projeler)',
    'Özel eğitim ihtiyacı olan öğrenciler ve BEP çalışmaları', 'Belirli gün ve haftalarda yapılacak etkinlikler',
    'Dilek, temenniler ve kapanış'],
  kararlar: ['Yıllık planların TYMM taslak çerçeve planları esas alınarak uygulanmasına,',
    'Okul temelli planlama çalışmalarının belirlenen haftalarda yapılmasına,',
    'Performans görevi ve projelerde ortak dereceli puanlama anahtarlarının kullanılmasına,',
    'Özel eğitim ihtiyacı olan öğrenciler için BEP\'lerde belirtilen uyarlamaların derslerde uygulanmasına karar verildi.'],
  oneriler: [...ortakOneriler,
    { anahtar: /öğretim program/i, metin: () => 'Türkiye Yüzyılı Maarif Modeli öğretim programlarının yaklaşımı, öğrenme çıktıları ve süreç bileşenleri incelendi.' },
    { anahtar: /yıllık plan|okul temelli/i, metin: () => yillikOzet() || 'Yıllık planlar TYMM taslak çerçeve planları esas alınarak incelendi; okul temelli planlama haftaları belirlendi.' },
    { anahtar: /ölçme|değerlendirme/i, metin: () => {
      const r = D().evraklar.filter(e => e.sablon === 'rubrik' || e.sablon === 'kontrol').map(e => e.baslik);
      return `Ortak sınavlar, performans görevleri ve projeler planlandı.${r.length ? ` Hazırlanan ölçme araçları (${r.join(', ')}) incelendi ve ortak kullanılmasına karar verildi.` : ''}`;
    } },
    { anahtar: /belirli gün/i, metin: () => gunOzet() || 'Belirli gün ve haftalarda yapılacak etkinlikler planlandı.' }]
}));

App.sablonEkle(tutanakSablonu({
  id: 'sok', ad: 'Şube öğretmenler kurulu (ŞÖK) tutanağı',
  aciklama: 'Şubenin başarı, devam ve davranış durumu; şubedeki BEP\'li öğrenciler otomatik gelir.',
  baskanEtiketi: 'Kurul başkanı',
  // Sınıf öğretmeninin genellikle tek şubesi olur: kayıtlı ilk öğrencinin sınıf/şubesiyle başla
  ekVarsayilan: () => { const o = D().ogrenciler.find(x => x.sinif); return { sinif: o?.sinif || '1', sube: o?.sube || 'A' }; },
  kurulAlanlari: v => fld('Sınıf', 'sinif', v.sinif, { sel: SINIFLAR }) + fld('Şube', 'sube', v.sube),
  baslikSatiri: v => `${v.sinif}/${(v.sube || '').toLocaleUpperCase('tr')} ŞUBE ÖĞRETMENLER KURULU`,
  gundem: ['Açılış ve yoklama', 'Bir önceki toplantıda alınan kararların değerlendirilmesi',
    'Şubenin genel başarı durumunun değerlendirilmesi', 'Öğrencilerin devam ve davranış durumlarının değerlendirilmesi',
    'Özel eğitim ihtiyacı olan (kaynaştırma/bütünleştirme) öğrencilerin durumu ve BEP\'lerin değerlendirilmesi',
    'Öğrenci başarısını artırmak için derslerde ortak tutum belirlenmesi', 'Dilek, temenniler ve kapanış'],
  kararlar: ['Başarısı düşük öğrenciler için destekleme ve yetiştirme çalışmaları yapılmasına,',
    'Devamsızlığı olan öğrencilerin velileriyle görüşülmesine,',
    'Özel eğitim ihtiyacı olan öğrencilerin BEP\'lerinde belirtilen uyarlamaların tüm derslerde uygulanmasına karar verildi.'],
  oneriler: [...ortakOneriler,
    { anahtar: /başarı durumu/i, metin: () => 'Şubenin genel başarı durumu ders bazında değerlendirildi; başarıyı olumsuz etkileyen etkenler görüşüldü.' },
    { anahtar: /devam|davranış/i, metin: () => 'Öğrencilerin devam-devamsızlık ve davranış durumları değerlendirildi.' },
    { anahtar: /ortak tutum/i, metin: () => 'Öğrenci başarısını artırmak için ödev, geri bildirim ve sınıf kurallarında ortak tutum belirlendi.' }]
}));

App.eylem.tutanakOner = ({ id }) => {
  const e = D().evraklar.find(x => x.id === id);
  App.sablon(e.sablon).doldur(e.veri); e.guncelleme = Date.now(); kaydet(); render();
  App.toast('Boş maddelere öneri yazıldı.');
};
})();
