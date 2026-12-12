#!/usr/bin/env python3
"""Build web/data/places.txt, the offline list of the world's places for the location search.

Source: GeoNames (https://www.geonames.org), licensed CC BY 4.0. Download these three files from
https://download.geonames.org/export/dump/ and pass their paths:

    python3 scripts/build_places.py cities5000.zip admin1CodesASCII.txt alternateNamesV2.zip

cities5000 holds every place with at least 5,000 people (about 70,000). alternateNamesV2.zip is
large (about 200 MB); only its Arabic names for these places are read, streamed, never unpacked.

Output, UTF-8 text:
  line 1  #salati-places <version> · <credit>
  line 2  IANA time zones, joined by |
  line 3  regions (first-level divisions), joined by |, written as CC.code=name
  then one place per line, most populous first:
          name \t arabic name \t country code \t region index \t latitude \t longitude \t time-zone index
"""
import collections, io, re, sys, zipfile

VERSION = 1
CREDIT = 'GeoNames (geonames.org), CC BY 4.0'

# Arabic names the app already used for these cities (name|country -> Arabic), kept as they were.
KEEP = {
    'Damascus|SY': 'دمشق', 'Aleppo|SY': 'حلب', 'Homs|SY': 'حمص', 'Hama|SY': 'حماة', 'Latakia|SY': 'اللاذقية',
    'Tartus|SY': 'طرطوس', 'Idlib|SY': 'إدلب', 'Deir ez-Zor|SY': 'دير الزور', 'Ar Raqqah|SY': 'الرقة',
    'Daraa|SY': 'درعا', 'As Suwayda|SY': 'السويداء', 'Al Hasakah|SY': 'الحسكة', 'Al Qamishli|SY': 'القامشلي',
    'Beirut|LB': 'بيروت', 'Amman|JO': 'عمّان', 'Jerusalem|IL': 'القدس', 'Baghdad|IQ': 'بغداد', 'Cairo|EG': 'القاهرة',
    'Makkah|SA': 'مكة المكرمة', 'Madinah|SA': 'المدينة المنورة', 'Riyadh|SA': 'الرياض', 'Dubai|AE': 'دبي',
    'Doha|QA': 'الدوحة', 'Kuwait City|KW': 'الكويت', 'Istanbul|TR': 'إسطنبول', 'Gaziantep|TR': 'غازي عنتاب',
    'Ankara|TR': 'أنقرة', 'Berlin|DE': 'برلين', 'Hamburg|DE': 'هامبورغ', 'Munich|DE': 'ميونخ', 'Vienna|AT': 'فيينا',
    'Amsterdam|NL': 'أمستردام', 'Brussels|BE': 'بروكسل', 'Paris|FR': 'باريس', 'London|GB': 'لندن',
    'Copenhagen|DK': 'كوبنهاغن', 'Stockholm|SE': 'ستوكهولم', 'Gothenburg|SE': 'غوتنبرغ', 'Malmö|SE': 'مالمو',
    'Oslo|NO': 'أوسلو', 'Bergen|NO': 'برغن', 'Trondheim|NO': 'تروندهايم', 'Stavanger|NO': 'ستافانغر',
    'Drammen|NO': 'درامن', 'Kristiansand|NO': 'كريستيانساند', 'Fredrikstad|NO': 'فريدريكستاد', 'Tromsø|NO': 'ترومسو',
    'Helsinki|FI': 'هلسنكي', 'Toronto|CA': 'تورونتو',
}
LATIN = re.compile('[A-Za-z\u00C0-\u024F]')
TASH = re.compile('[\u064B-\u0652\u0640]')
# invisible direction marks and zero-width characters that some names carry
BIDI = re.compile('[' + ''.join(map(chr, [*range(0x200B, 0x2010), *range(0x202A, 0x202F), *range(0x2066, 0x206A), 0xFEFF])) + ']')


def arabic_names(alt_zip, ids):
    by = collections.defaultdict(list)
    za = zipfile.ZipFile(alt_zip)
    member = next(n for n in za.namelist() if n.startswith('alternateNamesV2'))
    with za.open(member) as f:
        for raw in io.TextIOWrapper(f, encoding='utf-8'):
            p = raw.rstrip('\n').split('\t')
            if len(p) > 3 and p[2] == 'ar' and p[1] in ids and not LATIN.search(p[3]):
                q = (p + [''] * 8)[:8]
                by[p[1]].append((q[3], q[4] == '1', q[6] == '1' or q[7] == '1'))
    # preferred first, then current names (not colloquial or historic), then without diacritics, then shorter
    return {i: min(c, key=lambda x: (not x[1], x[2], bool(TASH.search(x[0])), len(x[0])))[0] for i, c in by.items()}


def main(cities_zip, admin1_txt, alt_zip, out='web/data/places.txt'):
    z = zipfile.ZipFile(cities_zip)
    rows = [l.split('\t') for l in z.read(z.namelist()[0]).decode('utf-8').splitlines() if l]
    ar = arabic_names(alt_zip, {r[0] for r in rows})
    regions = {}
    for l in open(admin1_txt, encoding='utf-8'):
        p = l.rstrip('\n').split('\t')
        if len(p) > 1: regions[p[0]] = p[1]
    rows.sort(key=lambda r: -int(r[14] or 0))
    tzs, rgs, lines = {}, {}, []
    clean = lambda s: BIDI.sub('', s).replace('\t', ' ').replace('|', '/').strip()
    for r in rows:
        name, cc, tz = clean(r[1]), r[8], r[17]
        if not name or not tz: continue
        a = KEEP.get(f'{name}|{cc}') or ar.get(r[0], '')
        rk = f'{cc}.{r[10]}'
        ri = '' if rk not in regions else str(rgs.setdefault(rk, len(rgs)))
        ti = tzs.setdefault(tz, len(tzs))
        lines.append('\t'.join([name, clean(a), cc, ri, f'{float(r[4]):.3f}'.rstrip('0').rstrip('.'), f'{float(r[5]):.3f}'.rstrip('0').rstrip('.'), str(ti)]))
    reg_line = '|'.join(f'{k}={clean(regions[k])}' for k in sorted(rgs, key=rgs.get))
    with open(out, 'w', encoding='utf-8') as o:
        o.write(f'#salati-places {VERSION} · {CREDIT}\n')
        o.write('|'.join(sorted(tzs, key=tzs.get)) + '\n')
        o.write(reg_line + '\n')
        o.write('\n'.join(lines) + '\n')
    print(f'{len(lines)} places, {sum(1 for l in lines if l.split(chr(9))[1])} with an Arabic name, '
          f'{len(tzs)} time zones, {len(rgs)} regions -> {out}')


if __name__ == '__main__':
    main(*sys.argv[1:])
