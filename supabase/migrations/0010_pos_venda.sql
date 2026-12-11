-- 0010 — Pós-venda: templates editáveis + respostas NPS + URL de avaliação Google + regra VIP
-- Rodar no SQL Editor do Supabase. Idempotente.
create table if not exists public.pos_venda_templates (
  chave      text primary key,
  nome       text not null,
  corpo      text not null,
  ativo      boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.pos_venda_templates enable row level security;
drop policy if exists pos_venda_templates_select on public.pos_venda_templates;
create policy pos_venda_templates_select on public.pos_venda_templates for select to authenticated using (true);
drop policy if exists pos_venda_templates_update on public.pos_venda_templates;
create policy pos_venda_templates_update on public.pos_venda_templates for update to authenticated using (true) with check (true);
drop policy if exists pos_venda_templates_insert on public.pos_venda_templates;
create policy pos_venda_templates_insert on public.pos_venda_templates for insert to authenticated with check (true);

insert into public.pos_venda_templates (chave, nome, corpo) values
  ('agradecimento', 'Agradecimento (D+1 do check-out)',
   'Olá, {{primeiro_nome}}! Aqui é a recepção da Pousada do Sossego. Foi um prazer receber você. Se puder, avalie sua experiência rapidinho (0–10): {{link_nps}} — ajuda muito a gente. Uma ótima semana!'),
  ('nps', 'Pedido de avaliação (NPS)',
   'Oi, {{primeiro_nome}}! Pode nos dar uma nota de 0 a 10 sobre a sua estadia na Pousada do Sossego? {{link_nps}} Leva 30 segundos. Obrigado!'),
  ('reativacao', 'Reengajamento (hóspede que não volta)',
   'Oi, {{primeiro_nome}}, tudo bem? Faz um tempo que você não passa por aqui (da última vez, {{ultima_estada}}). Que tal um fim de semana de descanso na Pousada do Sossego? Responda aqui e reservo suas datas.')
on conflict (chave) do nothing;

create table if not exists public.nps_respostas (
  id          bigint generated always as identity primary key,
  reserva_id  bigint unique references public.reservas(id) on delete set null,
  cliente_id  bigint references public.clientes(id) on delete set null,
  nota        int not null check (nota between 0 and 10),
  comentario  text,
  created_at  timestamptz not null default now()
);
alter table public.nps_respostas enable row level security;
drop policy if exists nps_respostas_select on public.nps_respostas;
create policy nps_respostas_select on public.nps_respostas for select to authenticated using (true);
-- Inserts são feitos pelo /api/nps via service role (página pública com token da reserva).

alter table public.estabelecimento
  add column if not exists google_review_url text;
alter table public.estabelecimento
  add column if not exists vip_min_estadias int not null default 3;
