import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { applyChange, diffPeople } from '@/domain/changes';
import { Family as Kin } from '@/domain/kinship';
import type { Change, Family, Fields, Member, Person, Proposal, Role } from '@/domain/types';
import { fieldsOf } from '@/domain/types';
import { kv } from '@/lib/kv';
import { removeFamilyPhotos, signPhotos } from '@/lib/photos';
import {
  errorText,
  type MemberRow,
  type PersonRow,
  personToRow,
  type ProposalRow,
  rowToMember,
  rowToPerson,
  rowToProposal,
} from '@/lib/rows';
import { configured, supabase } from '@/lib/supabase';

export type Status = 'loading' | 'unconfigured' | 'signedOut' | 'noFamily' | 'ready';
export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

export interface FamilyPreview {
  familyId: string;
  name: string;
  owner: string;
  count: number;
  people: { id: string; name: string; gender: 'm' | 'f'; birthYear: number | null; city: string; father: string; familyName: string }[];
}

interface Data {
  family: Family | null;
  people: Person[];
  members: Member[];
  proposals: Proposal[];
  names: Record<string, string>;
}

const EMPTY: Data = { family: null, people: [], members: [], proposals: [], names: {} };
const FAMILY_KEY = 'shajara.family';

const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (e: unknown): Result<never> => ({ ok: false, error: typeof e === 'string' ? e : errorText(e) });

function useAppState() {
  const [status, setStatus] = useState<Status>(configured ? 'loading' : 'unconfigured');
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Data>(EMPTY);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const familyIdRef = useRef<string | null>(null);
  const userId = session?.user.id ?? null;

  // ---- session ----
  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data: d }) => {
      setSession(d.session);
      if (!d.session) setStatus('signedOut');
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        familyIdRef.current = null;
        setData(EMPTY);
        setStatus('signedOut');
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // ---- loading a family ----
  const loadFamily = useCallback(async (fid: string): Promise<boolean> => {
    const [fam, ppl, mem, props] = await Promise.all([
      supabase.from('families').select('id, name, invite_code').eq('id', fid).maybeSingle(),
      supabase.from('people').select('*').eq('family_id', fid),
      supabase.from('members').select('user_id, person_id, role, joined_at').eq('family_id', fid).order('joined_at'),
      supabase.from('proposals').select('*').eq('family_id', fid).order('created_at', { ascending: false }).limit(300),
    ]);
    if (fam.error || ppl.error || mem.error || props.error) throw fam.error || ppl.error || mem.error || props.error;
    if (!fam.data) return false;
    const members = (mem.data as MemberRow[]).map(rowToMember);
    const profs = await supabase.from('profiles').select('id, display_name').in('id', members.map((m) => m.userId));
    const names: Record<string, string> = {};
    (profs.data ?? []).forEach((r: { id: string; display_name: string }) => (names[r.id] = r.display_name));
    familyIdRef.current = fid;
    setData({
      family: { id: fam.data.id, name: fam.data.name, inviteCode: fam.data.invite_code },
      people: (ppl.data as PersonRow[]).map(rowToPerson),
      members,
      proposals: (props.data as ProposalRow[]).map(rowToProposal),
      names,
    });
    return true;
  }, []);

  const loadForUser = useCallback(
    async (uid: string) => {
      try {
        const { data: rows, error } = await supabase.from('members').select('family_id').eq('user_id', uid).order('joined_at');
        if (error) throw error;
        const ids = (rows ?? []).map((r: { family_id: string }) => r.family_id);
        if (!ids.length) {
          familyIdRef.current = null;
          setData(EMPTY);
          setStatus('noFamily');
          return;
        }
        const saved = kv.getItem(FAMILY_KEY);
        const fid = saved && ids.includes(saved) ? saved : ids[0];
        const found = await loadFamily(fid);
        setStatus(found ? 'ready' : 'noFamily');
      } catch {
        // Offline at start: keep whatever is shown, or ask to sign in again if nothing is.
        setStatus((s) => (s === 'loading' ? 'noFamily' : s));
      }
    },
    [loadFamily],
  );

  useEffect(() => {
    // Fetching on sign-in: loadForUser only sets state after its requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (userId) loadForUser(userId);
  }, [userId, loadForUser]);

  const refresh = useCallback(async () => {
    const fid = familyIdRef.current;
    if (fid) {
      try {
        // false: the family is gone or we were removed from it.
        if (!(await loadFamily(fid)) && userId) await loadForUser(userId);
      } catch {
        /* keep the last data when offline */
      }
    } else if (userId) await loadForUser(userId);
  }, [loadFamily, loadForUser, userId]);
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  // ---- live updates from other family members ----
  const familyId = data.family?.id ?? null;
  useEffect(() => {
    if (!familyId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => refreshRef.current(), 400);
    };
    const filter = `family_id=eq.${familyId}`;
    let ch: RealtimeChannel = supabase.channel(`family:${familyId}`);
    for (const table of ['people', 'members', 'proposals', 'families']) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: table === 'families' ? `id=eq.${familyId}` : filter }, later);
    }
    // Delete events cannot be filtered: refresh when one of our people disappears.
    ch = ch.on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'people' }, later);
    ch.subscribe();
    const app = AppState.addEventListener('change', (s) => s === 'active' && later());
    return () => {
      clearTimeout(timer);
      app.remove();
      supabase.removeChannel(ch);
    };
  }, [familyId]);

  // ---- photos (private bucket, signed links) ----
  useEffect(() => {
    const wanted = [
      ...data.people.map((p) => p.photoPath),
      ...data.proposals.map((p) => (p.status === 'pending' && p.change.kind === 'photo' ? p.change.photoPath : '')),
    ];
    const missing = Array.from(new Set(wanted.filter((p) => p && !photoUrls[p])));
    if (!missing.length) return;
    let live = true;
    signPhotos(missing).then((urls) => live && setPhotoUrls((old) => ({ ...old, ...urls })));
    return () => {
      live = false;
    };
  }, [data.people, data.proposals, photoUrls]);

  // ---- derived ----
  const me = data.members.find((m) => m.userId === userId) ?? null;
  const role: Role = me?.role ?? 'member';
  const isAdmin = role === 'owner' || role === 'admin';
  const kin = useMemo(() => (data.people.length ? new Kin(data.people, me?.personId ?? null) : null), [data.people, me?.personId]);
  const pendingCount = data.proposals.filter((p) => p.status === 'pending' && (isAdmin || p.author === userId)).length;

  // ---- actions ----
  const applyRows = useCallback(
    async (next: Person[], proposal: string | null) => {
      const fid = familyIdRef.current as string;
      const { upserts, deletes } = diffPeople(data.people, next);
      const { error } = await supabase.rpc('apply_changes', { f: fid, upserts: upserts.map(personToRow), deletes, proposal });
      if (error) throw error;
      setData((d) => ({ ...d, people: next }));
      refresh();
    },
    [data.people, refresh],
  );

  /** Owners and admins apply a change at once; members send it as a proposal. Returns the new person's id when one was added. */
  const submit = useCallback(
    async (change: Change): Promise<Result<{ applied: boolean; id: string | null }>> => {
      const fid = familyIdRef.current;
      if (!fid) return fail('لا توجد عائلة.');
      try {
        if (isAdmin) {
          const r = applyChange(data.people, change, randomUUID);
          if (!r.ok) return fail(r.error);
          await applyRows(r.people, null);
          return ok({ applied: true, id: change.kind === 'add' ? r.id : null });
        }
        const target = change.kind === 'add' ? null : data.people.find((p) => p.id === change.pid);
        const snapshot: Fields | null = target ? fieldsOf(target) : null;
        // Check the change still makes sense before sending it.
        const test = applyChange(data.people, change, randomUUID);
        if (!test.ok) return fail(test.error);
        const { error } = await supabase.rpc('propose', { f: fid, change, snapshot });
        if (error) throw error;
        refresh();
        return ok({ applied: false, id: null });
      } catch (e) {
        return fail(e);
      }
    },
    [isAdmin, data.people, applyRows, refresh],
  );

  const accept = useCallback(
    async (p: Proposal): Promise<Result> => {
      try {
        const r = applyChange(data.people, p.change, randomUUID);
        if (!r.ok) return fail(r.error);
        await applyRows(r.people, p.id);
        return ok(undefined);
      } catch (e) {
        return fail(e);
      }
    },
    [data.people, applyRows],
  );

  const call = useCallback(
    async <T,>(fn: string, args: Record<string, unknown>): Promise<Result<T>> => {
      const { data: v, error } = await supabase.rpc(fn, args);
      if (error) return fail(error);
      refresh();
      return ok(v as T);
    },
    [refresh],
  );

  const fid = () => familyIdRef.current as string;

  const actions = {
    refresh,
    submit,
    accept,
    reject: (p: Proposal, why: string) => call('reject_proposal', { proposal: p.id, why: why.trim() }),
    withdraw: (p: Proposal) => call('withdraw_proposal', { proposal: p.id }),
    setRole: (target: string, newRole: Role) => call('set_member_role', { f: fid(), target, new_role: newRole }),
    transferOwnership: (target: string) => call('transfer_ownership', { f: fid(), target }),
    removeMember: (target: string) => call('remove_member', { f: fid(), target }),
    setMyPerson: (person: string) => call('set_my_person', { f: fid(), person }),
    regenerateCode: () => call<string>('regenerate_invite_code', { f: fid() }),
    renameFamily: (name: string) => call('rename_family', { f: fid(), new_name: name.trim() }),

    async createFamily(name: string, meFields: Fields): Promise<Result> {
      const { data: id, error } = await supabase.rpc('create_family', {
        family_name: name.trim(),
        me: { ...personToRow({ ...meFields, id: randomUUID(), unknown: false, parents: [], spouses: [] }) },
      });
      if (error) return fail(error);
      kv.setItem(FAMILY_KEY, id as string);
      if (userId) await loadForUser(userId);
      return ok(undefined);
    },

    async previewFamily(code: string): Promise<Result<FamilyPreview | null>> {
      const { data: v, error } = await supabase.rpc('preview_family', { code: code.trim().toUpperCase() });
      if (error) return fail(error);
      if (!v) return ok(null);
      const raw = v as {
        family_id: string;
        name: string;
        owner: string | null;
        count: number;
        people: { id: string; name: string; gender: 'm' | 'f'; birth_year: number | null; city: string; father: string | null; family_name: string }[];
      };
      return ok({
        familyId: raw.family_id,
        name: raw.name,
        owner: raw.owner ?? '',
        count: raw.count,
        people: raw.people.map((p) => ({
          id: p.id,
          name: p.name,
          gender: p.gender,
          birthYear: p.birth_year,
          city: p.city ?? '',
          father: p.father ?? '',
          familyName: p.family_name ?? '',
        })),
      });
    },

    async joinFamily(code: string, person: string): Promise<Result> {
      const { data: id, error } = await supabase.rpc('join_family', { code: code.trim().toUpperCase(), person });
      if (error) return fail(error);
      kv.setItem(FAMILY_KEY, id as string);
      if (userId) await loadForUser(userId);
      return ok(undefined);
    },

    async setDisplayName(name: string): Promise<Result> {
      if (!userId) return fail('not signed in');
      const { error } = await supabase.from('profiles').upsert({ id: userId, display_name: name.trim() });
      if (error) return fail(error);
      refresh();
      return ok(undefined);
    },

    async signOut() {
      await supabase.auth.signOut();
    },

    async deleteAccount(): Promise<Result> {
      try {
        if (role === 'owner' && familyIdRef.current) await removeFamilyPhotos(familyIdRef.current);
        const { error } = await supabase.rpc('delete_account');
        if (error) throw error;
        kv.removeItem(FAMILY_KEY);
        await supabase.auth.signOut();
        return ok(undefined);
      } catch (e) {
        return fail(e);
      }
    },
  };

  return {
    status,
    session,
    userId,
    ...data,
    me,
    role,
    isAdmin,
    kin,
    pendingCount,
    photoUrl: (path: string) => (path ? photoUrls[path] : undefined),
    ...actions,
  };
}

export type AppStore = ReturnType<typeof useAppState>;
const Ctx = createContext<AppStore | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const store = useAppState();
  return <Ctx value={store}>{children}</Ctx>;
}

export function useApp(): AppStore {
  const s = use(Ctx);
  if (!s) throw new Error('useApp outside AppProvider');
  return s;
}

/** The store when a family is loaded. Screens inside (app) only render once it is (see (app)/_layout). */
export function useFamily() {
  const s = useApp();
  if (!s.kin || !s.family) throw new Error('useFamily without a family');
  return { ...s, kin: s.kin, family: s.family };
}
