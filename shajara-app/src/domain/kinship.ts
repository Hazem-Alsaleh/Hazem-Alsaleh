import { T } from './format';
import type { Person } from './types';

export type Group = 'mine' | 'father' | 'mother' | 'inlaw' | 'other';
export interface Relation {
  label: string;
  group: Group;
  /** generations up from me to the common ancestor */
  a: number;
  /** generations down from the common ancestor to them */
  b: number;
}

interface Up {
  d: number;
  first: Person | null;
  below: Person | null;
}

/** Index over a family that answers "who is X to me?" in Syrian Arabic kinship words. */
export class Family {
  readonly byId: Map<string, Person>;
  readonly me: Person;
  private kidsMap = new Map<string, Person[]>();
  private relCache = new Map<string, Relation>();
  private upCache = new Map<string, Map<string, Up>>();

  constructor(readonly people: Person[], meId: string | null) {
    this.byId = new Map(people.map((p) => [p.id, p]));
    this.me = (meId && this.byId.get(meId)) || people[0];
    people.forEach((p) =>
      p.parents.forEach((pid) => {
        const list = this.kidsMap.get(pid) ?? [];
        list.push(p);
        this.kidsMap.set(pid, list);
      }),
    );
    this.kidsMap.forEach((list) => list.sort(byBirth));
  }

  get(id: string | null | undefined): Person | undefined {
    return id ? this.byId.get(id) : undefined;
  }

  parentsOf(p: Person | undefined): Person[] {
    return p ? (p.parents.map((i) => this.byId.get(i)).filter(Boolean) as Person[]) : [];
  }

  fatherOf(p: Person | undefined): Person | undefined {
    return this.parentsOf(p).find((x) => x.gender === 'm');
  }

  motherOf(p: Person | undefined): Person | undefined {
    return this.parentsOf(p).find((x) => x.gender === 'f');
  }

  spousesOf(p: Person | undefined): Person[] {
    return p ? (p.spouses.map((i) => this.byId.get(i)).filter(Boolean) as Person[]) : [];
  }

  kidsOf(p: Person | undefined): Person[] {
    return p ? this.kidsMap.get(p.id) ?? [] : [];
  }

  siblingsOf(p: Person): Person[] {
    const seen = new Map<string, Person>();
    this.parentsOf(p).forEach((pp) => this.kidsOf(pp).forEach((k) => k.id !== p.id && seen.set(k.id, k)));
    return [...seen.values()].sort(byBirth);
  }

  familyNameOf(p: Person | undefined, depth = 0): string {
    if (!p || depth > 12) return '';
    return p.familyName || this.familyNameOf(this.fatherOf(p), depth + 1);
  }

  /** «يوسف محمد الحسن»; placeholders read «والد يوسف (غير معروف)». */
  fullName(p: Person): string {
    if (p.unknown) {
      const kid = this.kidsOf(p).find((k) => !k.unknown);
      return (kid ? T(p.gender, 'والد ', 'والدة ') + kid.name : p.name) + ' (' + T(p.gender, 'غير معروف', 'غير معروفة') + ')';
    }
    const fa = this.fatherOf(p);
    return [p.name, fa && !fa.unknown ? fa.name : '', this.familyNameOf(p)].filter(Boolean).join(' ');
  }

  /** «يوسف بن محمد بن أحمد الحسن» */
  nasab(p: Person): string {
    const parts = [p.name];
    let cur: Person | undefined = p;
    for (let i = 0; i < 7; i++) {
      const fa = this.fatherOf(cur);
      if (!fa || fa.unknown) break;
      parts.push((i === 0 ? T(p.gender, 'بن', 'بنت') : 'بن') + ' ' + fa.name);
      cur = fa;
    }
    const fam = this.familyNameOf(p);
    return parts.join(' ') + (fam ? ' ' + fam : '');
  }

  private up(startId: string): Map<string, Up> {
    const cached = this.upCache.get(startId);
    if (cached) return cached;
    const m = new Map<string, Up>([[startId, { d: 0, first: null, below: null }]]);
    const queue = [startId];
    while (queue.length) {
      const cur = queue.shift() as string;
      const info = m.get(cur) as Up;
      if (info.d > 10) continue;
      this.parentsOf(this.byId.get(cur)).forEach((p) => {
        if (m.has(p.id)) return;
        m.set(p.id, { d: info.d + 1, first: cur === startId ? p : info.first, below: this.byId.get(cur) ?? null });
        queue.push(p.id);
      });
    }
    this.upCache.set(startId, m);
    return m;
  }

  private blood(X: Person): Relation | null {
    const me = this.me;
    const ancMe = this.up(me.id);
    const ancX = this.up(X.id);
    let best: { c: string; a: number; b: number } | null = null;
    ancX.forEach((xi, cid) => {
      const mi = ancMe.get(cid);
      if (!mi) return;
      if (!best || mi.d + xi.d < best.a + best.b) best = { c: cid, a: mi.d, b: xi.d };
    });
    if (!best) return null;
    const { a, b, c } = best as { c: string; a: number; b: number };
    const g = X.gender;
    const mi = ancMe.get(c) as Up;
    const xi = ancX.get(c) as Up;
    const pat = mi.first ? mi.first.gender === 'm' : true;
    const sideWord = pat ? 'أبي' : 'أمي';
    const U = xi.below || X;
    const group: Group = a <= 1 ? 'mine' : pat ? 'father' : 'mother';
    let label: string;
    if (a === 0 && b === 0) label = 'أنا';
    else if (a === 0) label = b === 1 ? T(g, 'ابني', 'ابنتي') : b === 2 ? T(g, 'حفيدي', 'حفيدتي') : 'من أحفادي';
    else if (b === 0) {
      if (a === 1) label = T(g, 'أبي', 'أمي');
      else if (a === 2) label = T(g, 'جدي', 'جدتي') + (pat ? ' لأبي' : ' لأمي');
      else if (a === 3) label = T(g, 'جدّ ', 'جدّة ') + sideWord;
      else label = 'من الأجداد';
    } else if (a === 1) {
      const sw = T(U.gender, 'أخي', 'أختي');
      const shared = X.parents.filter((i) => me.parents.includes(i));
      const half = b === 1 && me.parents.length === 2 && X.parents.length === 2 && shared.length === 1;
      const halfWord = half ? (this.byId.get(shared[0])?.gender === 'f' ? ' من أمي' : ' من أبي') : '';
      if (b === 1) label = T(g, 'أخي', 'أختي') + halfWord;
      else if (b === 2) label = T(g, 'ابن ', 'بنت ') + sw;
      else label = 'من أحفاد ' + sw;
    } else if (a === 2) {
      const uw = pat ? T(U.gender, 'عمي', 'عمتي') : T(U.gender, 'خالي', 'خالتي');
      if (b === 1) label = uw;
      else if (b === 2) label = T(g, 'ابن ', 'بنت ') + uw;
      else label = 'من ذرية ' + uw;
    } else if (a === 3) {
      const G = mi.below;
      const uw = (G && G.gender === 'm' ? T(U.gender, 'عم ', 'عمة ') : T(U.gender, 'خال ', 'خالة ')) + sideWord;
      if (b === 1) label = uw;
      else if (b === 2) label = T(g, 'ابن ', 'بنت ') + uw;
      else label = 'من ذرية ' + uw;
    } else label = 'قريب من جهة ' + (pat ? 'الأب' : 'الأم');
    return { label, group, a, b };
  }

  /** What X is to me, e.g. «عمي», «بنت خالي», «زوجة أخي», «حماتي». */
  relationOf(X: Person | undefined): Relation {
    if (!X) return { label: '', group: 'other', a: 9, b: 9 };
    const hit = this.relCache.get(X.id);
    if (hit) return hit;
    const me = this.me;
    let r = this.blood(X);
    if (!r) {
      if (me.spouses.includes(X.id)) r = { label: T(me.gender, 'زوجتي', 'زوجي'), group: 'mine', a: 0, b: 0 };
      else {
        let S: Person | null = null;
        let bs: Relation | null = null;
        this.spousesOf(X).forEach((y) => {
          const q = this.blood(y);
          if (q && (!bs || q.a + q.b < bs.a + bs.b)) {
            S = y;
            bs = q;
          }
        });
        if (bs && S) {
          const sb = bs as Relation;
          const sp = S as Person;
          let label: string;
          if (sb.a === 0 && sb.b === 1) label = sp.gender === 'm' ? 'كنّتي' : 'صهري';
          else if (sb.a === 1 && sb.b === 0) label = T(X.gender, 'زوج أمي', 'زوجة أبي');
          else label = T(X.gender, 'زوج ', 'زوجة ') + sb.label;
          r = { label, group: sb.group, a: sb.a, b: sb.b + 1 };
        } else {
          const spouse = this.spousesOf(me)[0];
          const ancSp = spouse ? this.up(spouse.id) : new Map<string, Up>();
          const ancX = this.up(X.id);
          if (ancSp.get(X.id)?.d === 1) r = { label: T(X.gender, 'حماي', 'حماتي'), group: 'inlaw', a: 1, b: 0 };
          else if (spouse && [...ancX.keys()].some((k) => ancSp.has(k))) r = { label: 'من أهل ' + T(me.gender, 'زوجتي', 'زوجي'), group: 'inlaw', a: 3, b: 3 };
          else r = { label: 'من العائلة', group: 'other', a: 9, b: 9 };
        }
      }
    }
    this.relCache.set(X.id, r);
    return r;
  }

  /** Label for showing a person to the current user: «أنت» for themselves. */
  labelFor(X: Person): string {
    if (X.id === this.me.id) return T(this.me.gender, 'أنت', 'أنتِ');
    return this.relationOf(X).label;
  }
}

export function byBirth(x: Person, y: Person): number {
  return (x.birthYear ?? 9999) - (y.birthYear ?? 9999);
}
