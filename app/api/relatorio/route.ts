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

  // Modo ocupação: CSV de ocupação & receita dos últimos 12 meses
  if (p.get("tipo") === "ocupacao") {
    const hojeS = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const [ty, tm] = hojeS.split("-").map(Number);
    const meses: { key: string; label: string; dias: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(ty, tm - 1 - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      meses.push({
        key,
        label: d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(" de ", "/"),
        dias: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(),
      });
    }
    const inicio12 = meses[0].key + "-01";
    const { data: finRows } = await supabase.from("reservas").select("checkout, diarias, valor_total, valor_pago").eq("status", "checkout").gte("checkout", inicio12).lte("checkout", hojeS);
    const { count: acomAtivas } = await supabase.from("acomodacoes").select("*", { count: "exact", head: true }).eq("ativo", true);
    const totAcom = acomAtivas || 0;
    const diaAtual = Number(hojeS.slice(8, 10));
    const agg = new Map(meses.map((m) => [m.key, { reservas: 0, diarias: 0, faturado: 0, recebido: 0 }]));
    for (const r of (finRows || []) as any[]) {
      const a = agg.get(String(r.checkout).slice(0, 7));
      if (a) {
        a.reservas += 1;
        a.diarias += Number(r.diarias);
        a.faturado += Number(r.valor_total);
        a.recebido += Number(r.valor_pago);
      }
    }
    const fmt2 = (n: number) => n.toFixed(2).replace(".", ",");
    const linhas: string[] = [];
    const totMes = { diarias: 0, faturado: 0 };
    for (const m of meses) {
      const a = agg.get(m.key)!;
      totMes.diarias += a.diarias;
      totMes.faturado += a.faturado;
    }
    const diasTotalJanela = meses.reduce((s, m) => s + (m.key === hojeS.slice(0, 7) ? diaAtual : m.dias), 0);
    const lines = ["Mês;Reservas finalizadas;Diárias;Ocupação %;Faturado;Recebido;ADR;RevPAR"];
    for (const m of meses) {
      const a = agg.get(m.key)!;
      const baseDias = m.key === hojeS.slice(0, 7) ? diaAtual : m.dias;
      const ocup = totAcom > 0 ? Math.min(100, Math.round((a.diarias / (totAcom * baseDias)) * 100)) : 0;
      const adr = a.diarias > 0 ? a.faturado / a.diarias : 0;
      const revpar = totAcom > 0 ? a.faturado / (totAcom * baseDias) : 0;
      linhas.push([m.label, a.reservas, a.diarias, `${ocup}%`, fmt2(a.faturado), fmt2(a.recebido), fmt2(adr), fmt2(revpar)].join(";"));
    }
    lines.push(...linhas);
    const csv = "\ufeff" + lines.join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="relatorio-ocupacao-12-meses.csv"',
      },
    });
  }

  // Modo ranking: CSV de faturamento por acomodação (12 meses)
  if (p.get("tipo") === "ranking") {
    const hojeS = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const inicio12 = new Date(new Date(hojeS + "T00:00:00").getTime() - 365 * 864e5).toLocaleDateString("sv-SE");
    const { data: finRows } = await supabase.from("reservas").select("checkout, diarias, valor_total, valor_pago, acomodacao_id, acomodacoes(nome)").eq("status", "checkout").gte("checkout", inicio12).lte("checkout", hojeS);
    const rankMap = new Map<number, { nome: string; estadias: number; diarias: number; faturado: number; recebido: number }>();
    for (const r of (finRows || []) as any[]) {
      const id = Number(r.acomodacao_id);
      const cur = rankMap.get(id) || { nome: r.acomodacoes?.nome ?? `Acomodação #${id}`, estadias: 0, diarias: 0, faturado: 0, recebido: 0 };
      cur.estadias += 1;
      cur.diarias += Number(r.diarias);
      cur.faturado += Number(r.valor_total);
      cur.recebido += Number(r.valor_pago);
      rankMap.set(id, cur);
    }
    const ranking = [...rankMap.values()].sort((a, b) => b.faturado - a.faturado);
    const totalGeral = ranking.reduce((s, r) => s + r.faturado, 0);
    const fmt2 = (n: number) => n.toFixed(2).replace(".", ",");
    const lines = ["Acomodação;Estadias;Diárias;Faturado;Recebido;ADR;% da receita"];
    for (const r of ranking) {
      const adr = r.diarias > 0 ? r.faturado / r.diarias : 0;
      const part = totalGeral > 0 ? (r.faturado / totalGeral) * 100 : 0;
      lines.push([`"${r.nome.replace(/"/g, '""')}"`, r.estadias, r.diarias, fmt2(r.faturado), fmt2(r.recebido), fmt2(adr), `${part.toFixed(1).replace(".", ",")}%`].join(";"));
    }
    const csv = "\ufeff" + lines.join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="relatorio-ranking-acomodacoes-12-meses.csv"',
      },
    });
  }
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
