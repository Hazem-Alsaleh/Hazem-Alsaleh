import type { Gender, Person } from './types';

const AR = '٠١٢٣٤٥٦٧٨٩';

/** Western digits to Arabic-Indic digits. */
export function ar(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => AR[Number(d)]);
}

/** Arabic-Indic and Persian digits to Western digits. */
export function en(v: string | null | undefined): string {
  return String(v ?? '')
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function parseIntSafe(v: string | null | undefined): number | null {
  const n = parseInt(en(v).replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export const T = <A>(g: Gender, m: A, f: A): A => (g === 'f' ? f : m);

export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

export const COUNTRIES: Record<string, string> = {
  sy: 'سوريا', tr: 'تركيا', de: 'ألمانيا', no: 'النرويج', se: 'السويد', nl: 'هولندا', lb: 'لبنان', jo: 'الأردن', iq: 'العراق', sa: 'السعودية', ae: 'الإمارات', xx: 'بلد آخر',
};

/** «١٢ آذار ١٩٨٠», «نحو ١٩٨٠», or '' */
export function dateText(day: number | null, month: number | null, year: number | null, approx = false): string {
  const dm = day && month ? ar(day) + ' ' + MONTHS[month - 1] : '';
  const y = year ? (approx && !dm ? 'نحو ' : '') + ar(year) : '';
  return [dm, y].filter(Boolean).join(' ');
}

export function yearsText(p: Person): string {
  const A = p.approx ? 'نحو ' : '';
  if (p.dead) return (p.birthYear ? A + ar(p.birthYear) : '؟') + ' – ' + (p.deathYear ? (p.birthYear ? '' : A) + ar(p.deathYear) : '؟');
  return p.birthYear ? 'مواليد ' + A + ar(p.birthYear) : '';
}

export function placeText(p: Pick<Person, 'city' | 'country'>): string {
  const c = COUNTRIES[p.country];
  if (p.city) return p.city + (c && p.country !== 'xx' ? '، ' + c : '');
  return c || '';
}

/** Counted noun in Arabic: one, two, 3–10, 11+. */
export function count(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  return ar(n) + ' ' + (n <= 10 ? few : many);
}

/** Loose Arabic matching for search: no diacritics, unified alef/ya/ta marbuta. */
export function normalize(t: string): string {
  return en(t)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase();
}

export function agoText(iso: string | null, now = Date.now()): string {
  if (!iso) return '';
  const h = Math.floor((now - new Date(iso).getTime()) / 36e5);
  if (h < 1) return 'قبل قليل';
  if (h < 24) return 'قبل ' + count(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
  const d = Math.floor(h / 24);
  if (d === 1) return 'أمس';
  return 'قبل ' + count(d, 'يوم', 'يومين', 'أيام', 'يومًا');
}
