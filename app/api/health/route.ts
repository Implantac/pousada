import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Health check público (monitoramento/deploy).
 * Verifica APENAS a alcançabilidade do Supabase Auth + presença das envs.
 * Não consulta tabelas: com RLS, uma contagem anônima retorna 0 e confundiria
 * monitores (parecia perda de dados numa queda real — ver docs/review-2026-12-08.md).
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return NextResponse.json({ status: "error", detail: "env vars ausentes" }, { status: 500 });
  }
  try {
    const r = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!r.ok) {
      return NextResponse.json(
        { status: "error", detail: `Supabase Auth respondeu HTTP ${r.status}` },
        { status: 503 }
      );
    }
    return NextResponse.json({
      status: "ok",
      time: new Date().toISOString(),
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    });
  } catch (e) {
    return NextResponse.json(
      { status: "error", detail: e instanceof Error ? e.message : String(e) },
      { status: 503 }
    );
  }
}
