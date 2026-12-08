-- ============================================================
-- 0007 — Estacionamento: vaga reservada por reserva
-- Rodar UMA VEZ no SQL Editor do projeto Supabase. Idempotente.
-- ============================================================

-- Vaga pode ficar reservada por uma reserva (baixa automática no check-out/cancelamento).
alter table public.estacionamento
  add column if not exists reserva_id bigint references public.reservas(id) on delete set null;

create index if not exists idx_estacionamento_reserva on public.estacionamento(reserva_id);
