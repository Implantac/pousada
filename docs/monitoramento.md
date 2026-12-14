# Monitoramento externo — UptimeRobot (gratuito)

**Objetivo:** ser avisado por e-mail/SMS/WhatsApp quando `https://pousada-sossego.vercel.app/api/health` cair — hoje nada avisa você; a queda de 2026-12 costuma passar despercebida.

**Check:** `GET https://pousada-sossego.vercel.app/api/health`, esperado **HTTP 200** com corpo `{"status":"ok", …}` (inclui `commit` e `time` — útil para conferir qual versão está no ar). Não use páginas autenticadas como monitor (elas respondem 307 e confundem o alerta).

## Passo a passo (10 minutos)

1. Crie conta em **https://uptimerobot.com** (grátis: 50 monitores, intervalo de 5 min).
   - Alternativas: **Better Stack** (https://betterstack.com/uptime) ou **Hyperping**.
2. **Add New Monitor** → tipo **HTTP(s)**.
   - Friendly name: `pousada-api-health`
   - URL: `https://pousada-sossego.vercel.app/api/health`
   - Interval: **5 minutes** (grátis)
   - Monitoring Type: **Keyword** → keyword `"ok"` (mais robusto que só status 200).
3. Alert contacts: **seu e-mail** (e opcionalmente webhook do WhatsApp via CallMeBot/Whapi, ou Telegram bot).
4. Salve. Force um teste com “Pause/Resume” ou aguarde o primeiro ciclo.
5. **Alerta de deploy falho**: em **Vercel → Project → Settings → Git** → Deploy notifications — ative “Failed deployment” para o seu e-mail. Deploy quebrado vira e-mail imediato.

## Opcional — Supabase

- **https://status.supabase.com** → **Subscribe to updates** (statuspage.io) — avisa de incidentes gerais do Supabase (incluindo Auth e banco).
- **Vercel status**: https://www.vercel-status.com — subscribe se quiser ser avisado de incidentes da própria Vercel.

## O que fazer quando o alerta disparar

Siga `docs/runbook-incidente.md` (triagem de 2 minutos). Resumo:

| `/api/health` | Provável causa | Ação |
|---|---|---|
| 503 com “Supabase Auth respondeu HTTP 5xx” | Supabase Auth fora | https://status.supabase.com → aguardar; operar via WhatsApp/telefone |
| 500 “env vars ausentes” | Variáveis sumiram na Vercel | Vercel → Settings → Env Vars → restaurar + Redeploy |
| Timeout / 000 | Vercel fora do ar ou DNS | vercel-status; verificar domínio e alias |

## Teste rápido agora

```bash
curl -s https://pousada-sossego.vercel.app/api/health
# {"status":"ok","time":"...","commit":"<sha-curto>"}
```
