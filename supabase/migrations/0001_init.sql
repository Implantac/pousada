-- ============================================================
-- POUSADA DO SOSSEGO — Schema inicial (clone moderno do legado PHP)
-- Postgres / Supabase — roda com: supabase db push  OU  conector create_migration
-- ============================================================
create extension if not exists pgcrypto;

-- ---------- Estabelecimento (singleton) ----------
create table if not exists public.estabelecimento (
  id            bigint generated always as identity primary key,
  cnpj          text,
  razao_social  text not null default 'Pousada do Sossego',
  website       text,
  email         text,
  telefone      text,
  celular       text,
  logo_url      text,
  updated_at    timestamptz not null default now()
);

-- ---------- Perfis (espelha auth.users; nível 1 = admin, 2 = operador) ----------
create table if not exists public.perfis (
  id          uuid primary key references auth.users(id) on delete cascade,
  nome        text not null,
  email       text,
  nivel       int  not null default 2 check (nivel in (1,2)),
  ativo       boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- Clientes / hóspedes ----------
create table if not exists public.clientes (
  id              bigint generated always as identity primary key,
  nome            text not null,
  cpf             text,
  rg              text,
  data_nascimento date,
  telefone        text,
  celular         text,
  email           text,
  cep             text,
  endereco        text,
  numero          text,
  bairro          text,
  cidade          text,
  uf              text,
  ativo           boolean not null default true,
  created_at      timestamptz not null default now()
);
create index if not exists idx_clientes_nome on public.clientes using gin (to_tsvector('portuguese', nome));

-- ---------- Acomodações ----------
create table if not exists public.tipos_acomodacao (
  id          bigint generated always as identity primary key,
  nome        text not null unique,
  descricao   text,
  ativo       boolean not null default true
);

create table if not exists public.acomodacoes (
  id             bigint generated always as identity primary key,
  tipo_id        bigint references public.tipos_acomodacao(id) on delete set null,
  nome           text not null,
  numero         int,
  valor_diaria   numeric(11,2) not null default 0,
  capacidade     int not null default 2,
  descricao      text,
  cor            text not null default '#1F4639',
  ativo          boolean not null default true
);

-- ---------- Estacionamento ----------
create table if not exists public.estacionamento (
  id             bigint generated always as identity primary key,
  codigo         text not null unique,
  tipo           text not null default 'vaga',
  acomodacao_id  bigint references public.acomodacoes(id) on delete set null,
  ativo          boolean not null default true
);

-- ---------- Formas de pagamento ----------
create table if not exists public.formas_pagamento (
  id     bigint generated always as identity primary key,
  nome   text not null unique,
  ativo  boolean not null default true
);

-- ---------- Reservas ----------
create table if not exists public.reservas (
  id                 bigint generated always as identity primary key,
  acomodacao_id      bigint not null references public.acomodacoes(id) on delete restrict,
  cliente_id         bigint references public.clientes(id) on delete set null,
  checkin            date not null,
  checkout           date not null,
  diarias            int not null default 1 check (diarias > 0),
  valor_total        numeric(11,2) not null default 0,
  valor_pago         numeric(11,2) not null default 0,
  status             text not null default 'reservada'
                     check (status in ('reservada','checkin','checkout','cancelada')),
  forma_pagamento_id bigint references public.formas_pagamento(id) on delete set null,
  observacoes        text,
  created_by         uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  check (checkout > checkin)
);
create index if not exists idx_reservas_status_checkin on public.reservas(status, checkin);
create index if not exists idx_reservas_acomodacao on public.reservas(acomodacao_id);
create index if not exists idx_reservas_cliente on public.reservas(cliente_id);

-- ---------- Frigobar & consumo ----------
create table if not exists public.itens_frigobar (
  id     bigint generated always as identity primary key,
  nome   text not null unique,
  valor  numeric(11,2) not null default 0,
  ativo  boolean not null default true
);

create table if not exists public.consumo (
  id              bigint generated always as identity primary key,
  reserva_id      bigint not null references public.reservas(id) on delete cascade,
  descricao       text not null,
  quantidade      int not null default 1 check (quantidade > 0),
  valor_unitario  numeric(11,2) not null default 0,
  total           numeric(11,2) generated always as (quantidade * valor_unitario) stored,
  created_at      timestamptz not null default now()
);
create index if not exists idx_consumo_reserva on public.consumo(reserva_id);

-- ---------- Estoque ----------
create table if not exists public.categorias_estoque (
  id     bigint generated always as identity primary key,
  nome   text not null unique,
  ativo  boolean not null default true
);

create table if not exists public.itens_estoque (
  id           bigint generated always as identity primary key,
  categoria_id bigint references public.categorias_estoque(id) on delete set null,
  nome         text not null,
  unidade      text not null default 'un',
  quantidade   numeric(11,2) not null default 0,
  minimo       numeric(11,2) not null default 0,
  ativo        boolean not null default true
);

create table if not exists public.movimentacoes_estoque (
  id          bigint generated always as identity primary key,
  item_id     bigint not null references public.itens_estoque(id) on delete cascade,
  tipo        text not null check (tipo in ('entrada','saida')),
  quantidade  numeric(11,2) not null check (quantidade > 0),
  motivo      text,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists idx_mov_item on public.movimentacoes_estoque(item_id);

-- ---------- Logs de auditoria ----------
create table if not exists public.logs (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users(id) on delete set null,
  acao        text not null,
  tabela      text,
  descricao   text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_logs_created on public.logs(created_at desc);

-- ============================================================
-- RLS — equipe autenticada tem acesso total; anônimo não tem nada
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array[
    'estabelecimento','perfis','clientes','tipos_acomodacao','acomodacoes',
    'estacionamento','formas_pagamento','reservas','itens_frigobar','consumo',
    'categorias_estoque','itens_estoque','movimentacoes_estoque'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists authenticated_all on public.%I', t);
    execute format(
      'create policy authenticated_all on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- logs: equipe pode LER e INSERIR, mas nunca editar/apagar (trilha imutável)
alter table public.logs enable row level security;
drop policy if exists logs_select on public.logs;
create policy logs_select on public.logs for select to authenticated using (true);
drop policy if exists logs_insert on public.logs;
create policy logs_insert on public.logs for insert to authenticated with check (true);

-- ============================================================
-- Storage: bucket público de logos (leitura pública, escrita autenticada)
-- ============================================================
insert into storage.buckets (id, name, public)
values ('logos', 'logos', true)
on conflict (id) do nothing;

drop policy if exists logos_public_read on storage.objects;
create policy logos_public_read on storage.objects for select to public using (bucket_id = 'logos');
drop policy if exists logos_auth_insert on storage.objects;
create policy logos_auth_insert on storage.objects for insert to authenticated with check (bucket_id = 'logos');
drop policy if exists logos_auth_update on storage.objects;
create policy logos_auth_update on storage.objects for update to authenticated using (bucket_id = 'logos');

-- ============================================================
-- Seeds — dados FICTÍCIOS (nenhum dado pessoal real)
-- ============================================================
insert into public.estabelecimento (cnpj, razao_social, website, email, telefone, celular)
select '00.000.000/0001-00', 'Pousada do Sossego', 'https://www.pousadasossego.com.br', 'contato@pousadasossego.com.br', '(75) 3000-0000', '(75) 99000-0000'
where not exists (select 1 from public.estabelecimento);

insert into public.formas_pagamento (nome) values
  ('Dinheiro'), ('Pix'), ('Cartão de crédito'), ('Cartão de débito'), ('Transferência bancária'), ('Boleto')
on conflict (nome) do nothing;

insert into public.tipos_acomodacao (nome, descricao) values
  ('Quarto',      'Quarto standard'),
  ('Apartamento', 'Apartamento com varanda'),
  ('Suíte',       'Suíte master com banheira')
on conflict (nome) do nothing;

insert into public.acomodacoes (tipo_id, nome, numero, valor_diaria, capacidade, descricao, cor)
select t.id, x.nome, x.numero, x.valor, x.cap, x.descr, x.cor
from (values
  ('Suíte',       'Suíte Jardim',   101, 380.00, 2, 'Vista para o jardim, café da manhã incluso', '#B8912E'),
  ('Suíte',       'Suíte Piscina',  102, 420.00, 3, 'Acesso direto à piscina',                     '#0F766E'),
  ('Apartamento', 'Apartamento 201',201, 280.00, 4, 'Varanda e cozinha compacta',                  '#1F4639'),
  ('Apartamento', 'Apartamento 202',202, 280.00, 4, 'Varanda e cozinha compacta',                  '#1F4639'),
  ('Quarto',      'Quarto 101',     103, 180.00, 2, 'Quarto standard com ventilador',              '#475569'),
  ('Quarto',      'Quarto 102',     104, 180.00, 2, 'Quarto standard com ar-condicionado',         '#475569')
) as x(tipo, nome, numero, valor, cap, descr, cor)
join public.tipos_acomodacao t on t.nome = x.tipo
where not exists (select 1 from public.acomodacoes);

insert into public.estacionamento (codigo, tipo, acomodacao_id)
select x.codigo, 'vaga', a.id
from (values ('V-01','Suíte Jardim'), ('V-02','Suíte Piscina'), ('V-03','Apartamento 201'), ('V-04', null), ('V-05', null)) as x(codigo, ac)
left join public.acomodacoes a on a.nome = x.ac
on conflict (codigo) do nothing;

insert into public.itens_frigobar (nome, valor) values
  ('Água mineral 500ml', 6.00), ('Refrigerante lata', 8.00), ('Suco natural', 12.00),
  ('Cerveja long neck', 14.00), ('Chocolate', 10.50), ('Salgadinho', 7.50), ('Amendoim', 5.50)
on conflict (nome) do nothing;

insert into public.categorias_estoque (nome) values
  ('Bebidas'), ('Comidas'), ('Limpeza'), ('Enxoval'), ('Manutenção')
on conflict (nome) do nothing;

insert into public.itens_estoque (categoria_id, nome, unidade, quantidade, minimo)
select c.id, x.nome, x.unidade, x.qtd, x.min
from (values
  ('Bebidas','Água mineral (cx 12un)','cx', 40, 10),
  ('Bebidas','Refrigerante lata (cx 24un)','cx', 25, 5),
  ('Comidas','Café torrado 1kg','pct', 18, 4),
  ('Limpeza','Detergente neutro','un', 60, 12),
  ('Enxoval','Lençol casal','un', 45, 10),
  ('Manutenção','Lâmpada LED bulbo','un', 30, 6)
) as x(cat, nome, unidade, qtd, min)
join public.categorias_estoque c on c.nome = x.cat
where not exists (select 1 from public.itens_estoque);
