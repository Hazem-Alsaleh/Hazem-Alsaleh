-- Run after stub_supabase.sql and the migrations, on a throwaway database:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/db_test.sql
-- Every check raises an exception when it fails, so the script stops at the first failure.

\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set C '''cccccccc-0000-0000-0000-000000000003'''

insert into auth.users (id) values (:A), (:B), (:C);

create or replace function pg_temp.expect_error(sql text, needle text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'expected error "%" from: %', needle, sql;
exception when others then
  if position(needle in sqlerrm) = 0 then raise exception 'wrong error for %: % (wanted %)', sql, sqlerrm, needle; end if;
end $$;
grant execute on function pg_temp.expect_error(text, text) to anon, authenticated;

create table pg_temp.ids (k text primary key, v text);
grant all on pg_temp.ids to anon, authenticated;

-- anonymous callers can do nothing
set role anon;
select pg_temp.expect_error($$select public.create_family('x', '{"name":"x","gender":"m"}')$$, 'permission denied');
reset role;

-- A creates a family
select set_config('request.jwt.claim.sub', :A, false) \gset ignored_
set role authenticated;
insert into pg_temp.ids values ('fam', public.create_family('عائلة الحسن', '{"id":"11111111-0000-0000-0000-000000000001","name":"يوسف","gender":"m","family_name":"الحسن"}')::text);
do $$
declare f uuid := (select v::uuid from pg_temp.ids where k = 'fam');
begin
  if public.my_role(f) <> 'owner' then raise exception 'creator is not owner'; end if;
  if (select count(*) from public.people where family_id = f) <> 1 then raise exception 'owner card missing'; end if;
  if (select invite_code from public.families where id = f) !~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$' then raise exception 'bad code'; end if;
  -- add father, mother and a sister for Yusuf
  perform public.apply_changes(f, jsonb_build_array(
    jsonb_build_object('id', '11111111-0000-0000-0000-000000000002', 'name', 'محمد', 'gender', 'm', 'birth_year', 1950, 'spouses', jsonb_build_array('11111111-0000-0000-0000-000000000003')),
    jsonb_build_object('id', '11111111-0000-0000-0000-000000000003', 'name', 'فاطمة', 'gender', 'f', 'spouses', jsonb_build_array('11111111-0000-0000-0000-000000000002')),
    jsonb_build_object('id', '11111111-0000-0000-0000-000000000004', 'name', 'ليلى', 'gender', 'f', 'birth_year', 1985, 'parents', jsonb_build_array('11111111-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000003')),
    jsonb_build_object('id', '11111111-0000-0000-0000-000000000001', 'name', 'يوسف', 'gender', 'm', 'family_name', 'الحسن', 'parents', jsonb_build_array('11111111-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000003'))
  ), '{}', null);
  if (select count(*) from public.people where family_id = f) <> 4 then raise exception 'apply_changes did not add people'; end if;
  if (select cardinality(parents) from public.people where id = '11111111-0000-0000-0000-000000000001') <> 2 then raise exception 'parents not linked'; end if;
end $$;
insert into pg_temp.ids select 'code', invite_code from public.families;
reset role;

-- C is an outsider
select set_config('request.jwt.claim.sub', :C, false) \gset ignored_
set role authenticated;
do $$
declare f uuid := (select v::uuid from pg_temp.ids where k = 'fam');
begin
  if (select count(*) from public.people) <> 0 then raise exception 'outsider sees people'; end if;
  if (select count(*) from public.families) <> 0 then raise exception 'outsider sees family'; end if;
  perform pg_temp.expect_error(format('select public.apply_changes(%L, %L, %L, null)', f, '[{"id":"11111111-0000-0000-0000-000000000009","name":"x","gender":"m"}]', '{}'), 'not allowed');
  perform pg_temp.expect_error(format('select public.propose(%L, %L)', f, '{"kind":"add"}'), 'not allowed');
  if public.preview_family('NOPE-NOPE') is not null then raise exception 'preview of bad code'; end if;
end $$;
-- C makes their own family; A must not be able to pull C's people into A's family
insert into pg_temp.ids values ('famC', public.create_family('عائلة أخرى', '{"id":"33333333-0000-0000-0000-000000000001","name":"سامر","gender":"m"}')::text);
reset role;

-- B joins A's family with the code and picks Laila's card
select set_config('request.jwt.claim.sub', :B, false) \gset ignored_
set role authenticated;
do $$
declare
  code text := (select v from pg_temp.ids where k = 'code');
  pv jsonb := public.preview_family(lower(code));
  f uuid;
begin
  if pv ->> 'name' <> 'عائلة الحسن' then raise exception 'preview name: %', pv; end if;
  if jsonb_array_length(pv -> 'people') <> 3 then raise exception 'preview should list 3 unlinked people: %', pv -> 'people'; end if;
  if exists (select 1 from jsonb_array_elements(pv -> 'people') x where x ->> 'id' = '11111111-0000-0000-0000-000000000001') then raise exception 'linked card offered'; end if;
  perform pg_temp.expect_error(format('select public.join_family(%L, %L)', code, '11111111-0000-0000-0000-000000000001'), 'already linked');
  f := public.join_family(code, '11111111-0000-0000-0000-000000000004');
  if public.my_role(f) <> 'member' then raise exception 'joined with wrong role'; end if;
  if (select count(*) from public.people) <> 4 then raise exception 'member cannot read tree'; end if;
  if (select count(*) from public.members) <> 2 then raise exception 'member cannot read members'; end if;
  if (select count(*) from public.profiles) <> 2 then raise exception 'member should see both profiles'; end if;
  -- a member cannot change the tree directly
  perform pg_temp.expect_error(format('select public.apply_changes(%L, %L, %L, null)', f, '[{"id":"11111111-0000-0000-0000-000000000004","name":"x","gender":"f"}]', '{}'), 'not allowed');
  perform pg_temp.expect_error(format('select public.set_member_role(%L, %L, %L)', f, 'bbbbbbbb-0000-0000-0000-000000000002', 'admin'), 'not allowed');
  perform pg_temp.expect_error(format('select public.regenerate_invite_code(%L)', f), 'not allowed');
  -- but can propose
  insert into pg_temp.ids values ('p1', public.propose(f, '{"kind":"add","anchor":"11111111-0000-0000-0000-000000000004","rel":"child","fields":{"name":"سلمى","gender":"f"}}')::text);
  insert into pg_temp.ids values ('p2', public.propose(f, '{"kind":"edit","pid":"11111111-0000-0000-0000-000000000002","fields":{"name":"محمد","gender":"m","birth_year":1948}}')::text);
  insert into pg_temp.ids values ('p3', public.propose(f, '{"kind":"del","pid":"11111111-0000-0000-0000-000000000003"}')::text);
  if (select count(*) from public.proposals) <> 3 then raise exception 'author cannot read own proposals'; end if;
  perform public.withdraw_proposal((select v::uuid from pg_temp.ids where k = 'p3'));
  perform pg_temp.expect_error(format('select public.reject_proposal(%L, %L)', (select v from pg_temp.ids where k = 'p2'), 'no'), 'not allowed');
  perform pg_temp.expect_error(format('select public.propose(%L, %L)', f, '{"kind":"hack"}'), 'bad change');
  -- cannot claim someone else's card
  perform pg_temp.expect_error(format('select public.set_my_person(%L, %L)', f, '11111111-0000-0000-0000-000000000001'), 'already linked');
end $$;
reset role;

-- A decides: accept p1 (app computes the rows), reject p2
select set_config('request.jwt.claim.sub', :A, false) \gset ignored_
set role authenticated;
do $$
declare f uuid := (select v::uuid from pg_temp.ids where k = 'fam');
begin
  if (select count(*) from public.proposals) <> 3 then raise exception 'owner should see all proposals'; end if;
  perform public.apply_changes(f, '[{"id":"11111111-0000-0000-0000-000000000005","name":"سلمى","gender":"f","parents":["11111111-0000-0000-0000-000000000004"]}]', '{}', (select v::uuid from pg_temp.ids where k = 'p1'));
  if (select status from public.proposals where id = (select v::uuid from pg_temp.ids where k = 'p1')) <> 'accepted' then raise exception 'p1 not accepted'; end if;
  perform pg_temp.expect_error(format('select public.apply_changes(%L, %L, %L, %L)', f, '[]', '{}', (select v from pg_temp.ids where k = 'p1')), 'not pending');
  perform public.reject_proposal((select v::uuid from pg_temp.ids where k = 'p2'), 'السنة الصحيحة ١٩٥٠');
  if (select reason from public.proposals where id = (select v::uuid from pg_temp.ids where k = 'p2')) <> 'السنة الصحيحة ١٩٥٠' then raise exception 'reason not saved'; end if;
  -- cannot pull another family's person in, cannot delete a member's card
  perform pg_temp.expect_error(format('select public.apply_changes(%L, %L, %L, null)', f, '[{"id":"33333333-0000-0000-0000-000000000001","name":"x","gender":"m"}]', '{}'), 'another family');
  perform pg_temp.expect_error(format('select public.apply_changes(%L, %L, %L, null)', f, '[]', '{11111111-0000-0000-0000-000000000004}'), 'member card');
  -- links to people outside the family are dropped
  perform public.apply_changes(f, '[{"id":"11111111-0000-0000-0000-000000000006","name":"عمر","gender":"m","parents":["33333333-0000-0000-0000-000000000001"]}]', '{}', null);
  if (select cardinality(parents) from public.people where id = '11111111-0000-0000-0000-000000000006') <> 0 then raise exception 'cross-family link kept'; end if;
  -- deleting the mother removes her from the children's parents
  perform public.apply_changes(f, '[]', '{11111111-0000-0000-0000-000000000003}', null);
  if (select parents from public.people where id = '11111111-0000-0000-0000-000000000001') <> '{11111111-0000-0000-0000-000000000002}'::uuid[] then raise exception 'dangling parent kept'; end if;
  if (select spouses from public.people where id = '11111111-0000-0000-0000-000000000002') <> '{}'::uuid[] then raise exception 'dangling spouse kept'; end if;
  -- roles
  perform public.set_member_role(f, 'bbbbbbbb-0000-0000-0000-000000000002', 'admin');
  perform pg_temp.expect_error(format('select public.remove_member(%L, %L)', f, 'aaaaaaaa-0000-0000-0000-000000000001'), 'transfer ownership first');
end $$;
reset role;

-- B is now an admin: can edit, cannot remove the owner or change roles
select set_config('request.jwt.claim.sub', :B, false) \gset ignored_
set role authenticated;
do $$
declare f uuid := (select v::uuid from pg_temp.ids where k = 'fam');
begin
  perform public.apply_changes(f, '[{"id":"11111111-0000-0000-0000-000000000006","name":"عمر","gender":"m","city":"حلب"}]', '{}', null);
  if (select city from public.people where id = '11111111-0000-0000-0000-000000000006') <> 'حلب' then raise exception 'admin edit failed'; end if;
  perform pg_temp.expect_error(format('select public.remove_member(%L, %L)', f, 'aaaaaaaa-0000-0000-0000-000000000001'), 'transfer ownership first');
  perform pg_temp.expect_error(format('select public.transfer_ownership(%L, %L)', f, 'bbbbbbbb-0000-0000-0000-000000000002'), 'not allowed');
  if (select count(*) from public.proposals) <> 3 then raise exception 'admin should see all proposals'; end if;
end $$;
reset role;

-- A hands the tree to B, then deletes their account: the family stays with B
select set_config('request.jwt.claim.sub', :A, false) \gset ignored_
set role authenticated;
do $$
declare f uuid := (select v::uuid from pg_temp.ids where k = 'fam');
begin
  perform public.transfer_ownership(f, 'bbbbbbbb-0000-0000-0000-000000000002');
  if public.my_role(f) <> 'admin' then raise exception 'old owner should become admin'; end if;
  perform public.delete_account();
end $$;
reset role;
do $$
begin
  if exists (select 1 from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001') then raise exception 'user not deleted'; end if;
  if (select count(*) from public.families) <> 2 then raise exception 'family should survive'; end if;
  if (select count(*) from public.members where family_id = (select v::uuid from pg_temp.ids where k = 'fam')) <> 1 then raise exception 'membership not removed'; end if;
  if not exists (select 1 from public.people where id = '11111111-0000-0000-0000-000000000001') then raise exception 'card should stay in the tree'; end if;
end $$;

-- B (now owner) deletes their account: the family goes with it
select set_config('request.jwt.claim.sub', :B, false) \gset ignored_
set role authenticated;
select public.delete_account();
reset role;
do $$
begin
  if (select count(*) from public.families) <> 1 then raise exception 'owned family not deleted'; end if;
  if (select count(*) from public.people where family_id = (select v::uuid from pg_temp.ids where k = 'fam')) <> 0 then raise exception 'people not deleted'; end if;
end $$;

select 'ALL DATABASE TESTS PASSED' as result;
