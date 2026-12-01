"""TYMM taslak çerçeve yıllık planlarını (xlsx) uygulamanın JSON biçimine dönüştürür.

Kullanım:  python3 tools/cerceve_donustur.py <xlsx klasörü> public/data/cerceve
Kaynak:    https://tymm.meb.gov.tr/taslak-cerceve-planlari  (ZIP'leri indirip açın)
Yalnızca Maarif Modeli biçimindeki sayfalar (alt başlıkta HAFTA + SÜREÇ BİLEŞENLERİ) alınır;
eski programa göre hazırlanmış sayfalar atlanır. Gerekir: pip install openpyxl
"""
import json, re, sys
from pathlib import Path
import openpyxl

DERSLER = [('TÜRK', 'TUR', 'Türkçe'), ('TURK', 'TUR', 'Türkçe'), ('MATEMAT', 'MAT', 'Matematik'),
           ('HAYAT', 'HAY', 'Hayat Bilgisi'), ('FEN', 'FEN', 'Fen Bilimleri'), ('SOSYAL', 'SOS', 'Sosyal Bilgiler')]
ATLA = ('HECCE', 'ADA YAY')  # yayınevine özel planlar

# Alt başlık hücresi -> alan adı (sıra önemli: ilk eşleşen kazanır)
# "BELİRLİ GÜN VE HAFTALAR" da HAFTA içerdiği için HAFTA'dan önce denetlenmeli
SUTUNLAR = [('BELİRLİ', 'gun'), ('HAFTA', 'hafta'), ('SAAT', 'saat'), ('ÖĞRENME ÇIKTI', 'cikti'), ('SÜREÇ', 'surec'),
            ('ÖLÇME', 'olcme'), ('SOSYAL', 'sdb'), ('DEĞER', 'deger'), ('OKURYAZAR', 'okur'),
            ('BELİRLİ', 'gun'), ('FARKLILA', 'fark'), ('ZENGİNLEŞ', 'fark'), ('OKUL TEMEL', 'otp'),
            ('METİN', 'konu'), ('İÇERİK', 'konu'), ('KONU', 'konu'), ('TEMA', 'tema'), ('ÜNİTE', 'tema'),
            ('ÖĞRENME ALANI', 'tema')]
# Ortaokul Türkçe: öğrenme çıktısı ve süreç bileşenleri aynı hücrede, beceri sütunlarına dağılmış
GOMULU = ('DİNLEME', 'OKUMA', 'KONUŞMA', 'YAZMA')
INTERN = ('fark', 'otp')  # her haftada tekrar eden uzun metinler bir kez saklanır

KOD = re.compile(r'([A-ZÇĞİÖŞÜ]{1,5}(?:\.[A-ZÇĞİÖŞÜ]{1,3})?(?:\.\d+){2,4}\.?)\s+')
MADDE = re.compile(r'(?:^|(?<=\s))([a-zçğıöşü])\)\s+')
HAFTA = re.compile(r'(\d+)\s*\.?\s*Hafta', re.I)


def temiz(s):
    if s is None:
        return ''
    s = str(s).replace('\xa0', ' ')
    s = re.sub(r'(\w)-\s*\n\s*(\w)', r'\1\2', s)  # satır sonunda bölünmüş kelimeler
    return re.sub(r'\s+', ' ', s).strip()


def ust(s):
    return str(s or '').replace('i', 'İ').upper()


def birlesikleri_doldur(ws):
    for m in list(ws.merged_cells.ranges):
        v = ws.cell(m.min_row, m.min_col).value
        ws.unmerge_cells(str(m))
        for r in range(m.min_row, m.max_row + 1):
            for c in range(m.min_col, m.max_col + 1):
                ws.cell(r, c).value = v


def alt_baslik(ws):
    for r in range(1, 12):
        hucre = [ust(ws.cell(r, c).value) for c in range(1, ws.max_column + 1)]
        surecli = any('SÜREÇ' in h and 'ÇIKTI' not in h for h in hucre)
        gomulu = [i + 1 for i, h in enumerate(hucre) if h.startswith(GOMULU)]
        if any('HAFTA' in h for h in hucre) and (surecli or len(gomulu) >= 2):
            harita = {'gomulu': [] if surecli else gomulu}
            for i, h in enumerate(hucre):
                if h == 'AY':
                    harita.setdefault('ay', i + 1)
                    continue
                if i + 1 in harita['gomulu']:
                    continue
                for anahtar, alan in SUTUNLAR:
                    if anahtar in h:
                        harita.setdefault(alan, i + 1)
                        break
            return r, harita
    return None, None


def ciktilari_ayir(metin):
    parcalar = KOD.split(temiz(metin))
    return [(parcalar[i].rstrip('.') + '.', parcalar[i + 1].strip(' ;,'))
            for i in range(1, len(parcalar), 2)]


def surec_gruplari(metin):
    """'a) .. b) .. a) ..' -> [['a) ..','b) ..'], ['a) ..']] (a) her yeni öğrenme çıktısını başlatır)."""
    parcalar = MADDE.split(temiz(metin))
    gruplar = []
    for i in range(1, len(parcalar), 2):
        harf, icerik = parcalar[i], parcalar[i + 1].strip()
        if not icerik:
            continue
        if harf == 'a' or not gruplar:
            gruplar.append([])
        gruplar[-1].append(f'{harf}) {icerik}')
    return gruplar


def ekle(liste, deger):
    if deger and deger not in liste:
        liste.append(deger)


def sayfa_coz(ws, ders_kod, ders_ad, kaynak):
    birlesikleri_doldur(ws)
    satir0, kol = alt_baslik(ws)
    if not kol or ('cikti' not in kol and not kol['gomulu']):
        return None
    baslik = temiz(ws.cell(1, 1).value) or temiz(ws.cell(2, 1).value)
    m = re.search(r'(\d+)\s*\.?\s*SINIF', ust(baslik)) or re.search(r'(\d+)', ws.title)
    sinif = m.group(1) if m else '?'
    yil = (re.search(r'(20\d\d-20\d\d)', baslik) or [None, ''])[1]

    oku = lambda r, alan: temiz(ws.cell(r, kol[alan]).value) if alan in kol else ''
    haftalar, metinler, cur, son_kod = [], {}, None, None
    madde_sahibi, belirsiz = {}, []  # süreç maddesi -> öğrenme çıktısı (tek çıktılı satırlardan öğrenilir)

    def kaydet(k, metin):
        if len(metin) > len(metinler.get(k, '')):
            metinler[k] = metin
        cur['_oc'].setdefault(k, [])

    def bagla(k, maddeler):
        for madde in maddeler:
            ekle(cur['_oc'].setdefault(k, []), madde)
            madde_sahibi.setdefault(madde, k)
    for r in range(satir0 + 1, ws.max_row + 1):
        dolu = [temiz(ws.cell(r, c).value) for c in range(1, ws.max_column + 1)]
        dolu = [d for d in dolu if d]
        if not dolu:
            continue
        hm = HAFTA.search(oku(r, 'hafta'))
        if not hm:
            if len(set(dolu)) == 1 and len(dolu) >= 3 and len(dolu[0]) < 90:
                if not haftalar or haftalar[-1].get('etiket') != dolu[0]:
                    haftalar.append({'etiket': dolu[0]})
                cur = None
            if cur is None:
                continue
        elif cur is None or int(hm.group(1)) != cur['no']:
            cur = {'no': int(hm.group(1)), 'ay': oku(r, 'ay'),
                   'tarih': temiz(oku(r, 'hafta').split(':', 1)[-1]), 'saat': oku(r, 'saat'),
                   '_l': {k: [] for k in ('tema', 'konu', 'olcme', 'sdb', 'deger', 'okur', 'gun', 'fark', 'otp')},
                   '_oc': {}}
            haftalar.append(cur)
            son_kod = None
        for alan in cur['_l']:
            if alan == 'gun' and 'gun' in kol:  # her satır ayrı bir belirli gün/hafta
                gunler = []
                for satir in str(ws.cell(r, kol['gun']).value or '').split('\n'):
                    t = temiz(satir)
                    # dipnotlar, tatil ve okul temelli planlama işaretleri gün/hafta değildir
                    if not t or t.startswith('*') or len(t) > 90 or re.search(r'OKUL TEMELL|TATİL', ust(t)):
                        continue
                    if gunler and (t[0] == '(' or t[0].islower()):  # "Öğretmenler Günü\n(24 Kasım)"
                        gunler[-1] += ' ' + t
                    else:
                        gunler.append(t)
                for t in gunler:
                    ekle(cur['_l']['gun'], re.sub(r'(\S)\(', r'\1 (', t))
            else:
                ekle(cur['_l'][alan], oku(r, alan))
        for c in kol['gomulu']:  # "KOD metin a) .. b) .." aynı hücrede
            for k, geri in ciktilari_ayir(ws.cell(r, c).value):
                kaydet(k, MADDE.split(geri)[0].strip(' ;,'))
                bagla(k, sum(surec_gruplari(geri), []))
        if 'cikti' not in kol:
            continue
        kodlar = ciktilari_ayir(ws.cell(r, kol['cikti']).value)
        for k, metin in kodlar:
            kaydet(k, metin)
        hedef = [k for k, _ in kodlar] or ([son_kod] if son_kod else [])
        gruplar = surec_gruplari(ws.cell(r, kol['surec']).value) if 'surec' in kol else []
        if hedef and gruplar:
            if len(hedef) == 1:
                bagla(hedef[0], sum(gruplar, []))
            else:
                belirsiz.append((cur, hedef, gruplar))
        if hedef:
            son_kod = hedef[-1]

    # Birden çok çıktının tek hücrede olduğu satırlar: maddenin sahibi başka haftadan biliniyorsa ona,
    # bilinmiyorsa sağdan hizalayarak bağla.
    for hafta, hedef, gruplar in belirsiz:
        cur = hafta
        for i, g in enumerate(gruplar):
            k = next((madde_sahibi[m] for m in g if m in madde_sahibi), None)
            if not k:
                k = hedef[max(0, len(hedef) - len(gruplar) + i)]
            bagla(k, g)

    ortak = []  # INTERN alanları: haftada metin yerine bu listedeki sıra numarası tutulur
    surec = {}  # öğrenme çıktısı -> tüm süreç bileşenleri; haftada yalnızca sıra numaraları tutulur
    for h in haftalar:
        if 'etiket' in h:
            continue
        for alan, liste in h.pop('_l').items():
            deger = ' / '.join(liste)
            if alan in INTERN:
                if not deger:
                    continue
                if deger not in ortak:
                    ortak.append(deger)
                deger = ortak.index(deger)
            h[alan] = deger
        h['oc'] = []
        for k, maddeler in h.pop('_oc').items():
            hepsi = surec.setdefault(k, [])
            for m in maddeler:
                ekle(hepsi, m)
            h['oc'].append([k, [hepsi.index(m) for m in maddeler]])
    if not any('no' in h for h in haftalar):
        return None
    for k in surec:  # süreç maddelerini a, b, c sırasına koy (sıra numaraları buna göre yeniden eşlenir)
        eski = surec[k][:]
        surec[k].sort(key=lambda m: 'abcçdefgğhıijklmnoöprsştuüvyz'.find(m[0]))
        yeni = {i: surec[k].index(m) for i, m in enumerate(eski)}
        for h in haftalar:
            for oc in h.get('oc', []):
                if oc[0] == k:
                    oc[1] = sorted(yeni[i] for i in oc[1])
    # Maarif Modeli çıktıları "-ebilme/-abilme" ile biter; önceki programın kazanımları "...yapar." biçimindedir
    bilme = sum(1 for m in metinler.values() if re.search(r'[ae]bilme\b', m))
    program = 'Maarif Modeli' if bilme * 2 > len(metinler) else 'Önceki program'
    return {'ders': ders_kod, 'dersAd': ders_ad, 'sinif': sinif, 'yil': yil, 'program': program,
            'baslik': baslik, 'kaynak': kaynak, 'ciktilar': metinler, 'surec': surec, 'ortak': ortak,
            'haftalar': haftalar}


def main(giris, cikis):
    cikis = Path(cikis)
    cikis.mkdir(parents=True, exist_ok=True)
    dizin = []
    for p in sorted(Path(giris).rglob('*.xlsx')):
        ad = ust(p.name)
        if any(a in ad for a in ATLA):
            continue
        ders = next(((k, n) for anahtar, k, n in DERSLER if anahtar in ad), None)
        if not ders:
            print('  atlandı (ders tanınmadı):', p.name)
            continue
        wb = openpyxl.load_workbook(p, data_only=True)
        for ws in wb.worksheets:
            plan = sayfa_coz(ws, *ders, p.name)
            if not plan:
                print(f'  atlandı (Maarif Modeli biçimi değil): {p.name} / {ws.title}')
                continue
            dosya = f"{plan['ders']}-{plan['sinif']}.json"
            (cikis / dosya).write_text(json.dumps(plan, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
            hafta = sum(1 for h in plan['haftalar'] if 'no' in h)
            dizin.append({'dosya': dosya, 'ders': plan['ders'], 'dersAd': plan['dersAd'], 'sinif': plan['sinif'],
                          'yil': plan['yil'], 'program': plan['program'], 'hafta': hafta,
                          'cikti': len(plan['ciktilar'])})
            print(f"  {dosya}: {hafta} hafta, {len(plan['ciktilar'])} öğrenme çıktısı ({plan['program']})")
    dizin.sort(key=lambda d: (d['ders'], int(d['sinif']) if d['sinif'].isdigit() else 99))
    (cikis / 'index.json').write_text(json.dumps({'kaynak': 'https://tymm.meb.gov.tr/taslak-cerceve-planlari',
                                                  'planlar': dizin}, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
