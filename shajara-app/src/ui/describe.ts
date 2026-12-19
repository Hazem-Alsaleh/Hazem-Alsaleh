import { COUNTRIES, dateText } from '@/domain/format';
import type { Family as Kin } from '@/domain/kinship';
import type { Change, Fields, Role } from '@/domain/types';
import { relWord } from '@/domain/changes';

export const ROLE_LABEL: Record<Role, string> = { owner: 'مالك العائلة', admin: 'مسؤول', member: 'عضو' };

const nameOf = (kin: Kin, id: string) => {
  const p = kin.get(id);
  if (!p) return 'شخص محذوف';
  return p.unknown ? 'شخص غير معروف' : p.name;
};

/** One line that says what a change does, e.g. «إضافة ابن لأحمد: سامر». */
export function describeChange(kin: Kin, ch: Change): string {
  switch (ch.kind) {
    case 'add':
      return `إضافة ${relWord(ch.rel, ch.fields.gender)} لـ${nameOf(kin, ch.anchor)}: ${ch.fields.name}`;
    case 'edit':
      return `تعديل بيانات ${nameOf(kin, ch.pid)}`;
    case 'photo':
      return `صورة جديدة لـ${nameOf(kin, ch.pid)}`;
    case 'del':
      return `حذف ${nameOf(kin, ch.pid)} من الشجرة`;
  }
}

const LABELS: Partial<Record<keyof Fields, string>> = {
  name: 'الاسم',
  kunya: 'الكنية',
  familyName: 'اسم العائلة',
  gender: 'الجنس',
  birthPlace: 'مكان الولادة',
  city: 'المدينة',
  country: 'البلد',
  phone: 'الهاتف',
  note: 'ملاحظة',
};

function birth(f: Fields) {
  return dateText(f.birthDay, f.birthMonth, f.birthYear, f.approx) || '—';
}
function death(f: Fields) {
  return f.dead ? dateText(f.deathDay, f.deathMonth, f.deathYear, f.approx) || 'متوفى' : 'على قيد الحياة';
}

/** The fields an edit changes, as [label, before, after]. */
export function diffFields(before: Fields | null, after: Fields): [string, string, string][] {
  const out: [string, string, string][] = [];
  const show = (k: keyof Fields, v: Fields[keyof Fields]) => {
    if (k === 'gender') return v === 'f' ? 'أنثى' : 'ذكر';
    if (k === 'country') return COUNTRIES[String(v)] ?? String(v || '—');
    return String(v || '—');
  };
  (Object.keys(LABELS) as (keyof Fields)[]).forEach((k) => {
    const a = before ? before[k] : '';
    const b = after[k];
    if ((a || '') !== (b || '')) out.push([LABELS[k] as string, before ? show(k, a) : '—', show(k, b)]);
  });
  const b0 = before ? birth(before) : '—';
  const b1 = birth(after);
  if (b0 !== b1) out.push(['الولادة', b0, b1]);
  const d0 = before ? death(before) : '—';
  const d1 = death(after);
  if (d0 !== d1) out.push(['الوفاة', d0, d1]);
  return out;
}
