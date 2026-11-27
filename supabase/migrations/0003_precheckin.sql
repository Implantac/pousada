-- ============================================================
-- 0003 — Pré-check-in online (link mágico por reserva)
-- Rodar UMA VEZ no SQL Editor do projeto Supabase. Idempotente.
-- ============================================================
alter table public.reservas
  add column if not exists precheckin_token uuid;

alter table public.reservas
  add column if not exists precheckin_em timestamptz;

-- backfill de reservas já existentes
update public.reservas
  set precheckin_token = gen_random_uuid()
  where precheckin_token is null;

alter table public.reservas
  alter column precheckin_token set default gen_random_uuid();

create unique index if not exists idx_reservas_precheckin_token
  on public.reservas(precheckin_token);
