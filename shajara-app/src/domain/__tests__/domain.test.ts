import { describe, expect, it } from '@jest/globals';

import { applyChange, checkFields, diffPeople } from '../changes';
import { ar, en, normalize } from '../format';
import { Family } from '../kinship';
import { CARD_H, CARD_W, layoutTree } from '../layout';
import type { Fields, Person } from '../types';
import { EMPTY_FIELDS } from '../types';
import { SAMPLE } from './sample';

let n = 0;
const newId = () => 'n' + ++n;
const F = (o: Partial<Fields>): Fields => ({ ...EMPTY_FIELDS, ...o });
const ok = (r: ReturnType<typeof applyChange>) => {
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('format', () => {
  it('converts digits both ways', () => {
    expect(ar(1984)).toBe('١٩٨٤');
    expect(en('١٩٨٤')).toBe('1984');
  });
  it('normalizes Arabic letters for search', () => {
    expect(normalize('أحمد')).toBe(normalize('احمد'));
    expect(normalize('فاطمة')).toBe(normalize('فاطمه'));
  });
});

describe('kinship labels seen from يوسف (p12)', () => {
  const fam = new Family(SAMPLE, 'p12');
  const rel = (id: string) => fam.relationOf(fam.get(id)).label;
  it.each([
    ['p3', 'أبي'],
    ['p4', 'أمي'],
    ['p1', 'جدي لأبي'],
    ['p21', 'جدي لأمي'],
    ['p5', 'عمي'],
    ['p7', 'عمتي'],
    ['p23', 'خالي'],
    ['p24', 'خالتي'],
    ['p13', 'ابن عمي'],
    ['p25', 'بنت خالي'],
    ['p11', 'أختي'],
    ['p27', 'ابنتي'],
    ['p26', 'زوجتي'],
    ['p6', 'زوجة عمي'],
    ['p31', 'خالي'],
    ['p20', 'من ذرية عمي'],
  ])('%s is %s', (id, label) => expect(rel(id)).toBe(label));
  it('builds full names and nasab', () => {
    expect(fam.fullName(fam.get('p12') as Person)).toBe('يوسف محمد الحسن');
    expect(fam.nasab(fam.get('p12') as Person)).toBe('يوسف بن محمد بن حسن الحسن');
  });
});

describe('applyChange', () => {
  const solo: Person[] = [{ ...EMPTY_FIELDS, id: 'me', name: 'ليلى', gender: 'f', unknown: false, parents: [], spouses: [] }];

  it('adds an uncle through unknown father and grandfather, then fills the father', () => {
    const r1 = ok(applyChange(solo, { kind: 'add', anchor: 'me', rel: 'uncleP', fields: F({ name: 'عمر', gender: 'm' }) }, newId));
    expect(r1.people).toHaveLength(4);
    const fam1 = new Family(r1.people, 'me');
    expect(fam1.relationOf(fam1.get(r1.id)).label).toBe('عمي');
    const father = fam1.fatherOf(fam1.get('me')) as Person;
    expect(father.unknown).toBe(true);
    expect(fam1.fullName(father)).toBe('والد ليلى (غير معروف)');

    const r2 = ok(applyChange(r1.people, { kind: 'add', anchor: 'me', rel: 'parent', fields: F({ name: 'خالد', gender: 'm' }) }, newId));
    expect(r2.people).toHaveLength(4);
    expect(r2.id).toBe(father.id);
    const fam2 = new Family(r2.people, 'me');
    expect(fam2.fatherOf(fam2.get('me'))?.name).toBe('خالد');
    expect(fam2.relationOf(fam2.get(r1.id)).label).toBe('عمي');
  });

  it('adds a maternal aunt and a sibling sharing the unknown parent', () => {
    const r1 = ok(applyChange(solo, { kind: 'add', anchor: 'me', rel: 'sibling', fields: F({ name: 'هند', gender: 'f' }) }, newId));
    const r2 = ok(applyChange(r1.people, { kind: 'add', anchor: 'me', rel: 'uncleM', fields: F({ name: 'سعاد', gender: 'f' }) }, newId));
    const fam = new Family(r2.people, 'me');
    expect(fam.relationOf(fam.get(r1.id)).label).toBe('أختي');
    expect(fam.relationOf(fam.get(r2.id)).label).toBe('خالتي');
    // the sister got the new unknown mother too
    expect(fam.get(r1.id)?.parents).toEqual(fam.get('me')?.parents);
  });

  it('refuses a second father, links spouses, deletes cleanly', () => {
    const fam = SAMPLE;
    const bad = applyChange(fam, { kind: 'add', anchor: 'p12', rel: 'parent', fields: F({ name: 'x', gender: 'm' }) }, newId);
    expect(bad.ok).toBe(false);
    const r = ok(applyChange(fam, { kind: 'add', anchor: 'p11', rel: 'spouse', fields: F({ name: 'باسل', gender: 'm' }) }, newId));
    expect(r.people.find((p) => p.id === 'p11')?.spouses).toContain(r.id);
    const d = ok(applyChange(r.people, { kind: 'del', pid: r.id }, newId));
    expect(d.people.find((p) => p.id === 'p11')?.spouses).not.toContain(r.id);
  });

  it('diff returns only changed rows', () => {
    const r = ok(applyChange(SAMPLE, { kind: 'add', anchor: 'p12', rel: 'child', otherParent: 'p26', fields: F({ name: 'سلمى', gender: 'f' }) }, newId));
    const dif = diffPeople(SAMPLE, r.people);
    expect(dif.upserts.map((p) => p.id)).toEqual([r.id]);
    expect(dif.upserts[0].parents).toEqual(['p12', 'p26']);
    expect(dif.deletes).toEqual([]);
  });

  it('checks dates and warns about impossible ages', () => {
    expect(checkFields(SAMPLE, F({ name: '' }), {}).error).toBeTruthy();
    expect(checkFields(SAMPLE, F({ name: 'x', birthYear: 3000 }), {}, 2026).error).toBeTruthy();
    expect(checkFields(SAMPLE, F({ name: 'x', birthDay: 31, birthMonth: 2 }), {}).error).toBeTruthy();
    expect(checkFields(SAMPLE, F({ name: 'x', birthYear: 1990 }), { anchor: 'p12', rel: 'child' }).warning).toBeTruthy();
    expect(checkFields(SAMPLE, F({ name: 'x', birthYear: 2020 }), { anchor: 'p12', rel: 'child' })).toEqual({});
  });
});

describe('layout', () => {
  const overlaps = (cards: { x: number; y: number }[]) => {
    let bad = 0;
    for (let i = 0; i < cards.length; i++)
      for (let j = i + 1; j < cards.length; j++) if (cards[i].y === cards[j].y && Math.abs(cards[i].x - cards[j].x) < CARD_W) bad++;
    return bad;
  };
  const linesThroughCards = (t: ReturnType<typeof layoutTree>) => {
    let bad = 0;
    t.lines.forEach((l) =>
      t.cards.forEach((c) => {
        if (l.x < c.x + CARD_W - 6 && l.x + l.w > c.x + 6 && l.y < c.y + CARD_H - 8 && l.y + l.h > c.y + 6) bad++;
      }),
    );
    return bad;
  };

  it('focus tree on every sample person: no overlaps, no lines through cards, inside bounds', () => {
    SAMPLE.forEach((p) => {
      const fam = new Family(SAMPLE, 'p12');
      const t = layoutTree(fam, { mode: 'focus', id: p.id, daughtersKids: true });
      expect(overlaps(t.cards)).toBe(0);
      expect(linesThroughCards(t)).toBe(0);
      t.cards.forEach((c) => {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x + CARD_W).toBeLessThanOrEqual(t.width);
      });
    });
  });

  it('focus tree of يوسف shows grandparents, uncles, siblings, spouse and children', () => {
    const fam = new Family(SAMPLE, 'p12');
    const t = layoutTree(fam, { mode: 'focus', id: 'p12', daughtersKids: true });
    const ids = t.cards.map((c) => c.person?.id).filter(Boolean);
    ['p1', 'p2', 'p21', 'p22', 'p3', 'p4', 'p5', 'p7', 'p8', 'p23', 'p24', 'p11', 'p10', 'p26', 'p27', 'p28'].forEach((id) => expect(ids).toContain(id));
    expect(t.cards.find((c) => c.focus)?.person?.id).toBe('p12');
    // right-to-left: father's side is on the right
    const x = (id: string) => (t.cards.find((c) => c.person?.id === id) as { x: number }).x;
    expect(x('p3')).toBeGreaterThan(x('p4'));
  });

  it('shows placeholders for a person alone', () => {
    const solo: Person[] = [{ ...EMPTY_FIELDS, id: 'me', name: 'ليلى', gender: 'f', birthYear: 1990, unknown: false, parents: [], spouses: [] }];
    const t = layoutTree(new Family(solo, 'me'), { mode: 'focus', id: 'me' });
    expect(t.cards.map((c) => c.placeholder).filter(Boolean).sort()).toEqual(['child', 'father', 'mother', 'spouse']);
  });

  it('descendants tree of the founder has no overlaps', () => {
    const fam = new Family(SAMPLE, 'p12');
    const t = layoutTree(fam, { mode: 'descendants', id: 'p1', daughtersKids: false });
    expect(overlaps(t.cards)).toBe(0);
    expect(t.cards.length).toBeGreaterThan(15);
  });
});
