-- Shajara: family tree app schema.
-- Every write to the tree goes through security-definer functions that check the caller's role.
-- Members can only read their family and send proposals; owners and admins change the tree.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  invite_code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  kunya text not null default '' check (char_length(kunya) <= 60),
  family_name text not null default '' check (char_length(family_name) <= 60),
  gender text not null check (gender in ('m', 'f')),
  birth_year int check (birth_year between 1500 and 2200),
  birth_month int check (birth_month between 1 and 12),
  birth_day int check (birth_day between 1 and 31),
  approx boolean not null default false,
  dead boolean not null default false,
  death_year int check (death_year between 1500 and 2200),
  death_month int check (death_month between 1 and 12),
  death_day int check (death_day between 1 and 31),
  birth_place text not null default '' check (char_length(birth_place) <= 80),
  city text not null default '' check (char_length(city) <= 80),
  country text not null default '' check (char_length(country) <= 8),
  phone text not null default '' check (char_length(phone) <= 30),
  note text not null default '' check (char_length(note) <= 4000),
  photo_path text not null default '' check (char_length(photo_path) <= 200),
  unknown boolean not null default false,
  parents uuid[] not null default '{}' check (cardinality(parents) <= 2),
  spouses uuid[] not null default '{}' check (cardinality(spouses) <= 8),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index people_family_idx on public.people (family_id);

create table public.members (
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  person_id uuid references public.people (id) on delete set null,
  role text not null check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create index members_user_idx on public.members (user_id);
create unique index members_person_idx on public.members (person_id) where person_id is not null;
create unique index members_one_owner on public.members (family_id) where role = 'owner';

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  author uuid references auth.users (id) on delete set null,
  change jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  reason text not null default '' check (char_length(reason) <= 500),
  snapshot jsonb,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index proposals_family_idx on public.proposals (family_id, status);

-- ---------------------------------------------------------------- role helpers

create or replace function public.my_role(f uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.members where family_id = f and user_id = auth.uid();
$$;

create or replace function public.is_member(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where family_id = f and user_id = auth.uid());
$$;

create or replace function public.is_admin(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where family_id = f and user_id = auth.uid() and role in ('owner', 'admin'));
$$;

-- ---------------------------------------------------------------- row level security (read only; writes use functions)

alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.people enable row level security;
alter table public.members enable row level security;
alter table public.proposals enable row level security;

create policy "own profile" on public.profiles for select using (id = auth.uid());
create policy "profiles of my families" on public.profiles for select using (
  exists (select 1 from public.members a join public.members b on a.family_id = b.family_id
          where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy "insert own profile" on public.profiles for insert with check (id = auth.uid());
create policy "update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "read my families" on public.families for select using (public.is_member(id));
create policy "read people of my families" on public.people for select using (public.is_member(family_id));
create policy "read members of my families" on public.members for select using (public.is_member(family_id));
create policy "admins read proposals" on public.proposals for select using (public.is_admin(family_id));
create policy "authors read own proposals" on public.proposals for select using (author = auth.uid());

-- ---------------------------------------------------------------- functions

create or replace function public.new_invite_code() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..8 loop
      code := code || substr(alphabet, 1 + (get_byte(gen_random_bytes(1), 0) % 32), 1);
      if i = 4 then code := code || '-'; end if;
    end loop;
    exit when not exists (select 1 from public.families where invite_code = code);
  end loop;
  return code;
end;
$$;

-- Writes one person row from JSON. Only known columns are taken; id and family are forced.
create or replace function public._upsert_person(f uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  pid uuid := (p ->> 'id')::uuid;
begin
  if pid is null then raise exception 'person id missing'; end if;
  if exists (select 1 from public.people where id = pid and family_id <> f) then
    raise exception 'person belongs to another family';
  end if;
  insert into public.people as t (
    id, family_id, name, kunya, family_name, gender, birth_year, birth_month, birth_day, approx, dead,
    death_year, death_month, death_day, birth_place, city, country, phone, note, photo_path, unknown,
    parents, spouses, updated_at, updated_by)
  values (
    pid, f, coalesce(p ->> 'name', ''), coalesce(p ->> 'kunya', ''), coalesce(p ->> 'family_name', ''),
    coalesce(p ->> 'gender', 'm'), (p ->> 'birth_year')::int, (p ->> 'birth_month')::int, (p ->> 'birth_day')::int,
    coalesce((p ->> 'approx')::boolean, false), coalesce((p ->> 'dead')::boolean, false),
    (p ->> 'death_year')::int, (p ->> 'death_month')::int, (p ->> 'death_day')::int,
    coalesce(p ->> 'birth_place', ''), coalesce(p ->> 'city', ''), coalesce(p ->> 'country', ''),
    coalesce(p ->> 'phone', ''), coalesce(p ->> 'note', ''), coalesce(p ->> 'photo_path', ''),
    coalesce((p ->> 'unknown')::boolean, false),
    coalesce(array(select jsonb_array_elements_text(p -> 'parents'))::uuid[], '{}'),
    coalesce(array(select jsonb_array_elements_text(p -> 'spouses'))::uuid[], '{}'),
    now(), auth.uid())
  on conflict (id) do update set
    name = excluded.name, kunya = excluded.kunya, family_name = excluded.family_name, gender = excluded.gender,
    birth_year = excluded.birth_year, birth_month = excluded.birth_month, birth_day = excluded.birth_day,
    approx = excluded.approx, dead = excluded.dead, death_year = excluded.death_year,
    death_month = excluded.death_month, death_day = excluded.death_day, birth_place = excluded.birth_place,
    city = excluded.city, country = excluded.country, phone = excluded.phone, note = excluded.note,
    photo_path = excluded.photo_path, unknown = excluded.unknown, parents = excluded.parents,
    spouses = excluded.spouses, updated_at = now(), updated_by = auth.uid();
end;
$$;
revoke all on function public._upsert_person(uuid, jsonb) from public;

-- Removes links to people that are not in the family any more, and links across families.
create or replace function public._clean_links(f uuid) returns void
language sql security definer set search_path = public as $$
  update public.people p set
    parents = coalesce(array(select x from unnest(p.parents) x
                             where exists (select 1 from public.people q where q.id = x and q.family_id = f and q.id <> p.id)), '{}'),
    spouses = coalesce(array(select x from unnest(p.spouses) x
                             where exists (select 1 from public.people q where q.id = x and q.family_id = f and q.id <> p.id)), '{}')
  where p.family_id = f
    and (exists (select 1 from unnest(p.parents) x where not exists (select 1 from public.people q where q.id = x and q.family_id = f and q.id <> p.id))
      or exists (select 1 from unnest(p.spouses) x where not exists (select 1 from public.people q where q.id = x and q.family_id = f and q.id <> p.id)));
$$;
revoke all on function public._clean_links(uuid) from public;

-- Creates a family with the caller as owner and their own card in the tree.
create or replace function public.create_family(family_name text, me jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  fid uuid;
  pid uuid := coalesce((me ->> 'id')::uuid, gen_random_uuid());
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.families (name, invite_code, created_by)
  values (trim(family_name), public.new_invite_code(), auth.uid()) returning id into fid;
  perform public._upsert_person(fid, (me - 'parents' - 'spouses') || jsonb_build_object('id', pid));
  insert into public.members (family_id, user_id, person_id, role) values (fid, auth.uid(), pid, 'owner');
  insert into public.profiles (id, display_name) values (auth.uid(), coalesce(me ->> 'name', ''))
  on conflict (id) do nothing;
  return fid;
end;
$$;

-- What someone with an invite code may see before joining: the family name and the living people
-- who are not yet linked to an account (to pick their own card). No phone numbers or notes.
create or replace function public.preview_family(code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  f public.families;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into f from public.families where invite_code = upper(trim(code));
  if f.id is null then return null; end if;
  return jsonb_build_object(
    'family_id', f.id,
    'name', f.name,
    'owner', (select p.name from public.members m join public.people p on p.id = m.person_id
              where m.family_id = f.id and m.role = 'owner'),
    'count', (select count(*) from public.people where family_id = f.id and not unknown),
    'people', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'gender', p.gender, 'birth_year', p.birth_year, 'city', p.city,
        'father', (select fa.name from public.people fa where fa.id = any (p.parents) and fa.gender = 'm' and not fa.unknown limit 1),
        'family_name', p.family_name)
      order by p.birth_year desc nulls last)
      from public.people p
      where p.family_id = f.id and not p.unknown and not p.dead
        and not exists (select 1 from public.members m where m.person_id = p.id)), '[]'::jsonb));
end;
$$;

create or replace function public.join_family(code text, person uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  fid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into fid from public.families where invite_code = upper(trim(code));
  if fid is null then raise exception 'invalid code'; end if;
  if exists (select 1 from public.members where family_id = fid and user_id = auth.uid()) then
    return fid;
  end if;
  if not exists (select 1 from public.people where id = person and family_id = fid and not unknown) then
    raise exception 'person not in family';
  end if;
  if exists (select 1 from public.members where person_id = person) then
    raise exception 'person already linked';
  end if;
  insert into public.members (family_id, user_id, person_id, role) values (fid, auth.uid(), person, 'member');
  insert into public.profiles (id, display_name)
  values (auth.uid(), (select name from public.people where id = person))
  on conflict (id) do nothing;
  return fid;
end;
$$;

-- Applies a set of person rows and deletions computed by the app (owners and admins only).
-- When a proposal id is given, the proposal is marked accepted in the same transaction.
create or replace function public.apply_changes(f uuid, upserts jsonb, deletes uuid[], proposal uuid default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  p jsonb;
begin
  if not public.is_admin(f) then raise exception 'not allowed'; end if;
  if deletes is not null and exists (select 1 from public.members where family_id = f and person_id = any (deletes)) then
    raise exception 'cannot delete a member card';
  end if;
  if proposal is not null and not exists (select 1 from public.proposals where id = proposal and family_id = f and status = 'pending') then
    raise exception 'proposal not pending';
  end if;
  for p in select * from jsonb_array_elements(coalesce(upserts, '[]'::jsonb)) loop
    perform public._upsert_person(f, p);
  end loop;
  if deletes is not null and cardinality(deletes) > 0 then
    delete from public.people where family_id = f and id = any (deletes);
  end if;
  perform public._clean_links(f);
  if proposal is not null then
    update public.proposals set status = 'accepted', decided_by = auth.uid(), decided_at = now()
    where id = proposal;
  end if;
end;
$$;

create or replace function public.propose(f uuid, change jsonb, snapshot jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
begin
  if not public.is_member(f) then raise exception 'not allowed'; end if;
  if change ->> 'kind' not in ('add', 'edit', 'photo', 'del') then raise exception 'bad change'; end if;
  if octet_length(change::text) > 20000 then raise exception 'change too large'; end if;
  insert into public.proposals (family_id, author, change, snapshot)
  values (f, auth.uid(), change, snapshot) returning id into rid;
  return rid;
end;
$$;

create or replace function public.reject_proposal(proposal uuid, why text) returns void
language plpgsql security definer set search_path = public as $$
declare
  f uuid;
begin
  select family_id into f from public.proposals where id = proposal and status = 'pending';
  if f is null then raise exception 'proposal not pending'; end if;
  if not public.is_admin(f) then raise exception 'not allowed'; end if;
  update public.proposals set status = 'rejected', reason = left(coalesce(why, ''), 500),
    decided_by = auth.uid(), decided_at = now()
  where id = proposal;
end;
$$;

create or replace function public.withdraw_proposal(proposal uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.proposals set status = 'withdrawn', decided_at = now()
  where id = proposal and author = auth.uid() and status = 'pending';
  if not found then raise exception 'not allowed'; end if;
end;
$$;

create or replace function public.set_member_role(f uuid, target uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role(f) is distinct from 'owner' then raise exception 'not allowed'; end if;
  if new_role not in ('admin', 'member') then raise exception 'bad role'; end if;
  update public.members set role = new_role where family_id = f and user_id = target and role <> 'owner';
  if not found then raise exception 'no such member'; end if;
end;
$$;

create or replace function public.transfer_ownership(f uuid, target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role(f) is distinct from 'owner' then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.members where family_id = f and user_id = target and user_id <> auth.uid()) then
    raise exception 'no such member';
  end if;
  update public.members set role = 'admin' where family_id = f and user_id = auth.uid();
  update public.members set role = 'owner' where family_id = f and user_id = target;
end;
$$;

-- Owners remove anyone but themselves; admins remove plain members; anyone may leave (except the owner).
create or replace function public.remove_member(f uuid, target uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me text := public.my_role(f);
  them text;
begin
  select role into them from public.members where family_id = f and user_id = target;
  if them is null then raise exception 'no such member'; end if;
  if them = 'owner' then raise exception 'transfer ownership first'; end if;
  if not (target = auth.uid() or me = 'owner' or (me = 'admin' and them = 'member')) then
    raise exception 'not allowed';
  end if;
  delete from public.members where family_id = f and user_id = target;
end;
$$;

-- "This card is me": link the caller's membership to another card that no one else has.
create or replace function public.set_my_person(f uuid, person uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member(f) then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.people where id = person and family_id = f and not unknown) then
    raise exception 'person not in family';
  end if;
  if exists (select 1 from public.members where person_id = person and user_id <> auth.uid()) then
    raise exception 'person already linked';
  end if;
  update public.members set person_id = person where family_id = f and user_id = auth.uid();
end;
$$;

create or replace function public.regenerate_invite_code(f uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  code text := public.new_invite_code();
begin
  if not public.is_admin(f) then raise exception 'not allowed'; end if;
  update public.families set invite_code = code where id = f;
  return code;
end;
$$;

create or replace function public.rename_family(f uuid, new_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role(f) is distinct from 'owner' then raise exception 'not allowed'; end if;
  update public.families set name = trim(new_name) where id = f;
end;
$$;

-- Deletes the caller's account. Families the caller owns are deleted with everything in them;
-- in other families their card stays in the tree. Photos in storage are removed by the app first.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from public.families where id in (select family_id from public.members where user_id = uid and role = 'owner');
  delete from auth.users where id = uid;
end;
$$;

-- Supabase lets anyone call new functions by default: allow only signed-in users, and only these.
do $$
declare
  r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' loop
    execute format('revoke execute on function %s from public', r.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke execute on function %s from anon', r.sig);
    end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then
      execute format('revoke execute on function %s from authenticated', r.sig);
    end if;
  end loop;
end;
$$;

grant execute on function
  public.my_role(uuid), public.is_member(uuid), public.is_admin(uuid),
  public.create_family(text, jsonb), public.preview_family(text), public.join_family(text, uuid),
  public.apply_changes(uuid, jsonb, uuid[], uuid), public.propose(uuid, jsonb, jsonb),
  public.reject_proposal(uuid, text), public.withdraw_proposal(uuid),
  public.set_member_role(uuid, uuid, text), public.transfer_ownership(uuid, uuid),
  public.remove_member(uuid, uuid), public.set_my_person(uuid, uuid),
  public.regenerate_invite_code(uuid), public.rename_family(uuid, text), public.delete_account()
to authenticated;

-- Live updates for the app (the publication exists on Supabase).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.people, public.proposals, public.members, public.families;
  end if;
end;
$$;
