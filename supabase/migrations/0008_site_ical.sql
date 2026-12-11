-- 0008 — Reserva direta do site + token do iCal
-- Adiciona UM campo ao estabelecimento: token público de exportação iCal.
-- Rodar no SQL Editor do Supabase. Idempotente.
alter table public.estabelecimento
  add column if not exists ical_token uuid not null default gen_random_uuid();

-- precheckin_token já existe (000003). Nada mais é alterado; nada é apagado.
