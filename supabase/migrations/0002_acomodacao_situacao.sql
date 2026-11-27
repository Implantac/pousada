-- ============================================================
-- 0002 — Situação operacional da acomodação (disponível/limpeza/manutenção)
-- Rodar UMA VEZ no SQL Editor do projeto Supabase. Idempotente.
-- ============================================================
alter table public.acomodacoes
  add column if not exists situacao text not null default 'disponivel';

alter table public.acomodacoes
  drop constraint if exists acomodacoes_situacao_check;

alter table public.acomodacoes
  add constraint acomodacoes_situacao_check
  check (situacao in ('disponivel', 'limpeza', 'manutencao'));

create index if not exists idx_acomodacoes_situacao
  on public.acomodacoes(situacao);
