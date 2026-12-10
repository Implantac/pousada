/**
 * Observabilidade mínima sem dependência externa.
 * Loga JSON estruturado para o stdout — visível nos logs da Vercel
 * (Vercel → Logs / Log Drains). Para enviar a um Sentry próprio,
 * basta plugar um transporte aqui depois, sem tocar nos call sites.
 */

type ReportContext = {
  area?: string;
  digest?: string;
  url?: string;
};

export function reportError(error: unknown, context: ReportContext = {}) {
  const err = error as Error & { digest?: string };
  const payload = {
    level: "error",
    ts: new Date().toISOString(),
    area: context.area ?? "unknown",
    digest: context.digest ?? err?.digest ?? null,
    message: err?.message ?? String(error),
    stack: err?.stack ?? null,
    url: context.url ?? null,
  };
  // console.error é capturado pelos logs da Vercel
  console.error(JSON.stringify(payload));
  return payload;
}
