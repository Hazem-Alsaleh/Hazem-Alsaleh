import type { Family } from './kinship';
import { byBirth } from './kinship';
import type { Person } from './types';

export const CARD_W = 104;
export const CARD_H = 122;
const CG = 16; // gap between spouses
const SG = 18; // gap between siblings
const FG = 30; // gap between families
const RH = 176; // row height
const TOP = 40;
const PAD = 40;
const PM = 92; // y of the marriage line inside a card
const UW = CARD_W + CG;

export type PlaceholderKind = 'father' | 'mother' | 'spouse' | 'child';
export interface Card {
  key: string;
  x: number;
  y: number;
  person?: Person;
  placeholder?: PlaceholderKind;
  focus?: boolean;
}
export interface Line {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 'ph' lines lead to placeholder cards */
  kind: '' | 'ph';
}
export interface TreeLayout {
  width: number;
  height: number;
  cards: Card[];
  lines: Line[];
}

interface Node {
  p: Person;
  row: Person[];
  pi: number;
  groups: { g: string; from: number; n: number }[];
  depth: number;
  kids: Node[];
  ownW: number;
  kidsW: number;
  gap: number;
  w: number;
  x: number;
}

export interface LayoutOptions {
  mode: 'focus' | 'descendants';
  /** focus person (focus mode) or root (descendants mode) */
  id: string;
  /** show children of daughters (Syrian trees often follow the paternal line only) */
  daughtersKids?: boolean;
}

/**
 * Lays out a tree in right-to-left reading order.
 * Focus mode is an hourglass around one person: grandparents, parents with uncles and aunts,
 * siblings, spouses, children and grandchildren, with dashed placeholders for a missing father,
 * mother, spouse or child.
 */
export function layoutTree(fam: Family, opt: LayoutOptions): TreeLayout {
  const F = fam.get(opt.id) ?? fam.me;
  const rawC: { p?: Person; ph?: PlaceholderKind; x: number; y: number }[] = [];
  const rawL: Line[] = [];
  const placed = new Set<string>();
  const L = (x: number, y: number, w: number, h: number, kind: '' | 'ph' = '') => rawL.push({ x, y, w, h, kind });
  const C = (p: Person | null, x: number, y: number, ph?: PlaceholderKind) => {
    if (p) {
      if (placed.has(p.id)) return false;
      placed.add(p.id);
    }
    rawC.push({ p: p ?? undefined, ph, x, y });
    return true;
  };
  const hiddenKid = (p: Person, k: Person) => p.gender === 'f' && !opt.daughtersKids && !fam.parentsOf(k).some((x) => x.gender === 'm');

  let seen = new Set<string>();
  let maxDep = 9;
  const build = (p: Person, depth: number): Node | null => {
    if (seen.has(p.id) || depth > maxDep) return null;
    seen.add(p.id);
    const sps = fam.spousesOf(p).filter((x) => !seen.has(x.id));
    sps.forEach((x) => seen.add(x.id));
    const rightS = sps.filter((_, i) => i % 2 === 0);
    const leftS = sps.filter((_, i) => i % 2 === 1).reverse();
    const row = [...leftS, p, ...rightS];
    const spIds = sps.map((x) => x.id);
    const gk = (k: Person) => {
      const o = k.parents.find((i) => i !== p.id);
      return o && spIds.includes(o) ? o : '_';
    };
    const raw = fam.kidsOf(p).filter((k) => !hiddenKid(p, k));
    const kids: Node[] = [];
    const groups: Node['groups'] = [];
    [...leftS.map((x) => x.id), '_', ...rightS.map((x) => x.id)].forEach((g) => {
      const ks = raw.filter((k) => gk(k) === g).map((k) => build(k, depth + 1)).filter(Boolean) as Node[];
      if (ks.length) {
        groups.push({ g, from: kids.length, n: ks.length });
        kids.push(...ks);
      }
    });
    const ownW = row.length * UW - CG;
    const gap = depth === 0 ? FG : SG;
    const kidsW = kids.reduce((t, k) => t + k.w, 0) + gap * Math.max(0, kids.length - 1);
    return { p, row, pi: leftS.length, groups, depth, kids, ownW, kidsW, gap, w: Math.max(ownW, kidsW), x: 0 };
  };
  let maxDepth = 0;
  const place = (node: Node, x0: number) => {
    node.x = x0 + (node.w - node.ownW) / 2;
    maxDepth = Math.max(maxDepth, node.depth);
    let cx = x0 + (node.w - node.kidsW) / 2;
    node.kids.forEach((k) => {
      place(k, cx);
      cx += k.w + node.gap;
    });
  };
  let baseY = TOP;
  const ccx = (k: Node) => k.x + k.pi * UW + CARD_W / 2;
  const walk = (node: Node) => {
    const y = baseY + node.depth * RH;
    const sx = (i: number) => node.x + i * UW;
    const px = sx(node.pi);
    node.row.forEach((q, i) => C(q, sx(i), y));
    node.row.forEach((_, i) => {
      const dist = Math.abs(i - node.pi);
      if (!dist) return;
      if (dist === 1) L(i < node.pi ? px - CG : px + CARD_W, y + PM - 1, CG, 2);
      else {
        const a1 = px + CARD_W / 2;
        const a2 = sx(i) + CARD_W / 2;
        L(a1 - 1, y - 12, 2, 12);
        L(Math.min(a1, a2), y - 12, Math.abs(a2 - a1), 2);
        L(a2 - 1, y - 12, 2, 12);
      }
    });
    node.groups.forEach((gr, gi) => {
      let ox = px + CARD_W / 2;
      let oy = y + CARD_H;
      if (gr.g !== '_') {
        const i = node.row.findIndex((q) => q.id === gr.g);
        if (Math.abs(i - node.pi) === 1) {
          ox = i < node.pi ? px - CG / 2 : px + CARD_W + CG / 2;
          oy = y + PM;
        } else ox = sx(i) + CARD_W / 2;
      }
      const busY = y + RH - 24 - Math.min(gi, 3) * 8;
      L(ox - 1, oy, 2, busY - oy);
      const ks = node.kids.slice(gr.from, gr.from + gr.n);
      const xs = ks.map(ccx);
      const mn = Math.min(ox, ...xs);
      const mx = Math.max(ox, ...xs);
      if (mx - mn > 2) L(mn, busY - 1, mx - mn, 2);
      ks.forEach((k, j) => {
        L(xs[j] - 1, busY, 2, y + RH - busY);
        walk(k);
      });
    });
  };

  if (opt.mode === 'descendants') {
    const tree = build(F, 0);
    if (tree) {
      place(tree, 0);
      walk(tree);
    }
  } else {
    const fa = fam.fatherOf(F);
    const mo = fam.motherOf(F);
    const thisYear = new Date().getFullYear();
    const age = F.birthYear ? (F.dead && F.deathYear ? F.deathYear : thisYear) - F.birthYear : 99;
    const adult = age >= 16 && !F.unknown;
    maxDep = 2;
    seen = new Set();
    if (fa) seen.add(fa.id);
    if (mo) seen.add(mo.id);
    const D = build(F, 0) as Node;
    place(D, 0);
    const gpF = fa ? fam.parentsOf(fa) : [];
    const gpM = mo ? fam.parentsOf(mo) : [];
    const hasGP = gpF.length + gpM.length > 0;
    baseY = TOP + (hasGP ? 2 : 1) * RH;
    walk(D);
    const fx = D.x + D.pi * UW;
    const fcx = fx + CARD_W / 2;
    const rowL = D.x;
    let rowR = D.x + D.ownW;
    if (adult && D.row.length === 1) {
      C(null, rowR + CG, baseY, 'spouse');
      L(rowR, baseY + PM - 1, CG, 2, 'ph');
      rowR += CG + CARD_W;
    }
    if (adult && !D.kids.length) {
      C(null, fx, baseY + RH, 'child');
      L(fcx - 1, baseY + CARD_H, 2, RH - CARD_H, 'ph');
    }
    // siblings: full siblings beside, half siblings outside them
    const has = (k: Person, q?: Person) => !!q && k.parents.includes(q.id);
    const sibs = fam.siblingsOf(F).filter((k) => !seen.has(k.id));
    const full: Person[] = [];
    const faO: Person[] = [];
    const moO: Person[] = [];
    sibs.forEach((k) => {
      const hf = has(k, fa);
      const hm = has(k, mo);
      if ((hf && hm) || (hf && !mo) || (hm && !fa)) full.push(k);
      else if (hf) faO.push(k);
      else moO.push(k);
    });
    const fb = F.birthYear ?? 9999;
    const older = full.filter((k) => (k.birthYear ?? 9999) < fb);
    const younger = full.filter((k) => !older.includes(k));
    const cFull = [fcx];
    const cFa: number[] = [];
    const cMo: number[] = [];
    let cur = rowL - FG;
    older.slice().reverse().forEach((k) => {
      const x = cur - CARD_W;
      if (C(k, x, baseY)) {
        cFull.push(x + CARD_W / 2);
        cur = x - SG;
      }
    });
    if (faO.length) cur -= FG - SG;
    faO.slice().reverse().forEach((k) => {
      const x = cur - CARD_W;
      if (C(k, x, baseY)) {
        cFa.push(x + CARD_W / 2);
        cur = x - SG;
      }
    });
    cur = rowR + FG;
    younger.forEach((k) => {
      if (C(k, cur, baseY)) {
        cFull.push(cur + CARD_W / 2);
        cur += CARD_W + SG;
      }
    });
    if (moO.length) cur += FG - SG;
    moO.forEach((k) => {
      if (C(k, cur, baseY)) {
        cMo.push(cur + CARD_W / 2);
        cur += CARD_W + SG;
      }
    });

    // parents
    const y1 = baseY - RH;
    const bm = (Math.min(...cFull) + Math.max(...cFull)) / 2;
    const dd = gpF.length && gpM.length ? 2 * CARD_W + CG + FG : UW;
    const faCx = bm - dd / 2;
    const moCx = bm + dd / 2;
    if (fa) C(fa, faCx - CARD_W / 2, y1);
    else if (!F.unknown) C(null, faCx - CARD_W / 2, y1, 'father');
    if (mo) C(mo, moCx - CARD_W / 2, y1);
    else if (!F.unknown) C(null, moCx - CARD_W / 2, y1, 'mother');
    if (fa || mo || !F.unknown) L(faCx + CARD_W / 2, y1 + PM - 1, dd - CARD_W, 2, fa && mo ? '' : 'ph');
    const bus = (ox: number, oy: number, xs: number[], busY: number, kind: '' | 'ph') => {
      if (!xs.length) return;
      L(ox - 1, oy, 2, busY - oy, kind);
      const mn = Math.min(ox, ...xs);
      const mx = Math.max(ox, ...xs);
      if (mx - mn > 2) L(mn, busY - 1, mx - mn, 2, kind);
      xs.forEach((x) => L(x - 1, busY, 2, baseY - busY, kind));
    };
    if (fa && mo) bus(bm, y1 + PM, cFull, baseY - 24, '');
    else if (fa) bus(faCx, y1 + CARD_H, cFull, baseY - 24, '');
    else if (mo) bus(moCx, y1 + CARD_H, cFull, baseY - 24, '');
    else if (!F.unknown) bus(bm, y1 + PM, cFull, baseY - 24, 'ph');
    if (fa) bus(faCx, y1 + CARD_H, cFa, baseY - 34, '');
    if (mo) bus(moCx, y1 + CARD_H, cMo, baseY - 44, '');

    // grandparents, with the parents' brothers and sisters beside each parent
    if (hasGP) {
      const y0 = y1 - RH;
      const gp = (list: Person[], cx: number, par: Person, dir: -1 | 1) => {
        const us = new Map<string, Person>();
        list.forEach((g) => fam.kidsOf(g).forEach((k) => k.id !== par.id && !placed.has(k.id) && us.set(k.id, k)));
        const uncles = [...us.values()].sort(byBirth);
        const xs = [cx];
        let c = dir < 0 ? cx - CARD_W / 2 - SG : cx + CARD_W / 2 + SG;
        (dir < 0 ? uncles.slice().reverse() : uncles).forEach((u) => {
          const x = dir < 0 ? c - CARD_W : c;
          if (C(u, x, y1)) {
            xs.push(x + CARD_W / 2);
            c = dir < 0 ? x - SG : x + CARD_W + SG;
          }
        });
        const L2 = list.filter((x) => !placed.has(x.id));
        if (!L2.length) return;
        const gx = (Math.min(...xs) + Math.max(...xs)) / 2;
        let oy = y0 + CARD_H;
        if (L2.length === 1) C(L2[0], gx - CARD_W / 2, y0);
        else {
          const m = L2.find((x) => x.gender === 'm') ?? L2[0];
          const w = L2.find((x) => x !== m) as Person;
          C(m, gx - CG / 2 - CARD_W, y0);
          C(w, gx + CG / 2, y0);
          L(gx - CG / 2, y0 + PM - 1, CG, 2);
          oy = y0 + PM;
        }
        if (xs.length === 1) {
          L(gx - 1, oy, 2, y1 - oy);
          return;
        }
        const busY = y1 - 24;
        L(gx - 1, oy, 2, busY - oy);
        const mn = Math.min(...xs, gx);
        const mx = Math.max(...xs, gx);
        L(mn, busY - 1, mx - mn, 2);
        xs.forEach((x) => L(x - 1, busY, 2, y1 - busY));
      };
      if (fa) gp(gpF, faCx, fa, -1);
      if (mo) gp(gpM, moCx, mo, 1);
    }
  }

  // bounds, then mirror for right-to-left
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = TOP;
  rawC.forEach((c) => {
    minX = Math.min(minX, c.x);
    maxX = Math.max(maxX, c.x + CARD_W);
    maxY = Math.max(maxY, c.y);
  });
  if (!rawC.length) {
    minX = 0;
    maxX = 0;
  }
  const span = maxX - minX;
  const width = Math.max(360, Math.ceil(span + PAD * 2));
  const height = maxY + CARD_H + PAD;
  const off = (width - span) / 2 - minX;
  const mir = (x: number, w: number) => Math.round(width - (x + off) - w);
  return {
    width,
    height,
    cards: rawC.map((c, i) => ({
      key: c.p ? c.p.id : 'ph-' + c.ph + '-' + i,
      x: mir(c.x, CARD_W),
      y: Math.round(c.y),
      person: c.p,
      placeholder: c.ph,
      focus: opt.mode === 'focus' && c.p?.id === F.id,
    })),
    lines: rawL.map((l) => ({ x: mir(l.x, l.w), y: Math.round(l.y), w: Math.max(2, Math.round(l.w)), h: Math.max(2, Math.round(l.h)), kind: l.kind })),
  };
}
