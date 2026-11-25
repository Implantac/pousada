import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Não autenticado", { status: 401 });

  const p = request.nextUrl.searchParams;
  const de = /^\d{4}-\d{2}-\d{2}$/.test(p.get("de") || "") ? p.get("de")! : "1970-01-01";
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(p.get("ate") || "") ? p.get("ate")! : "2999-12-31";
  const status = p.get("status") || "";

  let query = supabase
    .from("reservas")
    .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, observacoes, acomodacoes(nome), clientes(nome, cpf), formas_pagamento(nome)")
    .gte("checkin", de).lte("checkin", ate).order("checkin");
  if (status) query = query.eq("status", status);
  const { data } = await query;

  const esc = (v: unknown) => {
    const s = String(v ?? "").replace(/"/g, '""');
    return /[;"\n]/.test(s) ? `"${s}"` : s;
  };
  const header = ["ID", "Hóspede", "CPF", "Acomodação", "Check-in", "Check-out", "Diárias", "Valor total", "Valor pago", "Forma de pagamento", "Status", "Observações"];
  const lines = [header.join(";")];
  for (const r of (data || []) as any[]) {
    const fmt = (n: any) => Number(n ?? 0).toFixed(2).replace(".", ",");
    lines.push([
      r.id, esc(r.clientes?.nome), esc(r.clientes?.cpf), esc(r.acomodacoes?.nome),
      r.checkin, r.checkout, r.diarias, fmt(r.valor_total), fmt(r.valor_pago),
      esc(r.formas_pagamento?.nome), r.status, esc(r.observacoes),
    ].join(";"));
  }
  const csv = "\ufeff" + lines.join("\r\n"); // BOM p/ Excel pt-BR
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="relatorio-reservas-${de}-a-${ate}.csv"`,
    },
  });
}
