import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

/** Health check: verifica se URL + chave pública funcionam e se o schema existe. */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ status: "error", detail: "env vars ausentes" }, { status: 500 });

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error, count } = await supabase
    .from("acomodacoes")
    .select("id", { count: "exact", head: true });

  if (error) {
    return NextResponse.json({ status: "error", detail: error.message }, { status: 503 });
  }
  return NextResponse.json({ status: "ok", acomodacoes: count });
}
