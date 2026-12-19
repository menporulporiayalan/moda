-- Apply once to the dedicated móda project. Enforce invitation by verified email.
begin;
create schema if not exists moda_private;
revoke all on schema moda_private from public, anon, authenticated;
create table moda_private.invites (
  email text primary key check (email = lower(trim(email)))
);
create function public.moda_invited() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u join moda_private.invites i on lower(u.email)=i.email
    where u.id=(select auth.uid()) and u.email_confirmed_at is not null
  )
$$;
revoke all on function public.moda_invited() from public, anon;
grant execute on function public.moda_invited() to authenticated;

create table public.moda_wardrobes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  version integer not null default 1 check (version>0),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data)='object')
);
alter table public.moda_wardrobes enable row level security;
revoke all on public.moda_wardrobes from public, anon, authenticated;
grant select, insert, update(data,version) on public.moda_wardrobes to authenticated;
create policy moda_owner on public.moda_wardrobes for all to authenticated
  using (owner_id=(select auth.uid()) and (select public.moda_invited()))
  with check (owner_id=(select auth.uid()) and (select public.moda_invited()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('moda-photos','moda-photos',false,5000000,array['image/jpeg']);
create policy moda_read on storage.objects for select to authenticated using (
  bucket_id='moda-photos' and (storage.foldername(name))[1]=(select auth.uid())::text
  and (select public.moda_invited())
);
create policy moda_upload on storage.objects for insert to authenticated with check (
  bucket_id='moda-photos' and (storage.foldername(name))[1]=(select auth.uid())::text
  and (select public.moda_invited())
);
create policy moda_delete on storage.objects for delete to authenticated using (
  bucket_id='moda-photos' and (storage.foldername(name))[1]=(select auth.uid())::text
  and (select public.moda_invited())
);
commit;
