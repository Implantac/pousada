import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda } from "@/lib/utils";
import { PageHeader, StatCard, EmptyState } from "@/components/ui";
import { ReceitaDiariaChart, FormaPagamentoChart } from "@/components/charts";
import { Wallet, Receipt, PiggyBank, Scale } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function FinanceiroPage({ searchParams }: { searchParams: { mes?: string } }) {
  const supabase = supabaseServer();
  const mes = /^\d{4}-\d{2}$/.test(searchParams.mes || "")
    ? searchParams.mes!
    : new Date().toLocaleDateString("sv-SE").slice(0, 7);
  const [y, m] = mes.split("-").map(Number);
  const inicio = `${mes}-01`;
  const fim = new Date(y, m, 0).toISOString().slice(0, 10);

  const [{ data: reservas }, { data: formas }, { data: consumos }] = await Promise.all([
    supabase.from("reservas").select("checkout, valor_total, valor_pago, diarias, forma_pagamento_id").eq("status", "checkout").gte("checkout", inicio).lte("checkout", fim),
    supabase.from("formas_pagamento").select("id, nome"),
    supabase.from("consumo").select("total, created_at").gte("created_at", `${inicio}T00:00:00`).lte("created_at", `${fim}T23:59:59`),
  ]);

  const rows = (reservas || []) as any[];
  const totalHospedagens = rows.reduce((s, r) => s + Number(r.valor_total), 0);
  const recebido = rows.reduce((s, r) => s + Number(r.valor_pago), 0);
  const diarias = rows.reduce((s, r) => s + Number(r.diarias), 0);
  const totalConsumo = (consumos || []).reduce((s: number, c: any) => s + Number(c.total), 0);

  // receita por dia
  const porDia = new Map<number, number>();
  for (const r of rows) porDia.set(Number(String(r.checkout).split("-")[2]), (porDia.get(Number(String(r.checkout).split("-")[2])) || 0) + Number(r.valor_pago));
  const chartDias = [...porDia.entries()].sort((a, b) => a[0] - b[0]).map(([d, total]) => ({ dia: String(d).padStart(2, "0"), total }));

  // recebido por forma de pagamento
  const porForma = new Map<number, number>((formas || []).map((f: any) => [f.id, 0]));
  for (const r of rows) if (r.forma_pagamento_id) porForma.set(r.forma_pagamento_id, (porForma.get(r.forma_pagamento_id) || 0) + Number(r.valor_pago));
  const chartFormas = (formas || []).map((f: any) => ({ nome: f.nome, total: porForma.get(f.id) || 0 }));

  return (
    <>
      <PageHeader
        title="Financeiro"
        subtitle="Receitas por competência de check-out"
        actions={
          <form method="get" className="flex items-center gap-2">
            <input type="month" name="mes" defaultValue={mes} className="input" />
            <button className="btn-primary">Ver</button>
          </form>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Hospedagens no mês" value={rows.length} hint={`${diarias} diárias vendidas`} icon={<Receipt size={18} />} />
        <StatCard label="Valor faturado" value={<span className="text-xl">{fmtMoeda(totalHospedagens)}</span>} hint="soma das reservas finalizadas" icon={<Wallet size={18} />} />
        <StatCard label="Recebido" value={<span className="text-xl text-emerald-700">{fmtMoeda(recebido)}</span>} hint="efetivamente pago" icon={<PiggyBank size={18} />} />
        <StatCard label="A receber" value={<span className="text-xl text-red-600">{fmtMoeda(Math.max(0, totalHospedagens - recebido))}</span>} hint={`+ ${fmtMoeda(totalConsumo)} em consumos`} icon={<Scale size={18} />} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <section className="card p-5 xl:col-span-3">
          <h2 className="font-display text-lg font-semibold text-pine-950">Receita por dia — {mes.split("-").reverse().join("/")}</h2>
          <ReceitaDiariaChart data={chartDias} />
        </section>
        <section className="card p-5 xl:col-span-2">
          <h2 className="font-display text-lg font-semibold text-pine-950">Recebido por forma de pagamento</h2>
          <FormaPagamentoChart data={chartFormas} />
        </section>
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="border-b border-pine-100 px-5 py-3"><h2 className="font-display text-base font-semibold text-pine-950">Reservas finalizadas no mês ({rows.length})</h2></div>
        {rows.length === 0
          ? <div className="p-6"><EmptyState title="Nenhuma reserva finalizada neste mês" hint="Faça o check-out das reservas para ver o financeiro." /></div>
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-pine-100/50"><tr><th className="th">Check-out</th><th className="th">Diárias</th><th className="th">Faturado</th><th className="th">Recebido</th><th className="th">Pendente</th></tr></thead>
                <tbody className="divide-y divide-pine-100">
                  {rows.sort((a, b) => String(a.checkout).localeCompare(String(b.checkout))).map((r, i) => (
                    <tr key={i} className="hover:bg-cream">
                      <td className="td">{String(r.checkout).split("-").reverse().join("/")}</td>
                      <td className="td">{r.diarias}</td>
                      <td className="td">{fmtMoeda(r.valor_total)}</td>
                      <td className="td text-emerald-700">{fmtMoeda(r.valor_pago)}</td>
                      <td className="td text-red-600">{fmtMoeda(Math.max(0, Number(r.valor_total) - Number(r.valor_pago)))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
    </>
  );
}
