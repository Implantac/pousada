-- 0012_tarifas_sazonais.sql — Tarifas sazonais / feriados
-- Tarifa por faixa de datas, global (acomodacao_id NULL) ou específica de uma acomodação.
-- Independente do valor_diaria base; as reservas somam noite a noite (sazonal quando vigência cobre a data).
create table if not exists public.tarifas_sazonais (
  id            bigint generated always as identity primary key,
  acomodacao_id bigint null references public.acomodacoes(id) on delete cascade,
  nome          text not null,
  de            date not null,
  ate           date not null,
  valor_diaria  numeric(12,2) not null check (valor_diaria >= 0),
  ativo         boolean not null default true,
  created_at    timestamptz not null default now(),
  check (ate >= de)
);
create index if not exists tarifas_sazonais_vigencia_idx on public.tarifas_sazonais (de, ate);
alter table public.tarifas_sazonais enable row level security;
drop policy if exists tarifas_select on public.tarifas_sazonais;
create policy tarifas_select on public.tarifas_sazonais for select to authenticated using (true);
drop policy if exists tarifas_insert on public.tarifas_sazonais;
create policy tarifas_insert on public.tarifas_sazonais for insert to authenticated with check (true);
drop policy if exists tarifas_update on public.tarifas_sazonais;
create policy tarifas_update on public.tarifas_sazonais for update to authenticated using (true) with check (true);
drop policy if exists tarifas_delete on public.tarifas_sazonais;
create policy tarifas_delete on public.tarifas_sazonais for delete to authenticated using (true);
