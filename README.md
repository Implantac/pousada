# Pousada do Sossego — Gestão

Sistema de gestão hoteleira em produção, reescrito do legado PHP para uma stack moderna:

- **Next.js 16** (App Router, Server Components, Server Actions, Turbopack) + **React 19** + **TypeScript estrito**
- **Supabase** — Postgres + Auth (e-mail/senha) + Row Level Security + Storage
- **Tailwind CSS** — design system próprio (tema boutique: verde-pinho + latão)
- **Recharts** — gráficos do Painel, Financeiro e Relatórios
- **PWA** — instalável em tablets/celulares da recepção (manifest + ícones)

> **Produção:** https://pousada-sossego.vercel.app
> **Repositório:** `Implantac/pousada` (branch `main` → deploy automático na Vercel)

---

## Funcionalidades

| Módulo | Rota | Destaques |
|---|---|---|
| Painel | `/` | Hospedados, ocupação, check-ins/outs, receita 14d, ADR/RevPAR, alertas operacionais |
| Reservas | `/reservas` · `/reservas/nova` | Filtros, conflito de datas, cancelamento com estorno, criação rápida de hóspede **inline** |
| Hóspedes | `/clientes` · `/clientes/[id]` | Busca/cadastro completo, perfil com estadias, diárias, gasto e histórico |
| Acomodações | `/acomodacoes` | Tipos, diárias, capacidade, cores, ativação/desativação e situação operacional |
| Mapa | `/mapa` | Disponibilidade visual por período |
| Frigobar | `/frigobar` | Itens e lançamento de consumo por reserva |
| Estoque | `/estoque` | Categorias, entradas/saídas, estoque mínimo com alerta |
| Estacionamento | `/estacionamento` | Vagas vinculadas a acomodações **e reservadas automaticamente por reserva** (baixa no check-out/cancelamento) |
| Financeiro | `/financeiro` | Faturado, recebido, a receber, ADR/RevPAR e formas de pagamento |
| Relatórios | `/relatorios` | Período customizável, impressão e exportação **CSV** (`/api/relatorio`) |
| Logs | `/logs` | Auditoria administrativa + exportação CSV (somente admin) |
| Privacidade | `/privacidade` | Política de Privacidade / LGPD (pública) |
| Administração | `/admin` | Funcionários (nível 1/2), reset de senha, ativação/desativação |
| Configurações | `/configuracoes` | Dados do estabelecimento, logo e upload (Storage) |
| Recuperação | `/login` → `/auth/callback` → `/redefinir-senha` | Self-service "Esqueci a senha" via e-mail (Supabase Auth, PKCE) |
| Pré-check-in | `/pre-checkin/[token]` | Link público sem login, validação por token de reserva |
| Reserva online | `/reservar` · `/api/reservar` | Motor público direto (disponibilidade real, dados da reserva); Pix opcional via Mercado Pago |
| Canais (iCal) | `/api/ical/[token]` · `/configuracoes` | Exporta ocupação (sem PII) para Booking/Airbnb e importa bloqueios .ics com dedup |
| Fechar o dia | `/financeiro` · `/fechamento/[id]` | Night audit imutável (competência check-out) + recibo imprimível + envio WhatsApp |
| Limpeza (housekeeping) | `/limpeza` · `/acomodacoes` | Check-out põe quarto em limpeza; camareira libera com PIN (sem dados de hóspedes) |
| Pós-venda | `/pos-venda` · `/nps/[token]` | Agradecimento, NPS 0–10 (alerta em Auditoria se 0–6; atalho do Google se 9–10), VIP e reativação por WhatsApp |
| Gerencial | `/gerencial` | Fechamento gerencial do mês, imprimível em PDF (Ctrl+P): visão executiva, DRE enxuto, ranking, canais, NPS, VIP |
| Metas do mês | Painel (`/`) · `/configuracoes` | Meta de receita/diárias + projeção de fechamento e pickup vs mesmo período do mês anterior (migration `0011`) |
| Recibo | `/recibo/[id]` | Recibo imprimível por reserva |

---

## Qualidade e engenharia

- **Typecheck estrito** (`npm run typecheck`, `strict: true`) — previsto no CI; a build de produção também valida tipos.
- **CI no GitHub Actions** (`.github/workflows/ci.yml`) — `npm ci` → typecheck → testes → `next build` em cada push/PR.
- **Backup semanal** (`.github/workflows/backup.yml`) — `pg_dump` + artifact por 30 dias (requer secret `SUPABASE_DB_URL`); veja `docs/backup-2026-12-08.md`.
- **Observabilidade** — boundaries e erros de rota geram JSON estruturado via `lib/observability.ts` (Vercel → Logs).
- **Smoke E2E** — `npm run test:e2e` (Playwright, rotas públicas; `E2E_BASE_URL` para apontar para staging/produção).
- **Dependabot** — PRs semanais de `npm` e `github-actions` com grupos `next-react` e `supabase`.
- **LGPD** — `/privacidade` pública, linkada no login e no pré-check-in (`app/privacidade/page.tsx`).
- **Honeypot anti-bot** no pré-check-in público; **runbook de incidente** e **auditoria de RLS** em `docs/`.
- **Error boundaries** — `app/(app)/error.tsx` para a área logada e `app/global-error.tsx` para falhas na raiz.
- **Loading states** — skeletons shimmer nas rotas principais (`app/(app)/loading.tsx` e afins).
- **Acessibilidade pragmática** — `aria-label` em ícones, foco visível, navegação por teclado (⌘K, Escape), `role="status"/"alert"`.
- **Auditoria** — ações sensíveis registram em `logs` (`usuario`, `acao`, `tabela`, `descricao`, timestamp).
- **Segurança HTTP** — headers `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`; `poweredByHeader` desligado.
- **Zero segredos no repositório** — credenciais somente em `.env.local` / variáveis da Vercel.
- **PWA** — `app/manifest.ts`, ícones any/maskable e Apple Touch Icon; service worker somente para assets estáticos (nunca cacheia páginas/APIs); `robots: noindex` (sistema interno).
- **Recuperação de senha** — fluxo PKCE completo: o link do e-mail cai em `/auth/callback`, troca o código por sessão e segue para `/redefinir-senha`. Requer `/auth/callback` liberado no proxy e nas Redirect URLs do Supabase Auth.
- **Frigobar ↔ Estoque** — itens do frigobar podem ser vinculados a um item de estoque (migration `0006`); lançamento de consumo debita a quantidade e a remoção estorna automaticamente.

---

## Importador do legado (PHP)

`node scripts/import-legacy/importar.mjs --dir pasta-com-csvs` (dry-run) → confira → `--apply`. Detalhes e modelos em `docs/importador-legado.md` e `scripts/import-legacy/templates/`. Nada é apagado; duplicados são pulados.

## Setup local

```bash
cp .env.example .env.local   # preencha com as chaves do seu projeto Supabase
npm install
npm run dev                  # http://localhost:3000
```

### Variáveis de ambiente

| Variável | Obrigatória | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | sim | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sim | Auth/PostgREST no browser e no servidor |
| `SUPABASE_SERVICE_ROLE_KEY` | recomendada | Só no servidor — admin criar funcionários e redefinir senhas. **Nunca** no client. |

### Banco de dados

1. Crie o projeto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, rode as migrations de `supabase/migrations/` na ordem numérica.
3. Crie o usuário admin inicial (abaixo) e **troque a senha no primeiro acesso**.
4. Em **Authentication → URL Configuration**, adicione `https://<dominio>/auth/callback` às **Redirect URLs** (necessário para o fluxo "Esqueci a senha").
5. **Backups**: o plano free do Supabase não tem backups automáticos — veja `docs/backup-2026-12-08.md` para o procedimento de exportação manual e as opções (GitHub Action com `pg_dump` ou Pro).

### Criar o admin inicial

```sql
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        'admin@pousadasossego.com.br', crypt('TROQUE_ESTA_SENHA', gen_salt('bf')),
        now(), '{"provider":"email","providers":["email"]}', '{"nome":"Administrador"}', now(), now());

insert into public.perfis (id, nome, email, nivel, ativo)
select id, 'Administrador', email, 1, true from auth.users where email = 'admin@pousadasossego.com.br';
```

---

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento na porta 3000 |
| `npm run build` | Build de produção (valida TypeScript) |
| `npm start` | Sobe a build na porta 3000 |
| `npm run typecheck` | `tsc --noEmit` (estrito) |
| `npm run lint` | Biome (0 erros; warnings conscientes) |
| `npm test` | Testes unitários Vitest (utils, WhatsApp, pós-venda, estornos, actions) |
| `npm run ci` | `lint` + `typecheck` + testes + `build` — mesmo portão do GitHub Actions |

---

## Instalar como PWA na recepção

**Android (Chrome):** abra o endereço do sistema → menu **⋮** → **Instalar app** / **Adicionar à tela inicial**.
**iPhone/iPad (Safari):** **Compartilhar** → **Adicionar à Tela de Início**.

O service worker registrado em produção (`public/sw.js`) faz cache apenas de ícones/fontes estáticas — nunca de páginas, APIs, auth ou dados operacionais. O sistema abre em janela standalone com ícone próprio (verde-pinho + latão), sem barras de navegador — ideal para o tablet do balcão.

---

## Deploy (Vercel)

1. `git push origin main` — a Vercel builda e promove automaticamente.
2. Env vars no projeto Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Production).
3. Supabase → **Authentication → URL Configuration**: defina o **Site URL** para o domínio de produção.
4. Após deploy: confira `/api/health` (pública, não expõe dados) e o proxy (rotas anônimas redirecionam para `/login`).

Fluxo manual: `npm run ci` antes de publicar.

> Migração Next.js 14 → 16 registrada em `docs/migration-next16.md`.

---

## Estrutura

```text
app/
  (app)/                # rotas protegidas (layout com sidebar + guard por auth)
    actions.ts          # Server Actions (com auditoria em logs)
    page.tsx            # Painel
    reservas/           # lista + nova (NovaReservaForm com useActionState)
    clientes/           # lista + perfil [id]
    acomodacoes/ frigobar/ estoque/ estacionamento/
    financeiro/ relatorios/ mapa/ admin/ logs/ configuracoes/
  api/
    busca/              # ⌘K (nome, CPF, reserva #, acomodação)
    relatorio/          # CSV (reservas, financeiro, logs — logs só admin)
    pre-checkin/        # API pública por token
    health/             # health check público (alcançabilidade do Auth, sem contagens)
  login/                # acesso público (+ "Esqueci a senha")
  auth/callback/        # troca de código PKCE → sessão (recuperação de senha)
  redefinir-senha/      # página pública para criar a nova senha
  pre-checkin/[token]/  # formulário público
  manifest.ts           # PWA manifest
  global-error.tsx      # boundary raiz
components/             # Sidebar, BuscaGlobal, ui.tsx, formulários (useActionState)
lib/                    # supabase server/browser, utils (moeda/data), whatsapp
public/icons/           # ícones any/maskable/apple para PWA
supabase/migrations/    # schema + RLS + buckets/policies + seeds
.github/workflows/ci.yml
```

---

## Cobranças em aberto (CSV + filtro)
- **Reservas**: marcador “Só com saldo pendente” no filtro (reservada/checkin com total + consumo − pago > 0).
- **Relatórios**: botão “Cobranças em aberto” → CSV com hóspede, telefone, período, pago, saldo e total a receber.

## Cobrança de saldo e NPS (CSV)
- **Reservas**: ícone âmbar de cobrança aparece quando há saldo a receber — 1 toque abre o WhatsApp com a mensagem pronta.
- **Pós-venda**: “Exportar NPS (CSV)” baixa todas as respostas (data, hóspede, nota, comentário).

## SEO da página de reserva direta
- `/reservar` é a única página comercial indexável: `robots: { index: true }` + canonical + OpenGraph (pt_BR, ícone da pousada). Todo o resto do painel continua `noindex`.
- `app/robots.ts` permite apenas `/reservar` e `/privacidade`; `app/sitemap.ts` lista essas duas URLs. Ambas liberadas no `proxy.ts` (sem login).
- Domínio próprio (roadmap de profissionalização) deixa essa estrutura intacta — só trocar o host base.

## Limites de tráfego público (anti-abuso)
- `/api/reservar` 8/h por IP (honeypot também), `/api/pre-checkin` 30/h, `/api/nps` 20/h — melhor esforço em memória (serverless); para rigor, use o WAF da Vercel/Cloudflare. Login/senha e cadastro de funcionário continuam atrás do Supabase Auth (limites próprios) + área restrita a admin.

## Monitoramento
- `/api/health` (público): alcança o Supabase Auth e devolve `{"status":"ok","time":…,"commit":…}`. Guia completo de vigilância (UptimeRobot + alertas de deploy na Vercel + status pages) em `docs/monitoramento.md`.

## Auditoria e sessões (`/logs`, admin)
- **Auditoria** (`acao`, usuário, descrição) + **Acessos da equipe**: nome, e-mail, nível, ativo e **último login** de cada conta (via service role). Use para desligar contas obsoletas em Funcionários.

## Tarifas sazonais & feriados (migration `0012`)
- **Configurações → Tarifas sazonais & feriados** (admin): faixa de datas (+ acomodação opcional), diária especial. Na criação da reserva o preço é somado **noite a noite**; sazonal específica vence global, e a faixa mais estreita vence entre do mesmo nível. O estimador do formulário mostra a estimativa já com o sazonal aplicado.

## Metas & pickup do mês
- **Configurações → Metas do mês** (admin): meta de receita e de diárias (competência check-out). **Painel** mostra progresso, % da meta, projeção de fechamento no ritmo atual e pace vs mesmo período do mês anterior.
- **Financeiro → DRE**: estornos de cancelamento (descontos) aparecem como “Estornos devolvidos” e “Recebido líquido” na tela e no CSV. Valores parseados dos registros de Auditoria (`acao=estorno`).
- Sem novas dependências.

## Fechamento gerencial (PDF)
- **`/gerencial`** (Gestão → Gerencial): documento A4 do mês — visão executiva (hospedagens, ocupação, ADR, RevPAR), DRE enxuto (receita, despesas por categoria, margem), ranking de acomodações, canais, NPS do mês, base VIP e pendências. Seletor de mês e competência (check-in/check-out). Use “Imprimir” (Ctrl/Cmd+P) → “Salvar como PDF”.

## Pós-venda / NPS
- **Configurações → Pós-venda**: templates editáveis (marcadores `{{primeiro_nome}}`, `{{link_nps}}`…), link de avaliação do Google e regra VIP.
- **`/pos-venda`**: fila de check-outs recentes (botões WhatsApp + copiar link NPS), NPS geral e reativação de dormantes 180+ dias.
- NPS público em `/nps/[token]`; detratores (0–6) ficam marcados em Auditoria; promotores (9–10) veem o atalho do Google.

## Housekeeping e fechamento de caixa
- Check-out ⇒ acomodação vira `limpeza` automaticamente; camareira libera em `/limpeza` (PIN configurável, sem PII de hóspedes).
- **Fechar o dia** em `/financeiro` grava snapshot imutável (sem editar/apagar); recibo em `/fechamento/[id]` e envio ao dono via WhatsApp.

## Convenções de trabalho

- **Sem migração de schema pela aplicação.** Alterações de banco passam por `supabase/migrations/` e são aplicadas manualmente no SQL Editor (ou `supabase db push`) com backup antes.
- **Auditoria primeiro** — toda mutação que importa para o negócio grava em `logs`.
- **Formulários não destroem dados digitados** — padrões `useActionState` + `key` reset somente após sucesso.
- **Não quebrar dados** — seeds/dados de teste marcados com `[TESTE]` só são removidos com aprovação; backups antes de qualquer exclusão em produção.
- **Publicar é decisão do dono** — commits locais são seguros; `git push` / deploy só sob aprovação explícita.

---

## Segurança — notas para o operador

- Troque a **senha do admin** no primeiro acesso (`/admin`) e revogue PATs/tokens que já circularam.
- `logs` é auditável: somente admin pode exportar CSV completo; operadores veem a tela, não o dump.
- Row Level Security está habilitado no Supabase — mantenha as policies existentes.
- Nunca commite `.env.local`. Se uma chave vazar, rotacione em **Project Settings → API**.

---

## Roadmap sugerido

1. ~~**Motor de reservas público** (`/reservar`)~~ — feito; próximo: fechar o loop com **confirmação automática por WhatsApp** (edge function) e cobrança Pix por webhook do Mercado Pago.
2. **Testes E2E** (Playwright) cobrindo login → reserva → check-in → check-out → financeiro (a camada unitária já cobre regras de moeda/data/WhatsApp).
3. **RLS policy review** documentada por tabela (checkpoint trimestral).
4. **Backup automatizado** do Supabase (PITR se o plano permitir) + simulação de restore.
5. **Notificações** (WhatsApp/e-mail) transacionais via edge function com opt-out.
6. **Multi-unidade** e **RBAC por permissão** (nível 3: somente recepção), se o negócio crescer.
