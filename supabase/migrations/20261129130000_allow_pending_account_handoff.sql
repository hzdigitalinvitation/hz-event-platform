begin;

create or replace function public.transfer_client_account(p_client_id uuid, p_target_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text;
  target_user_id uuid;
  current_email text;
begin
  if (select auth.uid()) is null or public.current_profile_role() <> 'owner' then
    raise exception 'Owner access required' using errcode = '42501';
  end if;

  normalized_email := lower(trim(coalesce(p_target_email, '')));
  if normalized_email = '' or length(normalized_email) > 320
    or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid recipient email';
  end if;

  select c.email
  into current_email
  from public.clients c
  where c.id = p_client_id
  for update;
  if not found then
    raise exception 'Client account not found';
  end if;

  if lower(current_email) = normalized_email then
    return;
  end if;

  if exists (
    select 1 from public.profiles p
    where lower(p.email) = normalized_email
      and p.role = 'owner'
  ) then
    raise exception 'The owner account cannot be assigned to a client';
  end if;

  if exists (
    select 1 from public.profiles p
    where lower(p.email) = normalized_email
      and p.role = 'client'
      and p.client_id is not null
      and p.client_id <> p_client_id
  ) then
    raise exception 'Recipient already has client access';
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

  update public.profiles
  set client_id = null
  where client_id = p_client_id and id is distinct from target_user_id;

  update public.clients
  set linked_user_id = target_user_id,
      email = normalized_email,
      status = case when target_user_id is null then 'invited' else 'active' end,
      updated_at = now()
  where id = p_client_id;

  if target_user_id is not null then
    update public.profiles
    set client_id = p_client_id
    where id = target_user_id;
  end if;
end;
$$;

revoke execute on function public.transfer_client_account(uuid, text) from public, anon;
grant execute on function public.transfer_client_account(uuid, text) to authenticated;

commit;
