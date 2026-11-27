-- 0004 — Canal de origem da reserva (para relatório comercial / atribuição de receita)
-- Idempotente; nada é apagado.
alter table public.reservas
  add column if not exists canal text;

create index if not exists idx_reservas_canal on public.reservas(canal);
