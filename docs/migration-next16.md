# Migração Next.js 14 → 16.4.6

Data: 2026-11-28

## Objetivo
Eliminar os CVEs críticos apontados pelo `npm audit` em `next@14.2.35` e preparar o sistema para o runtime atual (Turbopack/Node 20.9+/React 19).

## Mudanças aplicadas

- `next` 14.2.35 → **16.4.6**; `react` / `react-dom` 18 → **19.3.1**
- `recharts` 2.x → **3.11.2** (compatível com React 19; formatter de tooltip ajustado)
- `@types/node` 20 → 26; `@types/react` / `@types/react-dom` 18 → 19
- `middleware.ts` → **`proxy.ts`**, export renomeado para `proxy` (convenção Next 16; runtime Node)
- Removida opção `eslint` do `next.config.mjs` (chave descontinuada no Next 16)
- `cookies()` / `params` / `searchParams` migrados para APIs assíncronas (`await`) via codemod oficial + revisão manual
- `supabaseServer()` passou a ser `async` (20 call-sites atualizados)
- `useFormState` → **`useActionState`** (React 19)
- `tsconfig.json` atualizado pelo Next (`jsx: react-jsx`, includes `.next/dev/types`)
- `engines.node >= 20.9.0`
- README atualizado (stack Next 16 / React 19)

## Validação local

- `npm audit --audit-level=high` → **0 vulnerabilities**
- `npm run typecheck` ✓
- `npm run build` ✓ (Next 16.4.6, Turbopack)
- Smoke local (`npm start`): `/`, `/reservas`, `/reservas/nova`, `/clientes`, `/mapa`, `/relatorios`, `/financeiro`, `/estoque`, `/configuracoes` → 200 logado
- `/manifest.webmanifest`, `/sw.js`, `/api/health`, `/login` → 200
- Anônimo em `/` → 307 para `/login`

## Riscos remanescentes / verificar em produção

- Forms com `useActionState` são o caminho crítico; testar ao menos 1 formulário de escrita no ar (ex.: nova reserva)
- Service worker continua servindo só assets estáticos (sem cache de HTML/API)
- Rollback: redeploy do deployment anterior na Vercel (`dpl_Dxp4EW55s5L6i4ConTEHBT9FYidk` no momento desta migração) se algo quebrar

## Não feito de propósito

- Não habilitar `reactCompiler` nem `cacheComponents` (não são parte da migração e mudam modelo de cache)
- Não atualizar `@supabase/*` major — peer atual funciona e auth estava estável; migração separada se necessário
