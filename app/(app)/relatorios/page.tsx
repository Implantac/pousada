import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData, hojeISO } from "@/lib/utils";
import { PageHeader, Banner, EmptyState, StatusBadge } from "@/components/ui";
import { FileDown } from "lucide-react";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function RelatoriosPage({ searchParams }: { searchParams: { ok?: string; erro?: string; de?: string; ate?: string; status?: string } }) {
  const supabase = supabaseServer();
  const de = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.de || "") ? searchParams.de! : new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString("sv-SE");
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.ate || "") ? searchParams.ate! : hojeISO();
  const status = searchParams.status || "";

  let query = supabase
    .from("reservas")
    .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, acomodacoes(nome), clientes(nome, cpf), formas_pagamento(nome)")
    .gte("checkin", de).lte("checkin", ate)
    .order("checkin");
  if (status) query = query.eq("status", status);
  const { data: rows } = await query;
  const list = (rows || []) as any[];

  const totalFaturado = list.reduce((s, r) => s + Number(r.valor_total), 0);
  const totalRecebido = list.reduce((s, r) => s + Number(r.valor_pago), 0);
  const totalDiarias = list.reduce((s, r) => s + Number(r.diarias), 0);

  return (
    <>
      <PageHeader
        title="Relatórios"
        subtitle="Reservas por período · exportação CSV e impressão"
        actions={
          <a href={`/api/relatorio?de=${de}&ate=${ate}${status ? `&status=${status}` : ""}`} className="btn-brass">
            <FileDown size={16} /> Exportar CSV
          </a>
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
        <button className="btn-primary">Gerar</button>
        <PrintButton />
      </form>

      <p className="mb-3 text-sm text-pine-700">
        <strong>{list.length}</strong> reserva(s) · <strong>{totalDiarias}</strong> diária(s) · Faturado: <strong>{fmtMoeda(totalFaturado)}</strong> · Recebido: <strong>{fmtMoeda(totalRecebido)}</strong>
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
    </>
  );
}
