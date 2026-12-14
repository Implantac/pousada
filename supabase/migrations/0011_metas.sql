-- 0011_metas.sql — Metas mensais da pousada (receita e diárias, competência check-out).
-- Seguras para reaplicar (IF NOT EXISTS). Código faz probe: sem a coluna, esconde o bloco.
alter table public.estabelecimento
  add column if not exists meta_receita_mes numeric(12, 2);
alter table public.estabelecimento
  add column if not exists meta_diarias_mes int;
