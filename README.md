# Pousada do Sossego — Gestão (clone moderno)

Reescrita completa do legado "Sistema Gerenciador de Hotéis e Pousadas (PHP)" em uma stack moderna:

- **Next.js 14** (App Router, Server Actions, React Server Components) + **TypeScript**
- **Supabase** — Postgres + Auth (e-mail/senha) + Row Level Security + Storage (logo)
- **Tailwind CSS** — design system próprio (tema "boutique hotel": verde-pinho + latão)
- **Recharts** — gráficos do painel e financeiro

## Módulos (paridade com o legado)

| Legado PHP | Aqui |
|---|---|
| Login (`verLogin.php`) com SHA/md5 fraco e SQLi | Supabase Auth, sessão JWT httpOnly, middleware de proteção |
| Dashboard (`app/home`) | `/` — hospedados, ocupação, check-ins/outs do dia, receita 14d |
| Clientes (`app/cliente`) | `/clientes` — busca, cadastro, edição, ativar/desativar |
| Acomodações + tipos (`app/acomodacao`) | `/acomodacoes` — cards, diária, capacidade, cor, tipos |
| Reservas + check-in/out (`app/reserva`) | `/reservas` (com filtros) + `/reservas/nova` (cálculo automático de diárias) |
| Frigobar (`app/frigobar`) | `/frigobar` — itens, consumo por reserva (lançamento rápido) |
| Estoque (`app/estoque`) | `/estoque` — categorias, entradas/saídas, alerta de mínimo |
| Estacionamento (`app/estacionamento`) | `/estacionamento` — vagas vinculadas a acomodações |
| Financeiro (`app/financeiro`) | `/financeiro` — por mês: faturado, recebido, a receber, por forma de pagamento |
| Relatórios (`app/reserva/relatorioReserva.php`) | `/relatorios` — por período, impressão e **CSV** (`/api/relatorio`) |
| Logs (`log`, `logacesso`) | `/logs` — auditoria imutável via RLS (insert/select apenas) |
| Administrador (`app/admin`) | `/admin` — funcionários, nível operador/admin |
| Estabelecimento + logo (`app/hospedagem`) | `/configuracoes` — dados + upload de logo (Storage) |

Melhorias de segurança em relação ao legado: **zero SQL Injection** (PostgREST + prepared statements), **zero XSS** (React escapa tudo), **senhas nunca no código** (Supabase Auth), RLS em todas as tabelas, `logs` imutável por política, trilha de auditoria, sem segredos no repositório.

## Setup local

```bash
cp .env.example .env.local   # preencha com as chaves do seu projeto Supabase
npm install
npm run dev                  # http://localhost:3000
```

1. Crie o projeto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, rode `supabase/migrations/0001_init.sql` (ou `supabase db push`).
3. Crie o usuário admin (veja abaixo).
4. Preencha `.env.local` com `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e (opcional, para criar funcionários pela UI) `SUPABASE_SERVICE_ROLE_KEY`.

### Criar o admin inicial

No SQL Editor do Supabase (uma vez):

```sql
-- cria o usuário admin (defina uma senha forte no lugar de TROQUE_ESTA_SENHA)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        'admin@pousadasossego.com.br', crypt('TROQUE_ESTA_SENHA', gen_salt('bf')),
        now(), '{"provider":"email","providers":["email"]}', '{"nome":"Administrador"}', now(), now());

insert into public.perfis (id, nome, email, nivel, ativo)
select id, 'Administrador', email, 1, true from auth.users where email = 'admin@pousadasossego.com.br';
```

**Troque a senha no primeiro acesso.**

## Deploy (Vercel)

1. Importe o repositório/pasta na Vercel (framework: Next.js) ou use `vercel deploy`.
2. Configure as env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Production).
3. No Supabase → Authentication → URL Configuration, defina o **Site URL** para o domínio da Vercel.

## Estrutura

```
app/
  (app)/            # rotas protegidas (layout com sidebar + guard)
    actions.ts      # TODAS as server actions (com auditoria)
    page.tsx        # painel
    reservas/ clientes/ acomodacoes/ frigobar/ estoque/
    estacionamento/ financeiro/ relatorios/ admin/ logs/ configuracoes/
  login/            # tela pública de acesso
  api/relatorio/    # CSV
components/         # Sidebar, UI kit, gráficos recharts
lib/supabase/       # clientes server/browser (@supabase/ssr)
supabase/migrations/0001_init.sql  # schema + RLS + storage + seeds fictícios
```
