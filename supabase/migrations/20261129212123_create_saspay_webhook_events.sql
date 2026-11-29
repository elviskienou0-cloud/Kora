-- Reconstructed from the applied Supabase migration history (version 20261129212123).
-- The event table is intentionally service-role-only; RLS is enabled with no client policies.
create table if not exists public.saspay_webhook_events (
  id text primary key,
  event_type text,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_status text not null default 'received',
  processing_error text
);
alter table public.saspay_webhook_events enable row level security;
revoke all on public.saspay_webhook_events from anon, authenticated;
grant all on public.saspay_webhook_events to service_role;
