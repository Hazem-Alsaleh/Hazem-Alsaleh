export type Gender = 'm' | 'f';

export interface Person {
  id: string;
  name: string;
  kunya: string;
  familyName: string;
  gender: Gender;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
  approx: boolean;
  dead: boolean;
  deathYear: number | null;
  deathMonth: number | null;
  deathDay: number | null;
  birthPlace: string;
  city: string;
  country: string;
  phone: string;
  note: string;
  photoPath: string;
  /** A placeholder the app adds to connect relatives when a parent is not known yet. */
  unknown: boolean;
  parents: string[];
  spouses: string[];
}

/** The editable part of a person. */
export type Fields = Omit<Person, 'id' | 'unknown' | 'parents' | 'spouses'>;

export type Rel = 'parent' | 'spouse' | 'child' | 'sibling' | 'uncleP' | 'uncleM';

export type Change =
  | { kind: 'add'; anchor: string; rel: Rel; otherParent?: string; fields: Fields }
  | { kind: 'edit'; pid: string; fields: Fields }
  | { kind: 'photo'; pid: string; photoPath: string }
  | { kind: 'del'; pid: string };

export type Role = 'owner' | 'admin' | 'member';

export interface Member {
  userId: string;
  personId: string | null;
  role: Role;
  joinedAt: string;
}

export type ProposalStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';

export interface Proposal {
  id: string;
  author: string | null;
  change: Change;
  status: ProposalStatus;
  reason: string;
  snapshot: Fields | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface Family {
  id: string;
  name: string;
  inviteCode: string;
}

export const EMPTY_FIELDS: Fields = {
  name: '',
  kunya: '',
  familyName: '',
  gender: 'm',
  birthYear: null,
  birthMonth: null,
  birthDay: null,
  approx: false,
  dead: false,
  deathYear: null,
  deathMonth: null,
  deathDay: null,
  birthPlace: '',
  city: '',
  country: '',
  phone: '',
  note: '',
  photoPath: '',
};

export function fieldsOf(p: Person): Fields {
  const f = {} as Record<string, unknown>;
  (Object.keys(EMPTY_FIELDS) as (keyof Fields)[]).forEach((k) => {
    f[k] = p[k];
  });
  return f as unknown as Fields;
}
