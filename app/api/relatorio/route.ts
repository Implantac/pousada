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
    const _diasTotalJanela = meses.reduce((s, m) => s + (m.key === hojeS.slice(0, 7) ? diaAtual : m.dias), 0);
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
  // Modo cobranças: CSV de reservas (reservada/checkin) com saldo em aberto (total + consumo − pago > 0)
  if (p.get("tipo") === "cobrancas") {
    const { data: rows } = await supabase
      .from("reservas")
      .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, acomodacoes(nome), clientes(nome, celular, telefone)")
      .in("status", ["reservada", "checkin"])
      .order("checkin", { ascending: true });
    const ids = ((rows || []) as any[]).map((r) => r.id);
    const consumoMap = new Map<number, number>();
    if (ids.length) {
      const { data: cons } = await supabase.from("consumo").select("reserva_id, total").in("reserva_id", ids);
      for (const x of ((cons || []) as any[])) consumoMap.set(x.reserva_id, (consumoMap.get(x.reserva_id) || 0) + Number(x.total));
    }
    const fmt2 = (n: number) => n.toFixed(2).replace(".", ",");
    const esc = (v: unknown) => {
      const s2 = String(v ?? "").replace(/"/g, '""');
      return /[;"\n]/.test(s2) ? `"${s2}"` : s2;
    };
    const lines = ["Reserva;Hóspede;Telefone;Acomodação;Check-in;Check-out;Status;Diárias;Total;Pago;Saldo (R$)"];
    let totalSaldo = 0;
    for (const r of ((rows || []) as any[])) {
      const saldo = Number(r.valor_total) + (consumoMap.get(r.id) || 0) - Number(r.valor_pago);
      if (saldo <= 0.009) continue;
      totalSaldo += saldo;
      const tel = r.clientes?.celular || r.clientes?.telefone || "";
      lines.push([r.id, esc(r.clientes?.nome ?? "Cliente avulso"), esc(tel), esc(r.acomodacoes?.nome ?? ""), String(r.checkin).split("-").reverse().join("/"), String(r.checkout).split("-").reverse().join("/"), r.status, r.diarias, fmt2(Number(r.valor_total)), fmt2(Number(r.valor_pago)), fmt2(saldo)].join(";"));
    }
    lines.push(`;;;TOTAL A RECEBER;;;;;;;${fmt2(totalSaldo)}`);
    const csv = "\ufeff" + lines.join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="cobrancas-em-aberto.csv"`,
      },
    });
  }
  // Modo NPS: CSV das respostas NPS do período (filtro opcional ?de=&ate= por created_at)
  if (p.get("tipo") === "nps") {
    const hojeS = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const de = /^\d{4}-\d{2}-\d{2}$/.test(p.get("de") || "") ? p.get("de")! : "2000-01-01";
    const ate = /^\d{4}-\d{2}-\d{2}$/.test(p.get("ate") || "") ? p.get("ate")! : hojeS;
    const { data: rows } = await supabase
      .from("nps_respostas")
      .select("id, nota, comentario, created_at, reserva_id, reservas(clientes(nome))")
      .gte("created_at", `${de}T00:00:00`)
      .lte("created_at", `${ate}T23:59:59`)
      .order("created_at", { ascending: false });
    const esc = (v: unknown) => {
      const s2 = String(v ?? "").replace(/"/g, '""');
      return /[;"\n]/.test(s2) ? `"${s2}"` : s2;
    };
    const lines = ["Data;Reserva;Hóspede;Nota;Comentário"];
    for (const r of ((rows || []) as any[])) {
      const nome = r.reservas?.clientes?.nome ?? "";
      lines.push(`${new Date(r.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })};${r.reserva_id ?? ""};${esc(nome)};${r.nota};${esc(r.comentario ?? "")}`);
    }
    const csv = "\ufeff" + lines.join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="nps-${de}-a-${ate}.csv"`,
      },
    });
  }
  // Modo DRE: CSV do DRE simplificado do período
  if (p.get("tipo") === "dre") {
    const de = /^\d{4}-\d{2}-\d{2}$/.test(p.get("de") || "") ? p.get("de")! : new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString("sv-SE");
    const ate = /^\d{4}-\d{2}-\d{2}$/.test(p.get("ate") || "") ? p.get("ate")! : new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const comp = p.get("comp") === "checkin" ? "checkin" : "checkout";
    const fmt2 = (n: number) => n.toFixed(2).replace(".", ",");
    const { data: finR } = await supabase.from("reservas").select("valor_total, valor_pago").eq("status", "checkout").gte(comp, de).lte(comp, ate);
    const { data: estornoRows } = await supabase.from("logs").select("descricao").eq("acao", "estorno").gte("created_at", `${de}T00:00:00`).lte("created_at", `${ate}T23:59:59`);
    const { sumEstornos } = await import("@/lib/estornos");
    const estornos = sumEstornos(((estornoRows || []) as any[]));
    const { data: cons } = await supabase.from("consumo").select("total").gte("created_at", `${de}T00:00:00`).lte("created_at", `${ate}T23:59:59`);
    const despesasRes = await supabase.from("despesas").select("categoria, descricao, valor, data").gte("data", de).lte("data", ate).order("data");
    const receitaHosp = ((finR || []) as any[]).reduce((s, r) => s + Number(r.valor_total), 0);
    const recebido = ((finR || []) as any[]).reduce((s, r) => s + Number(r.valor_pago), 0);
    const receitaConsumo = ((cons || []) as any[]).reduce((s, c) => s + Number(c.total), 0);
    const receitaTotal = receitaHosp + receitaConsumo;
    const despesas = ((despesasRes.data || []) as any[]);
    const totalDespesas = despesas.reduce((s, d) => s + Number(d.valor), 0);
    const porCat = new Map<string, number>();
    for (const d of despesas) porCat.set(d.categoria, (porCat.get(d.categoria) || 0) + Number(d.valor));
    const resultado = receitaTotal - totalDespesas;
    const margem = receitaTotal > 0 ? (resultado / receitaTotal) * 100 : null;
    const esc = (v: unknown) => {
      const s = String(v ?? "").replace(/"/g, '""');
      return /[;"\n]/.test(s) ? `"${s}"` : s;
    };
    const lines = [
      `DRE simplificado (${comp === "checkin" ? "check-in" : "check-out"});${de} a ${ate}`,
      "Linha;Valor (R$)",
      `Receita de hospedagem (faturado);${fmt2(receitaHosp)}`,
      `Receita de consumos (frigobar/bar);${fmt2(receitaConsumo)}`,
      `Total de receitas;${fmt2(receitaTotal)}`,
      `Recebido (entrada de caixa hospedagem);${fmt2(recebido)}`,
      `Estornos devolvidos (devoluções em cancelamentos);-${fmt2(estornos.total)}`,
      `Recebido líquido;${fmt2(Math.max(0, recebido + receitaConsumo - estornos.total))}`,
      "",
      "Despesas por categoria",
    ];
    for (const [cat, valor] of [...porCat.entries()].sort((a, b) => b[1] - a[1])) lines.push(`${esc(cat)};${fmt2(valor)}`);
    lines.push(`Total de despesas;${fmt2(totalDespesas)}`, "", `Resultado operacional;${fmt2(resultado)}`);
    if (margem !== null) lines.push(`Margem %;${margem.toFixed(1).replace(".", ",")}%`);
    lines.push("", "Detalhe de despesas;Data;Categoria;Descrição;Valor (R$)");
    for (const d of despesas) lines.push(`;${String(d.data).split("-").reverse().join("/")};${esc(d.categoria)};${esc(d.descricao)};${fmt2(Number(d.valor))}`);
    const csv = "\ufeff" + lines.join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="dre-${comp}-${de}-a-${ate}.csv"`,
      },
    });
  }

  // Modo canais: CSV de faturamento por canal de origem (12 meses)
  if (p.get("tipo") === "canais") {
    const hojeS = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const inicio12 = new Date(new Date(hojeS + "T00:00:00").getTime() - 365 * 864e5).toLocaleDateString("sv-SE");
    let res: any = await supabase.from("reservas").select("checkin, created_at, cliente_id, status, canal, valor_total, valor_pago, diarias").gte("created_at", inicio12 + "T00:00:00");
    const canalOk = !res.error;
    if (res.error) res = await supabase.from("reservas").select("checkin, created_at, cliente_id, status, valor_total, valor_pago, diarias").gte("created_at", inicio12 + "T00:00:00");
    const all12 = (res.data || []) as any[];
    const checkout12 = all12.filter((r) => r.status === "checkout");
    const canalMap = new Map<string, { estadias: number; diarias: number; faturado: number; recebido: number }>();
    for (const r of checkout12) {
      const canal = String(r.canal ?? "").trim() || "Não informado";
      const cur = canalMap.get(canal) || { estadias: 0, diarias: 0, faturado: 0, recebido: 0 };
      cur.estadias += 1;
      cur.diarias += Number(r.diarias);
      cur.faturado += Number(r.valor_total);
      cur.recebido += Number(r.valor_pago);
      canalMap.set(canal, cur);
    }
    const totalGeral = [...canalMap.values()].reduce((s, v) => s + v.faturado, 0);
    const fmt2 = (n: number) => n.toFixed(2).replace(".", ",");
    const lines = [canalOk ? "Canal;Estadias;Diárias;Faturado;Recebido;ADR;% da receita" : "Canal (coluna canal ausente — migration 0004);Estadias;Diárias;Faturado;Recebido;ADR;% da receita"];
    for (const [nome, v] of [...canalMap.entries()].sort((a, b) => b[1].faturado - a[1].faturado)) {
      const adr = v.diarias > 0 ? v.faturado / v.diarias : 0;
      const part = totalGeral > 0 ? (v.faturado / totalGeral) * 100 : 0;
      lines.push([`"${nome.replace(/"/g, '""')}"`, v.estadias, v.diarias, fmt2(v.faturado), fmt2(v.recebido), fmt2(adr), `${part.toFixed(1).replace(".", ",")}%`].join(";"));
    }
    lines.push(`"Total";${[...canalMap.values()].reduce((s, v) => s + v.estadias, 0)};${[...canalMap.values()].reduce((s, v) => s + v.diarias, 0)};${fmt2(totalGeral)};${fmt2([...canalMap.values()].reduce((s, v) => s + v.recebido, 0))};;`);
    const csv = "\ufeff" + lines.join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="relatorio-canais-12-meses.csv"',
      },
    });
  }

  // Modo logs: CSV da trilha de auditoria (apenas administradores) — respeita os filtros q/acao da tela
  if (p.get("tipo") === "logs") {
    const { data: me } = await supabase.from("perfis").select("nivel").eq("id", user.id).maybeSingle();
    if (me?.nivel !== 1) return new NextResponse("Apenas administradores.", { status: 403 });
    const acao = (p.get("acao") || "").trim().slice(0, 40);
    const q = (p.get("q") || "").trim().replace(/[%,()]/g, " ").slice(0, 80);
    let query = supabase.from("logs").select("id, created_at, acao, tabela, descricao").order("created_at", { ascending: false }).limit(5000);
    if (acao) query = query.eq("acao", acao);
    if (q) query = query.or(`descricao.ilike.%${q}%,tabela.ilike.%${q}%`);
    const { data } = await query;
    const esc = (v: unknown) => {
      const s = String(v ?? "").replace(/"/g, '""');
      return /[;"\n]/.test(s) ? `"${s}"` : s;
    };
    const lines = ["ID;Quando;Ação;Tabela;Descrição"];
    for (const l of (data || []) as any[]) {
      lines.push([l.id, new Date(l.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), esc(l.acao), esc(l.tabela), esc(l.descricao)].join(";"));
    }
    const csv = "\ufeff" + lines.join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="auditoria-logs.csv"',
      },
    });
  }

  const de = /^\d{4}-\d{2}-\d{2}$/.test(p.get("de") || "") ? p.get("de")! : "1970-01-01";
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(p.get("ate") || "") ? p.get("ate")! : "2999-12-31";
  const status = p.get("status") || "";
  const comp = p.get("comp") === "checkout" ? "checkout" : "checkin";

  let query = supabase
    .from("reservas")
    .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, observacoes, acomodacoes(nome), clientes(nome, cpf), formas_pagamento(nome)")
    .gte(comp, de).lte(comp, ate).order(comp);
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
      "Content-Disposition": `attachment; filename="relatorio-reservas-${comp}-${de}-a-${ate}.csv"`,
    },
  });
}
