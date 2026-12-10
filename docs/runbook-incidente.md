# Runbook de incidente — Pousada Sossego (produção)

**Produção:** https://pousada-sossego.vercel.app · **Repo:** `Implantac/pousada` (main → deploy automático) · **Banco:** projeto Supabase `otajrktd…` (ver Project Settings)

## 1. Triagem em 2 minutos

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://pousada-sossego.vercel.app/api/health
```

| Resultado | Significado | Próximo passo |
|---|---|---|
| `200` | App e Supabase Auth alcançáveis | Problema é de dado/tela específica → passo 3 |
| `500` | Env sumiu na Vercel (NEXT_PUBLIC_SUPABASE_URL/ANON_KEY) | Passo 4 |
| `503` | Supabase Auth fora do ar ou inválido | Status do Supabase + passo 5 |

## 2. Logs

- **Vercel** → projeto → aba **Logs** (requests, erros das boundaries e `lib/observability.ts` geram JSON estruturado).
- **Erros de tela** chegam como `{"level":"error","area":"app-error-boundary|global-error-boundary", ...}` — filtre por `area`.
- **Supabase** → Dashboard → Logs (Postgres, Auth, API).

## 3. Bug isolado numa tela

1. Reproduza; anote o `digest` exibido na tela (aparece para o usuário).
2. Procure o digest nos logs da Vercel.
3. Correção: branch/commit → push → deploy automático. **Rollback imediato** se necessário: Vercel → Deployments → escolha o último READY → **Promote to Production** (ou `Redeploy` do commit anterior). Sem banco não muda: rollback é instantâneo e seguro.

## 4. Env perdido na Vercel

1. Vercel → Project → Settings → Environment Variables → conferir `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. Restaurar → **Redeploy** (Deployments → … → Redeploy) — env novo só vale em deploy novo.

## 5. Supabase fora / Auth fora

- https://status.supabase.com — confirmar incidente geral.
- Enquanto instável: **não** reiniciar/recuperar nada no projeto; esperar ou operar por WhatsApp/telefone com a recepção.
- Após voltar: `curl /api/health` → `200`; conferir login de um usuário e abertura de `/reservas`.

## 6. Perda/corrupção de dados

1. **Parar escritas** (pausar o projeto Vercel ou avisar a recepção para não operar).
2. Restaurar pelo backup: `gunzip -c backup-*.sql.gz | psql "$SUPABASE_DB_URL"` (veja `docs/backup-2026-12-08.md`). Se houver backup mais recente no Artifact do workflow **Backup** (Actions → Backup → último run → Artifacts, retenção 30 dias), prefira-o.
3. Validar contagens (`reservas`, `clientes`, `acomodacoes`) contra o CSV de referência em `/home/user/backups/2026-12-08/` (se a máquina do operador ainda existir).
4. Só depois religar tráfego.

## 7. Suspeita de acesso indevido / token vazado

1. **Revogar** tokens: GitHub → Settings → Developer settings (PATs); Supabase → Project Settings → API (rotacionar anon/service_role revoga sessões antigas); Vercel → Tokens.
2. Trocar senha do admin; conferir `/logs` (ações administrativas) e Auth → Users (usuários desconhecidos).
3. Rotacionou a service role? Atualize a variável na Vercel e faça Redeploy.

## 8. Contatos

- Suporte Vercel: https://vercel.com/help · Suporte Supabase: https://supabase.com/dashboard/support
- Responsável técnico: (manter e-mail/telefone da implantação)
