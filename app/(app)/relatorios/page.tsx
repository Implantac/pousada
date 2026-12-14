import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData, hojeISO } from "@/lib/utils";
import { PageHeader, Banner, EmptyState, StatusBadge } from "@/components/ui";
import { FileDown } from "lucide-react";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function RelatoriosPage(
  props: { searchParams: Promise<{ ok?: string; erro?: string; de?: string; ate?: string; status?: string; comp?: string }> }
) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const de = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.de || "") ? searchParams.de! : new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString("sv-SE");
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.ate || "") ? searchParams.ate! : hojeISO();
  const status = searchParams.status || "";
  const comp = searchParams.comp === "checkout" ? "checkout" : "checkin";
  const compLabel = comp === "checkout" ? "check-out" : "check-in";

  let query = supabase
    .from("reservas")
    .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, acomodacoes(nome), clientes(nome, cpf), formas_pagamento(nome)")
    .gte(comp, de).lte(comp, ate)
    .order(comp);
  if (status) query = query.eq("status", status);
  const { data: rows } = await query;
  const list = (rows || []) as any[];

  const totalFaturado = list.reduce((s, r) => s + Number(r.valor_total), 0);
  const totalRecebido = list.reduce((s, r) => s + Number(r.valor_pago), 0);
  const totalDiarias = list.reduce((s, r) => s + Number(r.diarias), 0);

  // Ocupação & receita — últimos 12 meses (base: reservas finalizadas)
  const hoje = hojeISO();
  const [ty, tm] = hoje.split("-").map(Number);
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
  const [{ data: finRows }, { count: acomAtivasCount }] = await Promise.all([
    supabase.from("reservas").select("checkout, diarias, valor_total, valor_pago, acomodacao_id, acomodacoes(nome)").eq("status", "checkout").gte("checkout", inicio12).lte("checkout", hoje),
    supabase.from("acomodacoes").select("*", { count: "exact", head: true }).eq("ativo", true),
  ]);
  const totAcom = acomAtivasCount || 0;
  const aggMap = new Map(meses.map((m) => [m.key, { reservas: 0, diarias: 0, faturado: 0, recebido: 0 }]));
  for (const r of (finRows || []) as any[]) {
    const a = aggMap.get(String(r.checkout).slice(0, 7));
    if (a) {
      a.reservas += 1;
      a.diarias += Number(r.diarias);
      a.faturado += Number(r.valor_total);
      a.recebido += Number(r.valor_pago);
    }
  }
  const diaAtual = Number(hoje.slice(8, 10));
  const linhasMeses = meses.map((m) => {
    const a = aggMap.get(m.key)!;
    const baseDias = m.key === hoje.slice(0, 7) ? diaAtual : m.dias;
    const ocup = totAcom > 0 ? Math.min(100, Math.round((a.diarias / (totAcom * baseDias)) * 100)) : 0;
    const adr = a.diarias > 0 ? a.faturado / a.diarias : 0;
    const revpar = totAcom > 0 ? a.faturado / (totAcom * baseDias) : 0;
    return { ...m, ...a, ocup, adr, revpar };
  });
  const totais12 = linhasMeses.reduce(
    (acc, m) => ({ reservas: acc.reservas + m.reservas, diarias: acc.diarias + m.diarias, faturado: acc.faturado + m.faturado, recebido: acc.recebido + m.recebido }),
    { reservas: 0, diarias: 0, faturado: 0, recebido: 0 }
  );
  const adr12 = totais12.diarias > 0 ? totais12.faturado / totais12.diarias : 0;
  const diasTotaisJanela = linhasMeses.reduce((s, m) => s + (m.key === hoje.slice(0, 7) ? diaAtual : m.dias), 0);
  const revpar12 = totAcom > 0 ? totais12.faturado / (totAcom * diasTotaisJanela) : 0;

  // Ranking de acomodações (últimos 12 meses)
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
  const maxFaturado = ranking.reduce((m, r) => Math.max(m, r.faturado), 0);

  // ---- Visão comercial avançada (tolerante à ausência da coluna canal — migration 0004)
  let all12Res: any = await supabase.from("reservas").select("status, canal, checkin, created_at, cliente_id, valor_total, valor_pago, diarias, observacoes").gte("created_at", inicio12 + "T00:00:00");
  const canalDisponivel = !all12Res.error;
  if (all12Res.error) {
    all12Res = await supabase.from("reservas").select("status, checkin, created_at, cliente_id, valor_total, valor_pago, diarias, observacoes").gte("created_at", inicio12 + "T00:00:00");
  }
  const all12 = (all12Res.data || []) as any[];
  const totalCriadas12 = all12.length;
  const canceladas12 = all12.filter((r) => r.status === "cancelada").length;
  const taxaCancelamento = totalCriadas12 > 0 ? (canceladas12 / totalCriadas12) * 100 : null;
  const checkout12 = all12.filter((r) => r.status === "checkout");
  const ticketMedio = checkout12.length > 0 ? checkout12.reduce((s, r) => s + Number(r.valor_total), 0) / checkout12.length : 0;
  const leadTimes = checkout12
    .map((r) => {
      const c = new Date(r.created_at);
      const ci = new Date(String(r.checkin) + "T00:00:00");
      if (Number.isNaN(c.getTime()) || Number.isNaN(ci.getTime())) return null;
      const d = Math.round((ci.getTime() - c.getTime()) / 864e5);
      return d >= 0 ? d : null;
    })
    .filter((v): v is number => v !== null);
  const leadTimeMedio = leadTimes.length > 0 ? leadTimes.reduce((s, v) => s + v, 0) / leadTimes.length : null;
  // recorrência por hóspede (reservas não canceladas nos últimos 12 meses)
  const freq = new Map<number, number>();
  for (const r of all12) {
    if (r.status === "cancelada" || !r.cliente_id) continue;
    const idn = Number(r.cliente_id);
    freq.set(idn, (freq.get(idn) || 0) + 1);
  }
  const hospedesUnicos = freq.size;
  const hospedesRecorrentes = [...freq.values()].filter((v) => v >= 2).length;
  const shareRecorrentes = hospedesUnicos > 0 ? (hospedesRecorrentes / hospedesUnicos) * 100 : null;
  // canais de origem (reservas finalizadas)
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
  const canais = [...canalMap.entries()]
    .map(([nome, v]) => ({ nome, ...v, adr: v.diarias > 0 ? v.faturado / v.diarias : 0 }))
    .sort((a, b) => b.faturado - a.faturado);
  const faturadoCanais = canais.reduce((s, c) => s + c.faturado, 0);
  const maxCanal = canais.reduce((m, c) => Math.max(m, c.faturado), 0);
  // motivos de cancelamento (extraídos de observacoes — "[Cancelamento …] motivo")
  const motivoFreq = new Map<string, number>();
  for (const r of all12) {
    if (r.status !== "cancelada") continue;
    const m = String(r.observacoes ?? "").match(/\[Cancelamento[^\]]*\]\s*(.+)/i);
    const motivo = (m?.[1]?.trim().split("\n")[0] || "sem motivo informado").toLowerCase().slice(0, 70);
    motivoFreq.set(motivo, (motivoFreq.get(motivo) || 0) + 1);
  }
  const motivosCanc = [...motivoFreq.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PageHeader
        title="Relatórios"
        subtitle="Reservas por período · exportação CSV e impressão"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <a href="/api/relatorio?tipo=cobrancas" className="btn-ghost !px-3 !py-1.5 text-xs inline-flex items-center gap-1.5" title="CSV das reservas com saldo em aberto (total + consumo − pago)">
              <FileDown size={14} /> Cobranças em aberto
            </a>
            <a href={`/api/relatorio?de=${de}&ate=${ate}${status ? `&status=${status}` : ""}&comp=${comp}`} className="btn-brass">
              <FileDown size={16} /> Exportar CSV
            </a>
          </div>
        }
      />
      <Banner searchParams={searchParams} />

      <form method="get" className="card mb-4 flex flex-wrap items-end gap-3 p-4 print:hidden">
        <label><span className="label">De</span><input type="date" name="de" defaultValue={de} className="input" /></label>
        <label><span className="label">Até</span><input type="date" name="ate" defaultValue={ate} className="input" /></label>
        <label><span className="label">Status</span>
          <select name="status" defaultValue={status} className="input">
            <option value="">Todos</option>
            <option value="reservada">Reservadas</option>
            <option value="checkin">Hospedados</option>
            <option value="checkout">Finalizadas</option>
            <option value="cancelada">Canceladas</option>
          </select>
        </label>
        <label><span className="label">Competência</span>
          <select name="comp" defaultValue={comp} className="input">
            <option value="checkin">Check-in</option>
            <option value="checkout">Check-out</option>
          </select>
        </label>
        <button className="btn-primary">Gerar</button>
        <PrintButton />
      </form>

      <p className="mb-3 text-sm text-pine-700">
        <strong>{list.length}</strong> reserva(s) · <strong>{totalDiarias}</strong> diária(s) · Faturado: <strong>{fmtMoeda(totalFaturado)}</strong> · Recebido: <strong>{fmtMoeda(totalRecebido)}</strong>
        <span className="mt-0.5 block text-[10px] font-normal text-pine-600/70">Competência desta tela: <strong>{compLabel}</strong> (alterável acima). O <a href={`/financeiro?comp=${comp}`} className="underline underline-offset-2 hover:text-pine-800">Financeiro / DRE</a> usa a mesma competência selecionada — os números batem entre as telas.</span>
      </p>

      <div className="card overflow-hidden print:shadow-none">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th">#</th><th className="th">Hóspede</th><th className="th">CPF</th><th className="th">Acomodação</th><th className="th">Check-in</th><th className="th">Check-out</th><th className="th">Diárias</th><th className="th">Total</th><th className="th">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="td">#{r.id}</td>
                  <td className="td">{r.clientes?.nome ?? "Avulso"}</td>
                  <td className="td text-xs">{r.clientes?.cpf ?? "—"}</td>
                  <td className="td">{r.acomodacoes?.nome}</td>
                  <td className="td">{fmtData(r.checkin)}</td>
                  <td className="td">{fmtData(r.checkout)}</td>
                  <td className="td">{r.diarias}</td>
                  <td className="td">{fmtMoeda(r.valor_total)}</td>
                  <td className="td"><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <div className="p-6"><EmptyState title="Nada no período selecionado" /></div>}
        </div>
      </div>

      {/* Ocupação & receita — últimos 12 meses */}
      <section className="card mt-6 p-5 print:hidden">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-pine-950">Ocupação & receita — últimos 12 meses</h2>
            <p className="text-[11px] text-pine-600/80">Base: reservas finalizadas · ocupação = diárias vendidas ÷ ({totAcom} acomodações ativas × dias no mês)</p>
          </div>
          <a href="/api/relatorio?tipo=ocupacao" className="btn-ghost !px-3 !py-1.5 text-xs"><FileDown size={14} /> Exportar CSV</a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th">Mês</th><th className="th">Reservas</th><th className="th">Diárias</th><th className="th">Ocupação</th><th className="th">Faturado</th><th className="th">Recebido</th><th className="th">ADR</th><th className="th">RevPAR</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {linhasMeses.map((m) => (
                <tr key={m.key} className="transition hover:bg-[#F4F8F5]">
                  <td className="td font-semibold capitalize text-pine-900">{m.label}</td>
                  <td className="td">{m.reservas}</td>
                  <td className="td">{m.diarias}</td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-20 overflow-hidden rounded-full bg-pine-100"><div className="h-full rounded-full bg-gradient-to-r from-pine-700 to-brass-400" style={{ width: `${Math.min(100, m.ocup)}%` }} /></div>
                      <span className="text-xs font-semibold text-pine-800">{m.ocup}%</span>
                    </div>
                  </td>
                  <td className="td">{fmtMoeda(m.faturado)}</td>
                  <td className="td">{fmtMoeda(m.recebido)}</td>
                  <td className="td">{fmtMoeda(m.adr)}</td>
                  <td className="td">{fmtMoeda(m.revpar)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-pine-100/40 font-semibold text-pine-900">
              <tr><td className="td">Total 12m</td><td className="td">{totais12.reservas}</td><td className="td">{totais12.diarias}</td><td className="td">—</td><td className="td">{fmtMoeda(totais12.faturado)}</td><td className="td">{fmtMoeda(totais12.recebido)}</td><td className="td">{fmtMoeda(adr12)}</td><td className="td">{fmtMoeda(revpar12)}</td></tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Ranking de acomodações */}
      <section className="card mt-6 p-5 print:hidden">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-pine-950">Ranking de acomodações — últimos 12 meses</h2>
            <p className="text-[11px] text-pine-600/80">Base: reservas finalizadas · participação no faturamento</p>
          </div>
          <a href="/api/relatorio?tipo=ranking" className="btn-ghost !px-3 !py-1.5 text-xs"><FileDown size={14} /> Exportar CSV</a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th">#</th><th className="th">Acomodação</th><th className="th">Estadias</th><th className="th">Diárias</th><th className="th">Faturado</th><th className="th">ADR</th><th className="th">% da receita</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {ranking.map((r, i) => {
                const part = totais12.faturado > 0 ? Math.round((r.faturado / totais12.faturado) * 100) : 0;
                const adrRoom = r.diarias > 0 ? r.faturado / r.diarias : 0;
                return (
                  <tr key={i} className="transition hover:bg-[#F4F8F5]">
                    <td className="td font-semibold text-pine-800">{i + 1}</td>
                    <td className="td font-medium">{r.nome}</td>
                    <td className="td">{r.estadias}</td>
                    <td className="td">{r.diarias}</td>
                    <td className="td font-semibold">{fmtMoeda(r.faturado)}</td>
                    <td className="td">{fmtMoeda(adrRoom)}</td>
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-pine-100"><div className="h-full rounded-full bg-gradient-to-r from-pine-700 to-brass-400" style={{ width: `${maxFaturado > 0 ? (r.faturado / maxFaturado) * 100 : 0}%` }} /></div>
                        <span className="text-xs font-semibold text-pine-800">{part}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {ranking.length === 0 && <tr><td colSpan={7} className="td py-6 text-center text-xs text-pine-600/60">Sem reservas finalizadas nos últimos 12 meses.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {/* Visão comercial avançada — últimos 12 meses */}
      <section className="card mt-6 p-5 print:hidden">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-pine-950">Visão comercial — últimos 12 meses</h2>
            <p className="text-[11px] text-pine-600/80">Ticket médio, antecedência média, cancelamentos, recorrência e canais de origem (reservas não canceladas)</p>
          </div>
          <a href="/api/relatorio?tipo=canais" className="btn-ghost !px-3 !py-1.5 text-xs"><FileDown size={14} /> Exportar CSV de canais</a>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-xl border border-pine-100 bg-cream p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-pine-600/70">Ticket médio</p>
            <p className="mt-1 font-display text-2xl font-bold text-pine-950">{fmtMoeda(ticketMedio)}</p>
            <p className="mt-0.5 text-[10px] text-pine-600/70">por estadia finalizada ({checkout12.length})</p>
          </div>
          <div className="rounded-xl border border-pine-100 bg-cream p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-pine-600/70">Antecedência média</p>
            <p className="mt-1 font-display text-2xl font-bold text-pine-950">{leadTimeMedio === null ? "—" : `${leadTimeMedio.toFixed(0)} dias`}</p>
            <p className="mt-0.5 text-[10px] text-pine-600/70">entre a criação e o check-in</p>
          </div>
          <div className="rounded-xl border border-pine-100 bg-cream p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-pine-600/70">Taxa de cancelamento</p>
            <p className={`mt-1 font-display text-2xl font-bold ${taxaCancelamento !== null && taxaCancelamento > 15 ? "text-red-700" : "text-pine-950"}`}>{taxaCancelamento === null ? "—" : `${taxaCancelamento.toFixed(1).replace(".", ",")}%`}</p>
            <p className="mt-0.5 text-[10px] text-pine-600/70">{canceladas12} cancelada(s) de {totalCriadas12} criada(s) em 12 meses</p>
          </div>
          <div className="rounded-xl border border-pine-100 bg-cream p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-pine-600/70">Hóspedes recorrentes</p>
            <p className="mt-1 font-display text-2xl font-bold text-pine-950">{hospedesRecorrentes}<span className="text-base font-semibold text-pine-600"> / {hospedesUnicos}</span></p>
            <p className="mt-0.5 text-[10px] text-pine-600/70">únicos fidelizados{shareRecorrentes !== null ? ` (${shareRecorrentes.toFixed(0)}%)` : ""}</p>
          </div>
        </div>

        {motivosCanc.length > 0 && (
          <div className="mt-3 rounded-xl border border-red-100 bg-red-50/50 px-4 py-3 text-xs text-red-900">
            <p className="font-semibold">Por que cancelaram? (12 meses · {canceladas12} cancelamento(s))</p>
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {motivosCanc.slice(0, 8).map(([motivo, n]) => (
                <li key={motivo}><span className="font-bold">{n}×</span> {motivo}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Canais de origem */}
        <div className="mt-4">
          {!canalDisponivel ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">Para ver a distribuição por canal (WhatsApp, Booking, Airbnb…), rode a migration <code>0004_canal.sql</code> no SQL Editor do Supabase e passe a informar o canal nas novas reservas.</p>
          ) : canais.length === 0 ? (
            <p className="text-xs text-pine-600/70">Nenhuma reserva finalizada nos últimos 12 meses para distribuir por canal.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-pine-100/50">
                  <tr><th className="th">Canal</th><th className="th">Estadias</th><th className="th">Diárias</th><th className="th">Faturado</th><th className="th">ADR</th><th className="th">% da receita</th></tr>
                </thead>
                <tbody className="divide-y divide-pine-100">
                  {canais.map((c) => {
                    const part = faturadoCanais > 0 ? (c.faturado / faturadoCanais) * 100 : 0;
                    return (
                      <tr key={c.nome} className="transition hover:bg-[#F4F8F5]">
                        <td className="td font-medium">{c.nome}</td>
                        <td className="td">{c.estadias}</td>
                        <td className="td">{c.diarias}</td>
                        <td className="td font-semibold">{fmtMoeda(c.faturado)}</td>
                        <td className="td">{fmtMoeda(c.adr)}</td>
                        <td className="td">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-pine-100"><div className="h-full rounded-full bg-gradient-to-r from-pine-700 to-brass-400" style={{ width: `${maxCanal > 0 ? (c.faturado / maxCanal) * 100 : 0}%` }} /></div>
                            <span className="text-xs font-semibold text-pine-800">{part.toFixed(1).replace(".", ",")}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
