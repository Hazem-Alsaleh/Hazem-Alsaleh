-- Private bucket for photos. Paths are "<family id>/<file>", and access follows family membership:
-- members may read and upload (an upload by a member only becomes visible through an accepted proposal),
-- owners and admins may delete.

create or replace function public.photo_family(path text) returns uuid
language sql immutable as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(path, '/', 1)::uuid end;
$$;
revoke execute on function public.photo_family(text) from public;
grant execute on function public.photo_family(text) to authenticated;

do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    raise notice 'no storage schema (not Supabase): skipping photo bucket';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do nothing;
  execute $p$create policy "members read family photos" on storage.objects for select to authenticated
    using (bucket_id = 'photos' and public.is_member(public.photo_family(name)))$p$;
  execute $p$create policy "members upload family photos" on storage.objects for insert to authenticated
    with check (bucket_id = 'photos' and public.is_member(public.photo_family(name)))$p$;
  execute $p$create policy "admins delete family photos" on storage.objects for delete to authenticated
    using (bucket_id = 'photos' and public.is_admin(public.photo_family(name)))$p$;
end;
$$;
