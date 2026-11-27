import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, hojeISO } from "@/lib/utils";
import { PageHeader, StatCard, EmptyState, Banner } from "@/components/ui";
import { ReceitaDiariaChart, FormaPagamentoChart } from "@/components/charts";
import { saveDespesa } from "../actions";
import DeleteDespesaButton from "@/components/DeleteDespesaButton";
import { Wallet, Receipt, PiggyBank, Scale, TrendingUp, TrendingDown, ListChecks, FileDown } from "lucide-react";

const DESPESA_CATEGORIAS = ["Limpeza", "Manutenção", "Lavanderia", "Alimentação & café da manhã", "Energia / água / internet", "Salários & encargos", "Impostos & taxas", "Marketing & vendas", "Compras gerais", "Outros"];

export const dynamic = "force-dynamic";

export default async function FinanceiroPage({ searchParams }: { searchParams: { mes?: string; ok?: string; erro?: string } }) {
  const supabase = supabaseServer();
  const mes = /^\d{4}-\d{2}$/.test(searchParams.mes || "")
    ? searchParams.mes!
    : new Date().toLocaleDateString("sv-SE").slice(0, 7);
  const [y, m] = mes.split("-").map(Number);
  const inicio = `${mes}-01`;
  const fim = new Date(y, m, 0).toISOString().slice(0, 10);

  const [{ data: reservas }, { data: formas }, { data: consumos }, despesasRes] = await Promise.all([
    supabase.from("reservas").select("checkout, valor_total, valor_pago, diarias, forma_pagamento_id").eq("status", "checkout").gte("checkout", inicio).lte("checkout", fim),
    supabase.from("formas_pagamento").select("id, nome"),
    supabase.from("consumo").select("total, created_at").gte("created_at", `${inicio}T00:00:00`).lte("created_at", `${fim}T23:59:59`),
    supabase.from("despesas").select("id, data, categoria, descricao, valor").gte("data", inicio).lte("data", fim).order("data", { ascending: false }),
  ]);
  const despesasTabelaOk = !despesasRes.error;
  const despesasList = ((despesasRes.data || []) as any[]);

  const rows = (reservas || []) as any[];
  const totalHospedagens = rows.reduce((s, r) => s + Number(r.valor_total), 0);
  const recebido = rows.reduce((s, r) => s + Number(r.valor_pago), 0);
  const diarias = rows.reduce((s, r) => s + Number(r.diarias), 0);
  const totalConsumo = (consumos || []).reduce((s: number, c: any) => s + Number(c.total), 0);
  const totalDespesas = despesasList.reduce((s: number, d: any) => s + Number(d.valor), 0);
  const receitaTotal = totalHospedagens + totalConsumo;
  const resultado = receitaTotal - totalDespesas;
  const margem = receitaTotal > 0 ? (resultado / receitaTotal) * 100 : null;
  const despPorCat = new Map<string, number>();
  for (const d of despesasList) despPorCat.set(d.categoria, (despPorCat.get(d.categoria) || 0) + Number(d.valor));
  const despCats = [...despPorCat.entries()].sort((a, b) => b[1] - a[1]);
  const maxCat = despCats.reduce((m, [, v]) => Math.max(m, v), 0);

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
      <Banner searchParams={searchParams} />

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

      {/* DRE simplificado do mês */}
      <section className="card mt-6 overflow-hidden print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pine-100 px-5 py-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-pine-950">DRE simplificado — {mes.split("-").reverse().join("/")}</h2>
            <p className="text-[11px] text-pine-600/80">Competência: hóspedes com check-out no mês · consumos por data de consumo · despesas lançadas no período</p>
          </div>
          <a href={`/api/relatorio?tipo=dre&de=${inicio}&ate=${fim}`} className="btn-ghost !px-3 !py-1.5 text-xs"><FileDown size={14} /> Exportar CSV</a>
        </div>
        <div className="grid gap-0 lg:grid-cols-3">
          {/* Receitas */}
          <div className="border-b border-pine-100 p-5 lg:border-b-0 lg:border-r">
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.25em] text-emerald-700"><TrendingUp size={13} /> Receitas</p>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3"><span className="text-pine-800">Hospedagem (faturado)</span><span className="font-semibold text-pine-950">{fmtMoeda(totalHospedagens)}</span></div>
              <div className="flex items-center justify-between gap-3"><span className="text-pine-800">Consumos (frigobar/bar)</span><span className="font-semibold text-pine-950">{fmtMoeda(totalConsumo)}</span></div>
            </div>
            <div className="mt-3 border-t border-pine-100 pt-3">
              <div className="flex items-center justify-between gap-3"><span className="font-semibold text-pine-950">Total de receitas</span><span className="font-display text-lg font-bold text-emerald-700">{fmtMoeda(receitaTotal)}</span></div>
            </div>
          </div>
          {/* Despesas */}
          <div className="border-b border-pine-100 p-5 lg:border-b-0 lg:border-r">
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.25em] text-red-700"><TrendingDown size={13} /> Despesas</p>
            {!despesasTabelaOk ? (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">A tabela de despesas ainda não existe. Rode a migration <code>0005_despesas.sql</code> no SQL Editor do Supabase para lançar custos aqui.</p>
            ) : despCats.length === 0 ? (
              <p className="mt-3 text-xs text-pine-600/70">Nenhuma despesa lançada neste mês. Use o formulário ao lado.</p>
            ) : (
              <div className="mt-3 space-y-1.5">
                {despCats.map(([cat, valor]) => (
                  <div key={cat}>
                    <div className="flex items-center justify-between gap-2 text-[11px]"><span className="truncate text-pine-800">{cat}</span><span className="font-semibold text-pine-950">{fmtMoeda(valor)}</span></div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-pine-100"><div className="h-full rounded-full bg-red-400/80" style={{ width: `${maxCat > 0 ? (valor / maxCat) * 100 : 0}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3 border-t border-pine-100 pt-3">
              <div className="flex items-center justify-between gap-3"><span className="font-semibold text-pine-950">Total de despesas</span><span className="font-display text-lg font-bold text-red-700">{fmtMoeda(totalDespesas)}</span></div>
            </div>
          </div>
          {/* Resultado */}
          <div className="p-5">
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.25em] text-pine-700"><Scale size={13} /> Resultado operacional</p>
            <p className={`mt-3 font-display text-3xl font-bold ${resultado >= 0 ? "text-emerald-700" : "text-red-700"}`}>{fmtMoeda(resultado)}</p>
            <p className="mt-1 text-xs text-pine-600/80">Margem: <strong>{margem === null ? "—" : `${margem.toFixed(1).replace(".", ",")}%`}</strong> sobre a receita total</p>
            <div className="mt-4 space-y-1.5 text-[11px] text-pine-700">
              <div className="flex items-center justify-between"><span>Recebido no mês</span><span className="font-semibold">{fmtMoeda(recebido + totalConsumo)}</span></div>
              <div className="flex items-center justify-between"><span>A receber (hospedagem)</span><span className="font-semibold">{fmtMoeda(Math.max(0, totalHospedagens - recebido))}</span></div>
            </div>
            <div className="mt-3 rounded-xl border border-pine-100 bg-cream px-4 py-2.5 text-[10px] text-pine-600/80">
              <strong>Leitura:</strong> margem &gt; 40% costuma ser saudável para pousadas; abaixo de 15% acenda o alerta de custos ou tarifas.
            </div>
          </div>
        </div>
      </section>

      {/* Despesas do mês — lançamento e lista */}
      <section className="card mt-4 overflow-hidden print:hidden">
        <div className="border-b border-pine-100 px-5 py-3"><h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><ListChecks size={17} /> Despesas do mês ({despesasList.length})</h2></div>
        <form action={saveDespesa} className="grid gap-3 border-b border-pine-100 p-4 sm:grid-cols-12">
          <label className="sm:col-span-2"><span className="label">Data *</span><input type="date" name="data" required defaultValue={hojeISO()} className="input" disabled={!despesasTabelaOk} /></label>
          <label className="sm:col-span-3"><span className="label">Categoria *</span><select name="categoria" className="input" defaultValue="Outros" disabled={!despesasTabelaOk}>{DESPESA_CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label className="sm:col-span-3"><span className="label">Descrição *</span><input name="descricao" required placeholder="Ex.: Detergente, taxa de boleto…" className="input" disabled={!despesasTabelaOk} /></label>
          <label className="sm:col-span-2"><span className="label">Valor (R$) *</span><input name="valor" required inputMode="decimal" placeholder="0,00" className="input" disabled={!despesasTabelaOk} /></label>
          <div className="flex items-end sm:col-span-2"><button className="btn-brass w-full" disabled={!despesasTabelaOk}>Lançar</button></div>
        </form>
        {despesasList.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="bg-pine-100/50"><tr><th className="th">Data</th><th className="th">Categoria</th><th className="th">Descrição</th><th className="th">Valor</th><th className="th w-10"></th></tr></thead>
              <tbody className="divide-y divide-pine-100">
                {despesasList.map((d: any) => (
                  <tr key={d.id} className="hover:bg-cream">
                    <td className="td">{String(d.data).split("-").reverse().join("/")}</td>
                    <td className="td text-xs"><span className="badge bg-pine-100 text-pine-800">{d.categoria}</span></td>
                    <td className="td">{d.descricao}</td>
                    <td className="td font-semibold text-red-700">{fmtMoeda(d.valor)}</td>
                    <td className="td"><DeleteDespesaButton id={Number(d.id)} descricao={d.descricao} /></td>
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
