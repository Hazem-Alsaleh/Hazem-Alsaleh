import { T } from './format';
import type { Change, Fields, Person, Rel } from './types';
import { EMPTY_FIELDS } from './types';

export type ApplyResult = { ok: true; people: Person[]; id: string } | { ok: false; error: string };

/**
 * Applies one change to the family and returns the new list (unchanged people keep their object identity).
 * When a link in the chain is missing (an uncle without a known father, say), "unknown" placeholder
 * parents are added so everyone stays connected; they can be filled in later.
 */
export function applyChange(people: Person[], ch: Change, newId: () => string): ApplyResult {
  const byId = new Map(people.map((p) => [p.id, p]));
  let out = people.slice();
  const upd = (pid: string, fn: (p: Person) => Partial<Person>) => {
    out = out.map((p) => {
      if (p.id !== pid) return p;
      const q = { ...p, ...fn(p) };
      byId.set(pid, q);
      return q;
    });
  };
  const add = (o: Partial<Person> & Pick<Person, 'gender' | 'name'>): Person => {
    const p: Person = { ...EMPTY_FIELDS, unknown: false, parents: [], spouses: [], ...o, id: newId() };
    out.push(p);
    byId.set(p.id, p);
    return p;
  };
  const famOf = (p: Person | undefined, k = 0): string => {
    if (!p || k > 12) return '';
    if (p.familyName) return p.familyName;
    return famOf(p.parents.map((i) => byId.get(i)).find((x) => x?.gender === 'm'), k + 1);
  };
  const parentsOf = (p: Person) => p.parents.map((i) => byId.get(i)).filter(Boolean) as Person[];
  const key = (x: Person) => x.parents.slice().sort().join(',');

  if (ch.kind === 'edit' || ch.kind === 'photo') {
    const t = byId.get(ch.pid);
    if (!t) return { ok: false, error: 'لم يعد هذا الشخص في الشجرة.' };
    upd(ch.pid, () => (ch.kind === 'photo' ? { photoPath: ch.photoPath } : { ...cleanFields(ch.fields), unknown: false }));
    return { ok: true, people: out, id: ch.pid };
  }
  if (ch.kind === 'del') {
    if (!byId.get(ch.pid)) return { ok: false, error: 'لم يعد هذا الشخص في الشجرة.' };
    out = out
      .filter((p) => p.id !== ch.pid)
      .map((p) => {
        if (!p.parents.includes(ch.pid) && !p.spouses.includes(ch.pid)) return p;
        return { ...p, parents: p.parents.filter((x) => x !== ch.pid), spouses: p.spouses.filter((x) => x !== ch.pid) };
      });
    return { ok: true, people: out, id: '' };
  }

  const a = byId.get(ch.anchor);
  if (!a) return { ok: false, error: 'لم يعد الشخص المرتبط بهذه الإضافة في الشجرة.' };
  const f = cleanFields(ch.fields);

  // Makes sure child c has a parent of gender g, adding an unknown one (shared with full siblings) if needed.
  const ensure = (cid: string, g: 'm' | 'f'): Person => {
    const c = byId.get(cid) as Person;
    const ps = parentsOf(c);
    const ex = ps.find((x) => x.gender === g);
    if (ex) return ex;
    const ph = add({ gender: g, name: T(g, 'غير معروف', 'غير معروفة'), unknown: true, familyName: g === 'm' ? famOf(c) : '' });
    const ck = key(c);
    out
      .filter((x) => x.id === c.id || (ck && key(x) === ck))
      .forEach((x) => upd(x.id, (p) => ({ parents: [...p.parents, ph.id] })));
    if (ps.length === 1) {
      upd(ph.id, () => ({ spouses: [ps[0].id] }));
      upd(ps[0].id, (p) => ({ spouses: [...p.spouses, ph.id] }));
    }
    return byId.get(ph.id) as Person;
  };

  let par: string[] = [];
  if (ch.rel === 'child') {
    par = [a.id];
    if (ch.otherParent && a.spouses.includes(ch.otherParent) && byId.get(ch.otherParent)) par.push(ch.otherParent);
  } else if (ch.rel === 'sibling') {
    if (!a.parents.length) ensure(a.id, 'm');
    par = (byId.get(a.id) as Person).parents.slice();
  } else if (ch.rel === 'uncleP' || ch.rel === 'uncleM') {
    const P = ensure(a.id, ch.rel === 'uncleP' ? 'm' : 'f');
    if (!P.parents.length) ensure(P.id, 'm');
    par = (byId.get(P.id) as Person).parents.slice();
  } else if (ch.rel === 'parent') {
    const ps = parentsOf(a);
    const same = ps.find((p) => p.gender === f.gender);
    if (same && same.unknown) {
      upd(same.id, () => ({ ...f, unknown: false }));
      return { ok: true, people: out, id: same.id };
    }
    if (same) return { ok: false, error: f.gender === 'm' ? 'لـ' + a.name + ' أب مسجَّل بالفعل.' : 'لـ' + a.name + ' أم مسجَّلة بالفعل.' };
    if (ps.length >= 2) return { ok: false, error: 'لـ' + a.name + ' أب وأم مسجَّلان بالفعل.' };
  }

  const p = add({ ...f });
  if (par.length) upd(p.id, () => ({ parents: par }));
  if (ch.rel === 'spouse') {
    upd(p.id, () => ({ spouses: [a.id] }));
    upd(a.id, (q) => ({ spouses: [...q.spouses, p.id] }));
  }
  if (ch.rel === 'parent') {
    const anchor = byId.get(a.id) as Person;
    const ps = parentsOf(anchor);
    const ak = key(anchor);
    out
      .filter((x) => x.id === anchor.id || (ak && key(x) === ak))
      .forEach((x) => upd(x.id, (q) => ({ parents: [...q.parents, p.id] })));
    if (ps.length === 1) {
      upd(p.id, () => ({ spouses: [ps[0].id] }));
      upd(ps[0].id, (q) => ({ spouses: [...q.spouses, p.id] }));
    }
  }
  return { ok: true, people: out, id: p.id };
}

/** Rows to write after a change: people whose object changed, and ids that disappeared. */
export function diffPeople(before: Person[], after: Person[]): { upserts: Person[]; deletes: string[] } {
  const old = new Map(before.map((p) => [p.id, p]));
  const now = new Set(after.map((p) => p.id));
  return {
    upserts: after.filter((p) => old.get(p.id) !== p),
    deletes: before.filter((p) => !now.has(p.id)).map((p) => p.id),
  };
}

export function cleanFields(f: Fields): Fields {
  const t = (s: string) => (s || '').trim();
  return {
    ...f,
    name: t(f.name),
    kunya: t(f.kunya),
    familyName: t(f.familyName),
    birthPlace: t(f.birthPlace),
    note: t(f.note),
    approx: !!f.approx && !!(f.birthYear || f.deathYear),
    deathYear: f.dead ? f.deathYear : null,
    deathMonth: f.dead ? f.deathMonth : null,
    deathDay: f.dead ? f.deathDay : null,
    city: f.dead ? '' : t(f.city),
    country: f.dead ? '' : f.country,
    phone: f.dead ? '' : t(f.phone),
  };
}

/** Checks a form before saving. Returns an error, a warning to confirm, or nothing. */
export function checkFields(
  people: Person[],
  f: Fields,
  ctx: { id?: string; anchor?: string; rel?: Rel; otherParent?: string },
  thisYear = new Date().getFullYear(),
): { error?: string; warning?: string } {
  if (!f.name.trim()) return { error: 'اكتب الاسم الأول.' };
  const b = f.birthYear;
  const d = f.dead ? f.deathYear : null;
  if (b && (b < 1700 || b > thisYear)) return { error: 'سنة الولادة غير صحيحة.' };
  if (d && (d < 1700 || d > thisYear)) return { error: 'سنة الوفاة غير صحيحة.' };
  if (b && d && d < b) return { error: 'سنة الوفاة قبل سنة الولادة.' };
  const md = (day: number | null, mon: number | null, yr: number | null, what: string) => {
    if (!day && !mon) return '';
    if (!day || !mon) return 'أكمل يوم ' + what + ' وشهرها، أو اتركهما فارغين.';
    if (day > new Date(yr || 2024, mon, 0).getDate()) return 'يوم ' + what + ' غير صحيح لهذا الشهر.';
    return '';
  };
  const e1 = md(f.birthDay, f.birthMonth, b, 'الولادة');
  if (e1) return { error: e1 };
  const e2 = f.dead ? md(f.deathDay, f.deathMonth, d, 'الوفاة') : '';
  if (e2) return { error: e2 };

  const byId = new Map(people.map((p) => [p.id, p]));
  const a = ctx.anchor ? byId.get(ctx.anchor) : undefined;
  let Ps: (Person | undefined)[] = [];
  let Ks: Person[] = [];
  if (ctx.id && byId.get(ctx.id)) {
    Ps = (byId.get(ctx.id) as Person).parents.map((i) => byId.get(i));
    Ks = people.filter((x) => x.parents.includes(ctx.id as string));
  } else if (a && ctx.rel === 'child') Ps = [a, ctx.otherParent ? byId.get(ctx.otherParent) : undefined];
  else if (a && ctx.rel === 'sibling') Ps = a.parents.map((i) => byId.get(i));
  else if (a && ctx.rel === 'parent') Ks = [a];
  const n = f.name.trim();
  const gap = (x: Person) => 'الفرق بين سنة ولادة ' + n + ' وسنة ولادة ' + x.name + ' أقل من ١٣ سنة.';
  for (const q of Ps) {
    if (!q || q.unknown) continue;
    if (b && q.birthYear && b - q.birthYear < 13) return { warning: gap(q) };
    if (b && q.dead && q.deathYear && b > q.deathYear + (q.gender === 'm' ? 1 : 0)) return { warning: 'سنة ولادة ' + n + ' بعد سنة وفاة ' + q.name + '.' };
  }
  for (const k of Ks) {
    if (!k.unknown && b && k.birthYear && k.birthYear - b < 13) return { warning: gap(k) };
  }
  return {};
}

export const REL_WORD: Record<Rel, [string, string]> = {
  parent: ['أب', 'أم'],
  spouse: ['زوج', 'زوجة'],
  child: ['ابن', 'ابنة'],
  sibling: ['أخ', 'أخت'],
  uncleP: ['عم', 'عمة'],
  uncleM: ['خال', 'خالة'],
};

export function relWord(rel: Rel, g: 'm' | 'f'): string {
  return REL_WORD[rel][g === 'f' ? 1 : 0];
}
