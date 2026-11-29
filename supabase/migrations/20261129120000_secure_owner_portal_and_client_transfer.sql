begin;

create unique index if not exists profiles_single_owner_idx
  on public.profiles (role)
  where role = 'owner';

create unique index if not exists profiles_one_client_per_login_idx
  on public.profiles (client_id)
  where client_id is not null;

create unique index if not exists clients_one_login_per_user_idx
  on public.clients (linked_user_id)
  where linked_user_id is not null;

create unique index if not exists clients_unique_email_ci_idx
  on public.clients (lower(email));

create table if not exists public.workspace_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references public.profiles(id) on delete restrict
);

alter table public.workspace_owner enable row level security;
revoke all on public.workspace_owner from public, anon, authenticated;

do $$
declare
  owner_total integer;
begin
  select count(*) into owner_total from public.profiles where role = 'owner';
  if owner_total <> 1 then
    raise exception 'Expected exactly one current workspace owner, found %', owner_total;
  end if;

  insert into public.workspace_owner (singleton, user_id)
  select true, id from public.profiles where role = 'owner'
  on conflict (singleton) do nothing;
end;
$$;

create or replace function public.current_profile_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.workspace_owner o
      where o.singleton = true and o.user_id = (select auth.uid())
    ) then 'owner'
    else coalesce((
      select p.role from public.profiles p where p.id = (select auth.uid())
    ), 'client')
  end;
$$;

revoke execute on function public.claim_workspace_owner() from public, anon, authenticated;

create or replace function public.transfer_client_account(p_client_id uuid, p_target_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text;
  target_user_id uuid;
  current_linked_user_id uuid;
begin
  if (select auth.uid()) is null or public.current_profile_role() <> 'owner' then
    raise exception 'Owner access required' using errcode = '42501';
  end if;

  normalized_email := lower(trim(coalesce(p_target_email, '')));
  if normalized_email = '' or length(normalized_email) > 320 then
    raise exception 'Enter a valid recipient email';
  end if;

  select c.linked_user_id into current_linked_user_id
  from public.clients c where c.id = p_client_id for update;
  if not found then
    raise exception 'Client account not found';
  end if;

  select p.id into target_user_id
  from public.profiles p
  where lower(p.email) = normalized_email
    and p.email_verified = true
    and p.role = 'client'
    and (p.client_id is null or p.client_id = p_client_id)
  order by p.created_at desc
  limit 1
  for update;

  if target_user_id is null then
    raise exception 'Recipient must have a verified client account that is not assigned to another client';
  end if;

  if current_linked_user_id = target_user_id then
    return;
  end if;

  update public.profiles
  set client_id = null
  where client_id = p_client_id and id <> target_user_id;

  update public.clients
  set linked_user_id = target_user_id,
      email = normalized_email,
      status = 'active',
      updated_at = now()
  where id = p_client_id;

  update public.profiles
  set client_id = p_client_id
  where id = target_user_id;
end;
$$;

revoke execute on function public.transfer_client_account(uuid, text) from public, anon;
grant execute on function public.transfer_client_account(uuid, text) to authenticated;

commit;
