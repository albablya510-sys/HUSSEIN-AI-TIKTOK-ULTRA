create table if not exists public.user_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null default 'user' check (role in ('owner','user')),
 phone text unique,
 display_name text,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare assigned_role text := 'user';
begin
 if lower(coalesce(new.email,'')) = 'albablya510@gmail.com' and new.email_confirmed_at is not null then assigned_role := 'owner'; end if;
 insert into public.user_profiles(user_id,role,phone,display_name)
 values(new.id,assigned_role,nullif(new.phone,''),coalesce(new.raw_user_meta_data->>'display_name',''))
 on conflict(user_id) do nothing;
 return new;
end; $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- Backfill the already-verified primary owner account created before this migration.
insert into public.user_profiles(user_id,role,phone,display_name)
select id,'owner',nullif(phone,''),coalesce(raw_user_meta_data->>'display_name','')
from auth.users
where lower(coalesce(email,''))='albablya510@gmail.com' and email_confirmed_at is not null
on conflict(user_id) do update set role='owner',updated_at=now();

alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from anon,authenticated;
grant select on public.user_profiles to authenticated;
drop policy if exists "Users can read their own profile" on public.user_profiles;
create policy "Users can read their own profile" on public.user_profiles
for select to authenticated using ((select auth.uid()) = user_id);
create index if not exists user_profiles_active_role_idx on public.user_profiles(role,is_active);
create or replace function public.set_profile_updated_at()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists user_profiles_set_updated_at on public.user_profiles;
create trigger user_profiles_set_updated_at before update on public.user_profiles
for each row execute function public.set_profile_updated_at();
