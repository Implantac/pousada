import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData } from "@/lib/utils";
import { PageHeader, Banner, Field, StatusBadge } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { registrarPagamento } from "../../../actions";
import { ArrowLeft, BedDouble, User, Wallet, ShoppingCart, Printer, CheckCircle2, AlertCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PagamentoPage({ params, searchParams }: { params: { id: string }; searchParams: { ok?: string; erro?: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();
  const supabase = supabaseServer();

  const [{ data: reserva }, { data: consumo }, { data: formas }] = await Promise.all([
    supabase
      .from("reservas")
      .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, forma_pagamento_id, observacoes, acomodacoes(nome), clientes(nome, cpf, celular, telefone, email), formas_pagamento(nome)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("consumo").select("total").eq("reserva_id", id),
    supabase.from("formas_pagamento").select("id, nome").eq("ativo", true).order("id"),
  ]);
  if (!reserva) notFound();

  const r: any = reserva;
  const consumoTotal = (consumo || []).reduce((s: number, c: any) => s + Number(c.total), 0);
  const totalGeral = Number(r.valor_total) + consumoTotal;
  const pago = Number(r.valor_pago);
  const saldo = totalGeral - pago;
  const quitada = saldo <= 0.009;
  const cancelada = r.status === "cancelada";

  return (
    <>
      <PageHeader
        title={`Registrar pagamento — Reserva #${id}`}
        subtitle="Baixa total ou parcial · o saldo considera diárias + consumo do frigobar"
        actions={<Link href="/reservas" className="btn-ghost"><ArrowLeft size={16} /> Voltar às reservas</Link>}
      />
      <Banner searchParams={searchParams} />

      <div className="grid max-w-5xl gap-5 lg:grid-cols-5">
        {/* Resumo da reserva */}
        <section className="card h-fit p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-pine-950">Resumo da reserva</h2>
            <StatusBadge status={r.status} />
          </div>
          <p className="mt-3 flex items-center gap-2 font-display text-lg font-semibold text-pine-950"><User size={17} className="text-brass-500" /> {r.clientes?.nome ?? "Cliente avulso"}</p>
          {r.clientes?.cpf && <p className="ml-6 text-[11px] text-pine-600/80">CPF {r.clientes.cpf}</p>}
          <p className="mt-2 flex items-center gap-2 text-sm text-pine-800"><BedDouble size={15} className="text-brass-500" /> {r.acomodacoes?.nome ?? "Acomodação"}</p>
          <p className="mt-1 text-xs text-pine-700">{fmtData(r.checkin)} → {fmtData(r.checkout)} · {r.diarias} diária(s)</p>
          <div className="mt-4 space-y-1.5 border-t border-pine-100 pt-3 text-sm">
            <div className="flex items-center justify-between"><span className="text-pine-700">Diárias</span><span>{fmtMoeda(r.valor_total)}</span></div>
            <div className="flex items-center justify-between"><span className="text-pine-700">Consumos</span><span>{fmtMoeda(consumoTotal)}</span></div>
            <div className="flex items-center justify-between font-semibold text-pine-950"><span>Total geral</span><span>{fmtMoeda(totalGeral)}</span></div>
            <div className="flex items-center justify-between text-emerald-700"><span className="flex items-center gap-1"><CheckCircle2 size={13} /> Pago até agora</span><span>− {fmtMoeda(pago)}</span></div>
          </div>
          <div className={`mt-3 rounded-xl border px-4 py-3 ${quitada ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}>
            <p className="flex items-center justify-between gap-2 font-display text-lg font-bold">
              <span>{quitada ? "QUITADA" : "Saldo a pagar"}</span>
              <span className={quitada ? "text-emerald-700" : "text-red-700"}>{fmtMoeda(Math.max(0, saldo))}</span>
            </p>
            {r.formas_pagamento?.nome && <p className="mt-0.5 text-[10px] text-pine-600/70">Última forma de pagamento: {r.formas_pagamento.nome}</p>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/frigobar?reserva=${r.id}`} className="btn-ghost !px-3 !py-1.5 text-xs"><ShoppingCart size={14} /> Lançar consumo</Link>
            <Link href={`/recibo/${r.id}`} target="_blank" className="btn-ghost !px-3 !py-1.5 text-xs"><Printer size={14} /> Ver recibo</Link>
          </div>
        </section>

        {/* Formulário de pagamento */}
        <section className="card p-5 lg:col-span-3">
          {cancelada ? (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertCircle className="mt-0.5 shrink-0" size={18} />
              <p><strong>Reserva cancelada.</strong> Pagamentos não podem ser registrados. Se houver devolução a fazer, trate pelo fluxo de cancelamento e registre a observação na reserva.</p>
            </div>
          ) : (
            <>
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Wallet size={17} className="text-brass-500" /> Registrar recebimento</h2>
              <form action={registrarPagamento} className="mt-4 grid gap-4 sm:grid-cols-2">
                <input type="hidden" name="id" value={r.id} />
                <Field label="Valor recebido (R$) *">
                  <input name="valor" required inputMode="decimal" defaultValue={quitada ? "" : saldo.toFixed(2).replace(".", ",")} placeholder="0,00" className="input text-lg font-semibold" />
                </Field>
                <Field label="Forma de pagamento">
                  <select name="forma_pagamento_id" className="input" defaultValue={r.forma_pagamento_id ?? ""}>
                    <option value="">A definir / não alterar</option>
                    {(formas || []).map((f: any) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                  </select>
                </Field>
                <div className="sm:col-span-2">
                  <div className="rounded-xl border border-pine-100 bg-cream px-4 py-3 text-xs text-pine-700">
                    <p><strong>Dica:</strong> o valor vem preenchido com o saldo total. Para pagamento parcial, digite apenas o que entrou — o restante fica registrado como saldo.</p>
                    {r.status === "checkin" && (
                      <label className="mt-2 flex cursor-pointer items-center gap-2 select-none">
                        <input type="checkbox" name="checkout_junto" value="1" className="h-4 w-4 rounded border-pine-300" />
                        <span><strong>Fazer check-out junto</strong> — liberar a acomodação após registrar este pagamento</span>
                      </label>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-pine-100 pt-4 sm:col-span-2">
                  <p className="text-[10px] text-pine-600/70">Registro auditado em <strong>Auditoria</strong> com data, hora e usuário.</p>
                  <SubmitButton label="Registrar pagamento" className="btn-brass" />
                </div>
              </form>
              {quitada && saldo <= 0.009 && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700"><CheckCircle2 size={12} /> Esta reserva está quitada. Registrar outro valor só se houver diferença a cobrir.</p>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
