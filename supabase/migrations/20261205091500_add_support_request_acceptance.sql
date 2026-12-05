begin;

alter table public.support_requests
  add column if not exists status text not null default 'pending'
    check (status in ('pending', 'accepted')),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists telegram_notification_claimed_at timestamptz,
  add column if not exists telegram_notified_at timestamptz,
  add column if not exists accepted_at timestamptz,
  add column if not exists accepted_by_telegram_id text;

create unique index if not exists support_requests_one_pending_per_user_idx
  on public.support_requests (user_id)
  where status = 'pending' and user_id is not null;

commit;
