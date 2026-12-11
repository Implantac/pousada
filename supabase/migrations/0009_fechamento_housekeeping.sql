-- 0009 — Fechamento de dia (night audit) + PIN de housekeeping
-- Rodar no SQL Editor do Supabase. Idempotente.
--
-- fechamentos: snapshot imutável do dia fechado (competência check-out).
-- Sem policy de UPDATE/DELETE → o RLS nega qualquer edição; o histórico é à prova de adulteração pela app.
create table if not exists public.fechamentos (
  id         bigint generated always as identity primary key,
  data       date not null unique,
  user_id    uuid references auth.users(id) on delete set null,
  snapshot   jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.fechamentos enable row level security;
drop policy if exists fechamentos_select on public.fechamentos;
create policy fechamentos_select on public.fechamentos for select to authenticated using (true);
drop policy if exists fechamentos_insert on public.fechamentos;
create policy fechamentos_insert on public.fechamentos for insert to authenticated with check (true);

-- PIN compartilhado para a visão de camareira (/limpeza). A recepção configura em /configuracoes.
alter table public.estabelecimento
  add column if not exists housekeeping_pin text;
