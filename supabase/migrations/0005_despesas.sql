-- 0005 — Despesas/custos operacionais (para o DRE simplificado no Financeiro)
-- Idempotente; nada é apagado.
create table if not exists public.despesas (
  id          bigint generated always as identity primary key,
  data        date not null,
  categoria   text not null default 'Outros',
  descricao   text not null,
  valor       numeric(11,2) not null check (valor >= 0),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists idx_despesas_data on public.despesas(data);

alter table public.despesas enable row level security;
drop policy if exists authenticated_all on public.despesas;
create policy authenticated_all on public.despesas
  for all to authenticated using (true) with check (true);
