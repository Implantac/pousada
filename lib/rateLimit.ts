/**
 * Rate limit ingênuo em memória (melhor esforço em serverless; suficiente como
 * freio extra por IP). Para limite rigoroso use o WAF da Vercel ou o Supabase Auth.
 */
export function createRateLimiter(max: number, windowMs = 60 * 60 * 1000) {
  const hits = new Map<string, number[]>();
  return function isRateLimited(ip: string): boolean {
    const now = Date.now();
    const arr = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
    arr.push(now);
    hits.set(ip, arr);
    return arr.length > max;
  };
}

/** IP do cliente a partir dos headers de proxy (primeiro da lista). */
export const clientIp = (request: { headers: { get(name: string): string | null } }) =>
  (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
