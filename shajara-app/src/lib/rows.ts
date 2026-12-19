import type { Change, Fields, Member, Person, Proposal, Role } from '@/domain/types';

/** A row of public.people as Supabase returns it. */
export interface PersonRow {
  id: string;
  name: string;
  kunya: string;
  family_name: string;
  gender: 'm' | 'f';
  birth_year: number | null;
  birth_month: number | null;
  birth_day: number | null;
  approx: boolean;
  dead: boolean;
  death_year: number | null;
  death_month: number | null;
  death_day: number | null;
  birth_place: string;
  city: string;
  country: string;
  phone: string;
  note: string;
  photo_path: string;
  unknown: boolean;
  parents: string[] | null;
  spouses: string[] | null;
}

export function rowToPerson(r: PersonRow): Person {
  return {
    id: r.id,
    name: r.name ?? '',
    kunya: r.kunya ?? '',
    familyName: r.family_name ?? '',
    gender: r.gender === 'f' ? 'f' : 'm',
    birthYear: r.birth_year,
    birthMonth: r.birth_month,
    birthDay: r.birth_day,
    approx: !!r.approx,
    dead: !!r.dead,
    deathYear: r.death_year,
    deathMonth: r.death_month,
    deathDay: r.death_day,
    birthPlace: r.birth_place ?? '',
    city: r.city ?? '',
    country: r.country ?? '',
    phone: r.phone ?? '',
    note: r.note ?? '',
    photoPath: r.photo_path ?? '',
    unknown: !!r.unknown,
    parents: r.parents ?? [],
    spouses: r.spouses ?? [],
  };
}

export function personToRow(p: Person): PersonRow {
  return {
    id: p.id,
    name: p.name,
    kunya: p.kunya,
    family_name: p.familyName,
    gender: p.gender,
    birth_year: p.birthYear,
    birth_month: p.birthMonth,
    birth_day: p.birthDay,
    approx: p.approx,
    dead: p.dead,
    death_year: p.deathYear,
    death_month: p.deathMonth,
    death_day: p.deathDay,
    birth_place: p.birthPlace,
    city: p.city,
    country: p.country,
    phone: p.phone,
    note: p.note,
    photo_path: p.photoPath,
    unknown: p.unknown,
    parents: p.parents,
    spouses: p.spouses,
  };
}

export interface MemberRow {
  user_id: string;
  person_id: string | null;
  role: Role;
  joined_at: string;
}

export function rowToMember(r: MemberRow): Member {
  return { userId: r.user_id, personId: r.person_id, role: r.role, joinedAt: r.joined_at };
}

export interface ProposalRow {
  id: string;
  author: string | null;
  change: Change;
  status: Proposal['status'];
  reason: string;
  snapshot: Fields | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export function rowToProposal(r: ProposalRow): Proposal {
  return {
    id: r.id,
    author: r.author,
    change: r.change,
    status: r.status,
    reason: r.reason ?? '',
    snapshot: r.snapshot,
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
    createdAt: r.created_at,
  };
}

const MESSAGES: [RegExp, string][] = [
  [/not allowed/i, 'ليست لديك صلاحية لهذا.'],
  [/cannot delete a member card/i, 'لا يمكن حذف بطاقة مرتبطة بحساب أحد الأعضاء.'],
  [/invalid code/i, 'رمز الدعوة غير صحيح.'],
  [/person already linked/i, 'هذه البطاقة مرتبطة بحساب آخر.'],
  [/person not in family/i, 'هذه البطاقة ليست في هذه العائلة.'],
  [/proposal not pending/i, 'تم البتّ في هذا الاقتراح من قبل.'],
  [/transfer ownership first/i, 'انقل ملكية العائلة إلى عضو آخر أولًا.'],
  [/change too large/i, 'الاقتراح طويل جدًا.'],
  [/not signed in|JWT|session/i, 'انتهت الجلسة. سجّل الدخول من جديد.'],
  [/Token has expired|invalid.*otp|otp.*invalid/i, 'الرمز غير صحيح أو انتهت صلاحيته.'],
  [/rate limit|too many/i, 'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.'],
  [/Network request failed|Failed to fetch|fetch failed|network/i, 'تعذّر الاتصال. تحقّق من الإنترنت وحاول مجددًا.'],
  [/check constraint|violates/i, 'بعض البيانات غير صالحة. راجع الحقول وحاول مجددًا.'],
];

/** Turns a Supabase or network error into a short Arabic message. */
export function errorText(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e ?? '');
  for (const [re, msg] of MESSAGES) if (re.test(raw)) return msg;
  return 'حدث خطأ غير متوقع. حاول مجددًا.';
}
