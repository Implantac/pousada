import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData, hojeISO } from "@/lib/utils";
import { PageHeader, StatCard, StatusBadge, EmptyState } from "@/components/ui";
import { ReceitaDiariaChart } from "@/components/charts";
import { BedDouble, ArrowRightToLine, ArrowLeftToLine, DoorOpen, Percent, Plus, Banknote, Gauge, TrendingUp } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = supabaseServer();
  const hoje = hojeISO();
  const [yy, mm] = hoje.split("-").map(Number);
  const mesInicio = `${yy}-${String(mm).padStart(2, "0")}-01`;
  const nextM = new Date(yy, mm, 1);
  const nextMes = `${nextM.getFullYear()}-${String(nextM.getMonth() + 1).padStart(2, "0")}-01`;
  const prevM = new Date(yy, mm - 2, 1);
  const prevMes = `${prevM.getFullYear()}-${String(prevM.getMonth() + 1).padStart(2, "0")}-01`;
  const diasDecorridos = Number(hoje.slice(8, 10));

  const [{ count: totalAcom }, { data: emCasa }, { data: checkins }, { data: checkouts }, { data: ultimas }, { data: revenueRows }, { data: mesRows }, { data: prevRows }] =
    await Promise.all([
      supabase.from("acomodacoes").select("*", { count: "exact", head: true }).eq("ativo", true),
      supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome)").eq("status", "checkin"),
      supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome)").eq("status", "reservada").eq("checkin", hoje),
      supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome)").eq("status", "checkin").eq("checkout", hoje),
      supabase.from("reservas").select("id, checkin, checkout, valor_total, status, acomodacoes(nome), clientes(nome)")
        .order("created_at", { ascending: false }).limit(6),
      supabase.from("reservas").select("checkout, valor_pago").eq("status", "checkout")
        .gte("checkout", new Date(Date.now() - 13 * 864e5).toLocaleDateString("sv-SE")),
      supabase.from("reservas").select("valor_total, valor_pago, diarias").eq("status", "checkout")
        .gte("checkout", mesInicio).lt("checkout", nextMes),
      supabase.from("reservas").select("valor_pago").eq("status", "checkout")
        .gte("checkout", prevMes).lt("checkout", mesInicio),
    ]);

  const ocupacao = totalAcom ? Math.round(((emCasa?.length ?? 0) / totalAcom) * 100) : 0;
  const receitaHoje = (revenueRows || []).filter((r: any) => r.checkout === hoje).reduce((s: number, r: any) => s + Number(r.valor_pago), 0);
  const receita14 = (revenueRows || []).reduce((s: number, r: any) => s + Number(r.valor_pago), 0);
  const totDiariasMes = (mesRows || []).reduce((s: number, r: any) => s + Number(r.diarias), 0);
  const totVendidoMes = (mesRows || []).reduce((s: number, r: any) => s + Number(r.valor_total), 0);
  const receitaMes = (mesRows || []).reduce((s: number, r: any) => s + Number(r.valor_pago), 0);
  const receitaMesAnterior = (prevRows || []).reduce((s: number, r: any) => s + Number(r.valor_pago), 0);
  const adr = totDiariasMes > 0 ? totVendidoMes / totDiariasMes : 0;
  const revpar = totalAcom ? totVendidoMes / (totalAcom * diasDecorridos) : 0;
  const deltaMes = receitaMesAnterior > 0 ? Math.round(((receitaMes - receitaMesAnterior) / receitaMesAnterior) * 100) : null;

  // gráfico: receita por dia nos últimos 14 dias
  const dayMap = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toLocaleDateString("sv-SE");
    dayMap.set(d, 0);
  }
  for (const r of revenueRows || []) {
    if (dayMap.has((r as any).checkout)) dayMap.set((r as any).checkout, (dayMap.get((r as any).checkout) || 0) + Number((r as any).valor_pago));
  }
  const chartData = [...dayMap.entries()].map(([d, total]) => ({ dia: fmtData(d).slice(0, 5), total }));

  return (
    <>
      <PageHeader
        title="Painel"
        subtitle="Visão geral da operação de hoje"
        actions={<Link href="/reservas/nova" className="btn-brass"><Plus size={16} /> Nova reserva</Link>}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6 lg:gap-4">
        <StatCard label="Hospedados" value={emCasa?.length ?? 0} hint="acomodações ocupadas" icon={<BedDouble size={18} />} />
        <StatCard label="Ocupação" value={`${ocupacao}%`} hint={`${totalAcom ?? 0} acomodações ativas`} icon={<Percent size={18} />} />
        <StatCard label="Check-ins hoje" value={checkins?.length ?? 0} hint={fmtData(hoje)} icon={<ArrowRightToLine size={18} />} />
        <StatCard label="Check-outs hoje" value={checkouts?.length ?? 0} hint={fmtData(hoje)} icon={<ArrowLeftToLine size={18} />} />
        <StatCard label="Receita hoje" value={<span className="text-xl">{fmtMoeda(receitaHoje)}</span>} hint="pagamentos finalizados" icon={<DoorOpen size={18} />} />
        <StatCard label="Receita 14d" value={<span className="text-xl">{fmtMoeda(receita14)}</span>} hint="últimos 14 dias" icon={<BedDouble size={18} />} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:gap-4">
        <StatCard label="Diária média (ADR · mês)" value={<span className="text-xl">{fmtMoeda(adr)}</span>} hint={`${totDiariasMes} diária(s) · ${fmtMoeda(totVendidoMes)} vendidos`} icon={<Banknote size={18} />} />
        <StatCard label="RevPAR (mês)" value={<span className="text-xl">{fmtMoeda(revpar)}</span>} hint={`${totalAcom ?? 0} acomodações × ${diasDecorridos} dia(s)`} icon={<Gauge size={18} />} />
        <StatCard
          label="Receita no mês"
          value={<span className="text-xl">{fmtMoeda(receitaMes)}</span>}
          hint={deltaMes === null ? "sem base de comparação no mês anterior" : `${deltaMes >= 0 ? "▲ +" : "▼ −"}${Math.abs(deltaMes)}% vs mês anterior`}
          icon={<TrendingUp size={18} />}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <section className="card p-5 xl:col-span-3">
          <h2 className="font-display text-lg font-semibold text-pine-950">Receita — últimos 14 dias</h2>
          <ReceitaDiariaChart data={chartData} />
        </section>

        <section className="card p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-pine-950">Últimas reservas</h2>
            <Link href="/reservas" className="text-xs font-semibold text-pine-700 hover:underline">Ver todas →</Link>
          </div>
          <ul className="divide-y divide-pine-100">
            {(ultimas || []).map((r: any) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-pine-900">{r.clientes?.nome ?? "Cliente avulso"}</p>
                  <p className="text-xs text-pine-600/70">{r.acomodacoes?.nome} · {fmtData(r.checkin)} → {fmtData(r.checkout)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge status={r.status} />
                  <span className="text-[11px] font-semibold text-pine-700">{fmtMoeda(r.valor_total)}</span>
                </div>
              </li>
            ))}
            {(!ultimas || ultimas.length === 0) && <EmptyState title="Nenhuma reserva ainda" hint="Crie a primeira reserva em Reservas → Nova reserva." />}
          </ul>
        </section>
      </div>
    </>
  );
}
