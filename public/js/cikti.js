// Belge çıktıları: yazdır/PDF, Word (.doc) ve e-posta.
const Cikti = (() => {
  const CSS = `
    body{font-family:"Times New Roman",Times,serif;font-size:11pt;color:#000}
    h2{text-align:center;font-size:14pt;margin:0 0 4pt}
    .alt{text-align:center;margin:0 0 12pt}
    h3{font-size:12pt;margin:14pt 0 6pt;border-bottom:1px solid #000}
    h4{font-size:11pt;margin:10pt 0 4pt}
    p{margin:3pt 0}
    table{border-collapse:collapse;width:100%;margin:4pt 0 8pt}
    th,td{border:1px solid #000;padding:3pt 4pt;vertical-align:top;text-align:left;font-size:10pt}
    th{background:#e8e8e8}
    ul,ol{margin:2pt 0 2pt 16pt;padding:0}
    .imza{height:26pt} .orta{text-align:center} .kucuk{font-size:9pt}
    .yogun th,.yogun td{font-size:7.5pt;padding:2pt 3pt}
    table.imzalar{margin-top:18pt} table.imzalar td{border:0;text-align:center;vertical-align:top}
    ul.oc{margin:0 0 0 12pt} ul.oc li{margin-bottom:2pt}`;

  const yon = yatay => yatay ? 'landscape' : 'portrait';

  function yazdir(baslik, govde, yatay) {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    const d = f.contentDocument;
    d.open();
    d.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${baslik}</title>
      <style>@page{size:A4 ${yon(yatay)};margin:1.5cm}${CSS}</style></head><body>${govde}</body></html>`);
    d.close();
    f.contentWindow.addEventListener('afterprint', () => setTimeout(() => f.remove(), 100));
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 200);
  }

  function word(baslik, govde, yatay, dosyaAdi) {
    const sayfa = yatay
      ? '@page WordSection1{size:841.9pt 595.3pt;mso-page-orientation:landscape;margin:1.5cm}'
      : '@page WordSection1{size:595.3pt 841.9pt;margin:1.5cm}';
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"><title>${baslik}</title><style>${CSS}${sayfa}div.WordSection1{page:WordSection1}</style></head>
      <body><div class="WordSection1">${govde}</div></body></html>`;
    indir(new Blob(['﻿', html], { type: 'application/msword' }), temizAd(dosyaAdi) + '.doc');
  }

  function indir(blob, ad) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = ad;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // Tarayıcı tek başına dosya ekleyemez; ekli gönderim için sunucu servisi gerekir (3. adım).
  function eposta(kime, konu, govde) {
    location.href = `mailto:${(kime || '').trim()}?subject=${encodeURIComponent(konu)}&body=${encodeURIComponent(govde)}`;
  }

  const temizAd = s => String(s).replace(/[^\p{L}\p{N}-]+/gu, '_').replace(/^_+|_+$/g, '');

  // ---- PDF (paylaş menüsü Word kabul etmez, PDF kabul eder) ----
  // Kütüphaneler uygulamayla birlikte sunulur (public/lib, MIT lisanslı; pdfmake 0.2.10, html-to-pdfmake 2.5.9)
  // ve yalnızca ilk PDF isteğinde yüklenir. Dış sunucuya istek yapılmaz; okul filtrelerinden ve çevrimdışılıktan etkilenmez.
  const KUTUPHANELER = ['lib/pdfmake/pdfmake.min.js', 'lib/pdfmake/vfs_fonts.js', 'lib/html-to-pdfmake/browser.js'];
  let pdfHazir = null;
  const betik = src => new Promise((ok, hata) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok;
    s.onerror = () => hata(new Error('PDF kütüphanesi yüklenemedi. Sayfayı yenileyip tekrar deneyin.'));
    document.head.appendChild(s);
  });
  function pdfYukle() {
    if (!pdfHazir) {
      pdfHazir = KUTUPHANELER.reduce((p, src) => p.then(() => betik(src)), Promise.resolve())
        .catch(e => { pdfHazir = null; throw e; });
    }
    return pdfHazir;
  }

  async function pdf(baslik, govde, yatay) {
    await pdfYukle();
    const icerik = window.htmlToPdfmake(govde, {
      tableAutoSize: true,
      defaultStyles: {
        h2: { fontSize: 12, bold: true, alignment: 'center', marginBottom: 4 },
        h3: { fontSize: 10.5, bold: true, marginTop: 10, marginBottom: 4 },
        h4: { fontSize: 9.5, bold: true, marginTop: 6, marginBottom: 3 },
        p: { margin: [0, 2, 0, 2] }, th: { bold: true, fillColor: '#eeeeee' },
        ul: { marginBottom: 3 }, ol: { marginBottom: 3 }, table: { marginBottom: 6 }
      }
    });
    // Genişliği belirtilmemiş tablolar (yalnızca 'auto') sayfa genişliğine yayılır; çerçevesiz imza tabloları hariç
    const yay = n => {
      if (Array.isArray(n)) return n.forEach(yay);
      if (!n || typeof n !== 'object') return;
      if (n.table && n.layout !== 'noBorders' && (n.table.widths || []).every(w => w === 'auto')) n.table.widths = n.table.widths.map(() => '*');
      Object.values(n).forEach(yay);
    };
    yay(icerik);
    const doc = {
      info: { title: baslik }, pageSize: 'A4', pageOrientation: yatay ? 'landscape' : 'portrait',
      pageMargins: [34, 34, 34, 34], content: icerik, defaultStyle: { fontSize: 9, lineHeight: 1.15 },
      styles: { alt: { alignment: 'center' }, orta: { alignment: 'center' }, kucuk: { fontSize: 8 }, yogun: { fontSize: 7 } }
    };
    return new Promise(ok => window.pdfMake.createPdf(doc).getBlob(ok));
  }

  return { yazdir, word, indir, eposta, pdf, dosyaAdi: temizAd };
})();
