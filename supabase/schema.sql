-- Family learning platform: database schema for Supabase.
-- Run once in Supabase → SQL Editor → New query → paste everything → Run.
-- Every row belongs to one family (= one parent login). Row Level Security keeps families apart.

create table if not exists families (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text,
  pin text not null default '1234',
  created_at timestamptz not null default now()
);

create table if not exists kids (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default auth.uid() references families on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  grade int not null check (grade between 1 and 12),
  theme text not null default 'blue',
  created_at timestamptz not null default now()
);

create table if not exists sets (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default auth.uid() references families on delete cascade,
  kid_id uuid not null references kids on delete cascade,
  subject text not null,
  date date not null default current_date,
  title text,
  questions jsonb not null,
  source text not null default 'upload',
  created_at timestamptz not null default now()
);
create index if not exists sets_family_idx on sets (family_id, date);

create table if not exists progress (
  kid_id uuid primary key references kids on delete cascade,
  family_id uuid not null default auth.uid() references families on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists gifts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default auth.uid() references families on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  cost int not null check (cost > 0),
  created_at timestamptz not null default now()
);

create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default auth.uid() references families on delete cascade,
  kid_id uuid not null references kids on delete cascade,
  gift text not null,
  cost int not null,
  status text not null default 'pending' check (status in ('pending','ok','no')),
  created_at timestamptz not null default now()
);

-- logged-in parents reach these tables through the API; RLS below limits them to their own rows
grant select, insert, update, delete on families, kids, sets, progress, gifts, requests to authenticated;

alter table families enable row level security;
alter table kids     enable row level security;
alter table sets     enable row level security;
alter table progress enable row level security;
alter table gifts    enable row level security;
alter table requests enable row level security;

drop policy if exists own on families;
create policy own on families for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists own on kids;
create policy own on kids for all to authenticated
  using (family_id = auth.uid()) with check (family_id = auth.uid());

drop policy if exists own on gifts;
create policy own on gifts for all to authenticated
  using (family_id = auth.uid()) with check (family_id = auth.uid());

-- rows that point at a kid must point at one of this family's kids
drop policy if exists own on sets;
create policy own on sets for all to authenticated
  using (family_id = auth.uid())
  with check (family_id = auth.uid() and exists (select 1 from kids k where k.id = kid_id and k.family_id = auth.uid()));

drop policy if exists own on progress;
create policy own on progress for all to authenticated
  using (family_id = auth.uid())
  with check (family_id = auth.uid() and exists (select 1 from kids k where k.id = kid_id and k.family_id = auth.uid()));

drop policy if exists own on requests;
create policy own on requests for all to authenticated
  using (family_id = auth.uid())
  with check (family_id = auth.uid() and exists (select 1 from kids k where k.id = kid_id and k.family_id = auth.uid()));

-- private bucket for lesson photos; each family writes only inside its own folder (<user id>/...)
insert into storage.buckets (id, name, public, file_size_limit)
values ('lessons', 'lessons', false, 15728640)
on conflict (id) do nothing;

drop policy if exists "own lesson files" on storage.objects;
create policy "own lesson files" on storage.objects for all to authenticated
  using (bucket_id = 'lessons' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'lessons' and (storage.foldername(name))[1] = auth.uid()::text);
