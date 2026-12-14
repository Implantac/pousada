# Roadmap "projeto profissional" — 2026-12-08 (Round 22)

O que este repositório agora garante sozinho, e o que depende de você (dono/infra). Nada aqui substitui a leitura de `docs/runbook-incidente.md`.

## ✅ Feito no código (Round 22)

| Item | Onde |
|---|---|
| Observabilidade: erros nas boundaries viram **JSON estruturado** nos logs da Vercel (filtro por `area`) | `lib/observability.ts`, `app/global-error.tsx`, `app/(app)/error.tsx` |
| **Anti-bot (honeypot)** no pré-check-in público — robôs recebem "ok" sem gravar nada | `PreCheckinForm.tsx`, `app/api/pre-checkin/route.ts` |
| **Política de Privacidade (LGPD)** pública em `/privacidade`, linkada no login e no pré-check-in; proxy liberado | `app/privacidade/page.tsx`, `proxy.ts` |
| **Backup automático** via GitHub Action (domingo 06:00 BRT + manual); artifact `.sql.gz` por 30 dias; ignorado com aviso se `SUPABASE_DB_URL` não existir | `.github/workflows/backup.yml` |
| **Dependabot** semanal (npm + actions) com grupos next/react e supabase | `.github/dependabot.yml` |
| **Smoke E2E** (Playwright): health, anônimo→/login, login, /privacidade — `npm run test:e2e` | `playwright.config.ts`, `tests/e2e/smoke.spec.ts` |
| **Runbook de incidente** (triagem, rollback, restore, tokens vazados) | `docs/runbook-incidente.md` |
| **Staging** (projeto Supabase espelho + escopo Preview de env na Vercel) | `docs/staging.md` |
| **Auditoria de RLS** com recomendação opcional para `perfis` | `docs/rls-audit-2026-12-08.md` |
| `SECURITY.md`, `.nvmrc` (22), engines ok | raiz |

## 🔧 Só você pode acionar (em ordem)

1. **Revogar PATs** colados em conversas recentes (GitHub → Settings → Developer settings) — obrigatório.
2. **Trocar a senha admin** (ela vazou antes) e, aproveitando, **configurar MFA (TOTP)** nos usuários em Supabase → Authentication → Multi-factor (recomendado; a tela de login já suporta o desafio automaticamente quando o usuário ativa).
3. **Redirect URLs** no Supabase Auth: adicionar `https://pousada-sossego.vercel.app/auth/callback` (sem isso "Esqueci a senha" não funciona).
4. **Secret `SUPABASE_DB_URL`** no GitHub (Settings → Secrets → Actions) — connection string *pooler* do seu projeto Supabase (Project Settings → Database → Connection string, modo "Session"/"Transaction"). Sem ele o backup semanal não roda (fica um aviso amarelo, não erro).
   - Depois do primeiro artifact: **faça um restore de teste** numa base descartável e confira 3 tabelas. Backup sem teste de restore é fé, não processo.
5. **Decisão de custo**: manter plano free + backup por Action (grátis) **ou** Supabase Pro (~US$ 25/mês) com PITR/diário gerenciado.
6. **Staging** (docs/staging.md) — meio dia de configuração; elimina "testar direto em produção".
7. **Domínio próprio** + e-mail transacional (Resend/SES) — saída definitiva de `*.vercel.app` e e-mails saindo como `@pousadasossego.com.br`.
8. **LGPD operacional**: nomear responsável pelo tratamento (mesmo que o próprio dono), registrar base legal (já escrita na /privacidade), e definir prazo/rotina de exclusão de dados a pedido.
9. **(Opcional) Reforço RLS de `perfis`** — SQL pronto na auditoria (aplicar no SQL Editor).
10. **(Opcional) MFA obrigatório + segundo admin** — crie já a segunda conta admin em **Funcionários → Novo funcionário → nível Admin** (aí a pousada não fica refém de uma senha). Depois, se quiser, MFA em Supabase → Authentication → Multi-factor.

## 📋 O que ainda ficaria "enterprise" (fora de escopo atual)

- Sentry/Observabilidade paga com alerta por e-mail; Log Drains para um SIEM.
- Rate limiting distribuído (Upstash) no login/pre-check-in — hoje o freio é o honeypot + limites do Supabase Auth.
- Tipos gerados do Supabase (`supabase gen types`) para eliminar os ~21 arquivos com `any`.
- CSP estrita com nonce (exige ajuste do Next 16; risco de quebrar prod — fazer em staging).
- SLO/uptime monitorado (Better Stack, UptimeRobot grátis já resolve 90%).
- Contrato multi-unidade/multi-pousada com `unidade_id`.

## Prioridade se você só fizer 4 coisas

**1 → 2 → 4 → 3.** O resto é evolução; esses quatro são segurança e continuidade do negócio.
