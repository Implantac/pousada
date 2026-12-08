-- ============================================================
-- 0006 — Frigobar ↔ Estoque (baixa automática)
-- Rodar UMA VEZ no SQL Editor do projeto Supabase. Idempotente.
-- ============================================================

-- Item do frigobar pode ser vinculado a um item de estoque (ex.: "Água (cx 12un)").
alter table public.itens_frigobar
  add column if not exists estoque_item_id bigint references public.itens_estoque(id) on delete set null;

create index if not exists idx_itens_frigobar_estoque on public.itens_frigobar(estoque_item_id);

-- Consumo registra de qual item de estoque foi debitado (para estornar se removido).
alter table public.consumo
  add column if not exists estoque_item_id bigint references public.itens_estoque(id) on delete set null;
