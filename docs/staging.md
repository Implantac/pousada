# Ambiente de staging (segurança operacional)

Hoje o teste acontece direto em produção. Para um projeto profissional, mantenha um espelho barato:

## 1. Supabase — projeto "pousada-sossego-staging"
1. supabase.com → New project (mesma região do de produção, nome `pousada-sossego-staging`).
2. SQL Editor → rodar as migrations `0001`…`0007` na ordem.
3. Criar o admin de teste (Authentication → Add user) com senha forte.
4. Authentication → URL Configuration → Redirect URLs: `https://<preview>/auth/callback` e `http://localhost:3000/auth/callback`.

## 2. Vercel — preview com env separada
O Vercel já cria **Preview Deployments** a cada PR/branch. Apontar o preview para o staging:
1. Project → Settings → Environment Variables → crie `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` com escopo **Preview** (valores do projeto staging).
2. Production continua com as vars de produção — nada muda.
3. Fluxo: qualquer branch → push → URL de preview nasce pronta para testar contra o staging, sem tocar dados reais.

## 3. Local
`.env.local` aponta para o **staging** por padrão; produção só via Vercel. Nunca cole service role de produção no ambiente local.

## 4. Dados de teste
Popular staging com dados fictícios (Scripts → `docs/seed-staging.sql` — opcional, ex.: 3 acomodações, 5 reservas). **Nunca** copie dump de produção para staging sem anonimizar CPF/nomes (LGPD).
