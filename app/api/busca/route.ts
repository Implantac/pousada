import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const raw = (request.nextUrl.searchParams.get("q") || "").trim();
  const vazio = { clientes: [], reservas: [], acomodacoes: [] };
  if (raw.length < 2) return NextResponse.json(vazio);

  // Sanitiza para uso dentro de filtros ilike (% _ fora)
  const q = raw.replace(/[%_\\]/g, "").slice(0, 60);
  const like = `%${q}%`;
  const isNum = /^\d+$/.test(q);

  const [cli, resv, acom] = await Promise.all([
    supabase
      .from("clientes")
      .select("id, nome, cpf, telefone, celular, email")
      .or(`nome.ilike.${like},cpf.ilike.${like},email.ilike.${like}`)
      .limit(5),
    isNum
      ? supabase
          .from("reservas")
          .select("id, checkin, checkout, status, clientes(nome), acomodacoes(nome)")
          .eq("id", Number(q))
          .limit(5)
      : supabase
          .from("reservas")
          .select("id, checkin, checkout, status, clientes!inner(nome), acomodacoes(nome)")
          .ilike("clientes.nome", like)
          .order("checkin", { ascending: false })
          .limit(5),
    supabase
      .from("acomodacoes")
      .select("id, nome, numero")
      .ilike("nome", like)
      .limit(5),
  ]);

  return NextResponse.json({
    clientes: cli.data ?? [],
    reservas: resv.data ?? [],
    acomodacoes: acom.data ?? [],
  });
}
