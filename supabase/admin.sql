-- Owner dashboard: usage numbers across all families, readable only by accounts listed in admins.
-- Run once in Supabase → SQL Editor. The first account ever created becomes the admin.

create table if not exists admins (
  user_id uuid primary key references auth.users on delete cascade
);
alter table admins enable row level security; -- no policies: only the function below reads it

insert into admins (user_id)
select id from auth.users order by created_at limit 1
on conflict do nothing;

create or replace function admin_stats() returns json
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'not admin';
  end if;
  return json_build_object(
    'totals', json_build_object(
      'families',   (select count(*) from auth.users),
      'kids',       (select count(*) from public.kids),
      'sets',       (select count(*) from public.sets),
      'sets_today', (select count(*) from public.sets where created_at >= date_trunc('day', now())),
      'uploads',    (select count(*) from public.sets where source = 'upload'),
      'suggests',   (select count(*) from public.sets where source = 'suggest'),
      'solved',     (select count(*) from public.progress p, jsonb_object_keys(coalesce(p.data->'done', '{}'::jsonb)))
    ),
    'families', (select coalesce(json_agg(r order by r.joined desc), '[]'::json) from (
      select
        u.email,
        u.created_at as joined,
        u.last_sign_in_at as last_login,
        (select count(*) from public.kids k where k.family_id = u.id) as kids,
        (select string_agg(k.grade::text, '،' order by k.grade) from public.kids k where k.family_id = u.id) as grades,
        (select count(*) from public.sets s where s.family_id = u.id and s.source = 'upload') as uploads,
        (select count(*) from public.sets s where s.family_id = u.id and s.source = 'suggest') as suggests,
        (select count(*) from public.progress p, jsonb_object_keys(coalesce(p.data->'done', '{}'::jsonb)) where p.family_id = u.id) as solved,
        greatest(
          (select max(s.created_at) from public.sets s where s.family_id = u.id),
          (select max(p.updated_at) from public.progress p where p.family_id = u.id),
          u.last_sign_in_at
        ) as last_active
      from auth.users u
    ) r)
  );
end $$;

revoke all on function admin_stats() from public, anon;
grant execute on function admin_stats() to authenticated;

create or replace function is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function is_admin() from public, anon;
grant execute on function is_admin() to authenticated;
