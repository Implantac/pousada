import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData } from "@/lib/utils";
import { PageHeader, Banner, StatusBadge, EmptyState } from "@/components/ui";
import { setReservaStatus } from "../actions";
import { Plus, ArrowRightToLine, ArrowLeftToLine, Printer, MessageCircle, Banknote, ShoppingCart, HandCoins } from "lucide-react";
import { whatsappLink, msgConfirmacaoReserva, msgLembreteCheckout, msgAgradecimento, msgCobrancaSaldo } from "@/lib/whatsapp";
import ConfirmCheckoutButton from "@/components/ConfirmCheckoutButton";
import CancelReservaButton from "@/components/CancelReservaButton";

export const dynamic = "force-dynamic";

export default async function ReservasPage(
  props: { searchParams: Promise<{ ok?: string; erro?: string; q?: string; status?: string; page?: string; saldo?: string }> }
) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const q = (searchParams.q || "").trim();
  const status = searchParams.status || "";
  const soSaldo = searchParams.saldo === "1";
  const page = Math.max(1, Number(searchParams.page) || 1);
  const pageSize = 40;
  const from = (page - 1) * pageSize;

  let query = supabase
    .from("reservas")
    .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, observacoes, precheckin_token, precheckin_em, acomodacoes(nome), clientes(nome, celular, telefone), formas_pagamento(nome)", { count: "exact" })
    .order("checkin", { ascending: false });
  if (status) query = query.eq("status", status);
  // Busca livre filtra no cliente sobre uma janela de 200; navegação paginada usa páginas de 40.
  query = q ? query.limit(200) : query.range(from, from + pageSize - 1);

  const { data: rows, error, count } = await query;
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const pageHref = (p: number) => `/reservas?${new URLSearchParams({ ...(status ? { status } : {}), page: String(p) }).toString()}`;
  let list = (rows || []) as any[];
  const ids = list.map((r) => r.id);
  const consumoPorReserva = new Map<number, number>();
  if (ids.length) {
    const { data: consumos } = await supabase.from("consumo").select("reserva_id, total").in("reserva_id", ids);
    for (const x of (consumos || []) as any[]) {
      consumoPorReserva.set(x.reserva_id, (consumoPorReserva.get(x.reserva_id) || 0) + Number(x.total));
    }
  }
  const saldoDe = (r: any) => Number(r.valor_total) + (consumoPorReserva.get(r.id) || 0) - Number(r.valor_pago);
  const wppDe = (r: any) => {
    const cli = r.clientes ?? {};
    const nome = (cli.nome ?? "hóspede").split(" ")[0];
    const tel = cli.celular || cli.telefone;
    if (r.status === "reservada") {
      const base = "https://pousada-sossego.vercel.app";
      const preCheckinUrl = r.precheckin_token ? `${base}/pre-checkin/${r.precheckin_token}` : null;
      return whatsappLink(tel, msgConfirmacaoReserva({ nome, id: r.id, checkin: fmtData(r.checkin), checkout: fmtData(r.checkout), diarias: Number(r.diarias), acomodacao: r.acomodacoes?.nome, total: fmtMoeda(r.valor_total), preCheckinUrl }));
    }
    if (r.status === "checkin") return whatsappLink(tel, msgLembreteCheckout({ nome, checkout: fmtData(r.checkout) }));
    if (r.status === "checkout") return whatsappLink(tel, msgAgradecimento({ nome }));
    return null;
  };
  const cobrancaDe = (r: any) => {
    const cli = r.clientes ?? {};
    const nome = (cli.nome ?? "hóspede").split(" ")[0];
    const tel = cli.celular || cli.telefone;
    const saldo = saldoDe(r);
    if (saldo <= 0.009) return null;
    if (r.status !== "reservada" && r.status !== "checkin") return null;
    const contexto: "check-out" | "reserva" = r.status === "checkin" ? "check-out" : "reserva";
    return whatsappLink(tel, msgCobrancaSaldo({ nome, id: r.id, saldo: fmtMoeda(saldo), contexto }));
  };
  if (soSaldo) list = list.filter((r) => saldoDe(r) > 0.009 && (r.status === "reservada" || r.status === "checkin"));
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter((r) =>
      [r.clientes?.nome, r.acomodacoes?.nome, String(r.id)].filter(Boolean).join(" ").toLowerCase().includes(needle)
    );
  }

  return (
    <>
      <PageHeader
        title="Reservas"
        subtitle="Gestão completa de reservas, check-in e check-out"
        actions={<Link href="/reservas/nova" className="btn-brass"><Plus size={16} /> Nova reserva</Link>}
      />
      <Banner searchParams={searchParams} />
      {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">Erro ao carregar: {error.message}</div>}

      <form method="get" className="card mb-4 flex flex-wrap items-center gap-2 p-3">
        <input name="q" defaultValue={q} placeholder="Buscar por hóspede, acomodação ou nº…" className="input max-w-xs flex-1" />
        <select name="status" defaultValue={status} className="input w-auto">
          <option value="">Todos os status</option>
          <option value="reservada">Reservadas</option>
          <option value="checkin">Hospedados</option>
          <option value="checkout">Finalizadas</option>
          <option value="cancelada">Canceladas</option>
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-amber-900">
          <input type="checkbox" name="saldo" value="1" defaultChecked={soSaldo} className="h-4 w-4" /> Só com saldo pendente
        </label>
        <button className="btn-primary">Filtrar</button>
        {soSaldo && <a href="/reservas" className="text-[11px] font-semibold text-pine-700 hover:underline">Limpar</a>}
      </form>

      <div className="hidden lg:block card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-pine-100/50">
              <tr>
                <th className="th">#</th><th className="th">Hóspede</th><th className="th">Acomodação</th>
                <th className="th">Período</th><th className="th">Diárias</th><th className="th">Total</th><th className="th">Pago</th>
                <th className="th">Status</th><th className="th text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {list.map((r) => (
                <tr key={r.id} className="transition hover:bg-[#F4F8F5]">
                  <td className="td font-semibold text-pine-800">#{r.id}</td>
                  <td className="td">{r.clientes?.nome ?? "Cliente avulso"}{r.precheckin_em && <span className="ml-2 badge bg-brass-400/15 text-brass-600 align-middle" title={`Pré-check-in enviado em ${new Date(r.precheckin_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`}>pré-check-in ✓</span>}</td>
                  <td className="td">{r.acomodacoes?.nome}</td>
                  <td className="td whitespace-nowrap">{fmtData(r.checkin)} → {fmtData(r.checkout)}</td>
                  <td className="td">{r.diarias}</td>
                  <td className="td">{fmtMoeda(r.valor_total)}</td>
                  <td className="td">
                    {fmtMoeda(r.valor_pago)}
                    {saldoDe(r) > 0.009 && <span className="block text-[10px] font-semibold text-red-600">falta {fmtMoeda(saldoDe(r))}</span>}
                  </td>
                  <td className="td"><StatusBadge status={r.status} /></td>
                  <td className="td">
                    <div className="flex justify-end gap-1.5">
                      {(r.status === "reservada" || r.status === "checkin") && (
                        <a
                          href={`/reservas/${r.id}/pagamento`}
                          title="Registrar pagamento (baixa parcial ou total + check-out)"
                          className="rounded-lg border border-emerald-200 p-2 text-emerald-700 transition hover:bg-emerald-50"
                        >
                          <Banknote size={16} />
                        </a>
                      )}
                      {(r.status === "reservada" || r.status === "checkin") && (
                        <a
                          href={`/frigobar?reserva=${r.id}`}
                          title="Lançar consumo nesta reserva"
                          className="rounded-lg border border-pine-100 p-2 text-pine-700 transition hover:border-brass-400/60 hover:text-pine-900"
                        >
                          <ShoppingCart size={16} />
                        </a>
                      )}
                      {r.status === "reservada" && (
                        <form action={setReservaStatus}>
                          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkin" />
                          <button title="Fazer check-in" className="rounded-lg border border-emerald-200 p-2 text-emerald-700 transition hover:bg-emerald-50"><ArrowRightToLine size={16} /></button>
                        </form>
                      )}
                      {r.status === "checkin" && (
                        <form action={setReservaStatus}>
                          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkout" />
                          <ConfirmCheckoutButton
                            saldo={saldoDe(r)}
                            title={saldoDe(r) > 0.009 ? "Check-out com saldo pendente…" : "Fazer check-out"}
                            className={`rounded-lg border p-2 transition ${saldoDe(r) > 0.009 ? "border-amber-300 text-amber-700 hover:bg-amber-50" : "border-sky-200 text-sky-700 hover:bg-sky-50"}`}
                          >
                            <ArrowLeftToLine size={16} />
                          </ConfirmCheckoutButton>
                        </form>
                      )}
                      {cobrancaDe(r) && (
                        <a
                          href={cobrancaDe(r)!}
                          target="_blank"
                          rel="noreferrer"
                          title="Cobrar saldo via WhatsApp (mensagem pronta)"
                          className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-800 transition hover:bg-amber-100"
                        >
                          <HandCoins size={16} />
                        </a>
                      )}
                      {wppDe(r) && (
                        <a
                          href={wppDe(r)!}
                          target="_blank"
                          rel="noreferrer"
                          title="Enviar WhatsApp (confirmação / lembrete / agradecimento)"
                          className="rounded-lg border border-emerald-200 p-2 text-emerald-700 transition hover:bg-emerald-50"
                        >
                          <MessageCircle size={16} />
                        </a>
                      )}
                      <a
                        href={`/recibo/${r.id}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Recibo de hospedagem (imprimir)"
                        className="rounded-lg border border-pine-100 p-2 text-pine-700 transition hover:border-brass-400/60 hover:text-pine-900"
                      >
                        <Printer size={16} />
                      </a>
                      {(r.status === "reservada" || r.status === "checkin") && (
                        <form action={setReservaStatus}>
                          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="cancelada" />
                          <CancelReservaButton valorPago={Number(r.valor_pago)} className="rounded-lg border border-red-200 p-2 text-red-600 transition hover:bg-red-50" />
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <div className="p-6"><EmptyState title="Nenhuma reserva encontrada" hint="Ajuste os filtros ou crie uma nova reserva." action={{ href: "/reservas/nova", label: "Nova reserva" }} /></div>}
        </div>
      </div>
      {/* Cards — telas pequenas */}
      <div className="grid gap-3 lg:hidden">
        {list.map((r) => (
          <div key={r.id} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-pine-600/70">Reserva #{r.id} · {fmtData(r.checkin)} → {fmtData(r.checkout)} · {r.diarias} diária(s)</p>
                <p className="mt-0.5 font-display text-base font-semibold leading-snug text-pine-950">
                  {r.clientes?.nome ?? "Cliente avulso"}
                  {r.precheckin_em && <span className="ml-2 badge bg-brass-400/15 align-middle text-brass-600">pré-check-in ✓</span>}
                </p>
                <p className="mt-0.5 text-xs text-pine-700">{r.acomodacoes?.nome}</p>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-pine-100 pt-3 text-sm">
              <div><p className="text-[10px] uppercase tracking-widest text-pine-600/60">Total</p><p className="font-semibold text-pine-950">{fmtMoeda(r.valor_total)}</p></div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-pine-600/60">Pago</p>
                <p className="font-semibold text-pine-950">{fmtMoeda(r.valor_pago)}</p>
                {saldoDe(r) > 0.009 && <p className="text-[10px] font-semibold text-red-600">falta {fmtMoeda(saldoDe(r))}</p>}
              </div>
            </div>
            <div className="mt-2 flex justify-end border-t border-pine-100 pt-2">
                <div className="flex justify-end gap-1.5">
                  {(r.status === "reservada" || r.status === "checkin") && (
                    <a
                      href={`/reservas/${r.id}/pagamento`}
                      title="Registrar pagamento (baixa parcial ou total + check-out)"
                      className="rounded-lg border border-emerald-200 p-2 text-emerald-700 transition hover:bg-emerald-50"
                    >
                      <Banknote size={16} />
                    </a>
                  )}
                  {(r.status === "reservada" || r.status === "checkin") && (
                    <a
                      href={`/frigobar?reserva=${r.id}`}
                      title="Lançar consumo nesta reserva"
                      className="rounded-lg border border-pine-100 p-2 text-pine-700 transition hover:border-brass-400/60 hover:text-pine-900"
                    >
                      <ShoppingCart size={16} />
                    </a>
                  )}
                  {r.status === "reservada" && (
                    <form action={setReservaStatus}>
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkin" />
                      <button title="Fazer check-in" className="rounded-lg border border-emerald-200 p-2 text-emerald-700 transition hover:bg-emerald-50"><ArrowRightToLine size={16} /></button>
                    </form>
                  )}
                  {r.status === "checkin" && (
                    <form action={setReservaStatus}>
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkout" />
                      <ConfirmCheckoutButton
                        saldo={saldoDe(r)}
                        title={saldoDe(r) > 0.009 ? "Check-out com saldo pendente…" : "Fazer check-out"}
                        className={`rounded-lg border p-2 transition ${saldoDe(r) > 0.009 ? "border-amber-300 text-amber-700 hover:bg-amber-50" : "border-sky-200 text-sky-700 hover:bg-sky-50"}`}
                      >
                        <ArrowLeftToLine size={16} />
                      </ConfirmCheckoutButton>
                    </form>
                  )}
                  {cobrancaDe(r) && (
                    <a
                      href={cobrancaDe(r)!}
                      target="_blank"
                      rel="noreferrer"
                      title="Cobrar saldo via WhatsApp (mensagem pronta)"
                      className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-800 transition hover:bg-amber-100"
                    >
                      <HandCoins size={16} />
                    </a>
                  )}
                  {wppDe(r) && (
                    <a
                      href={wppDe(r)!}
                      target="_blank"
                      rel="noreferrer"
                      title="Enviar WhatsApp (confirmação / lembrete / agradecimento)"
                      className="rounded-lg border border-emerald-200 p-2 text-emerald-700 transition hover:bg-emerald-50"
                    >
                      <MessageCircle size={16} />
                    </a>
                  )}
                  <a
                    href={`/recibo/${r.id}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Recibo de hospedagem (imprimir)"
                    className="rounded-lg border border-pine-100 p-2 text-pine-700 transition hover:border-brass-400/60 hover:text-pine-900"
                  >
                    <Printer size={16} />
                  </a>
                  {(r.status === "reservada" || r.status === "checkin") && (
                    <form action={setReservaStatus}>
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="cancelada" />
                      <CancelReservaButton valorPago={Number(r.valor_pago)} className="rounded-lg border border-red-200 p-2 text-red-600 transition hover:bg-red-50" />
                    </form>
                  )}
                </div>
            </div>
          </div>
        ))}
        {list.length === 0 && <div className="card p-6"><EmptyState title="Nenhuma reserva encontrada" hint="Ajuste os filtros ou crie uma nova reserva." action={{ href: "/reservas/nova", label: "Nova reserva" }} /></div>}
      </div>
      {!q && pages > 1 && (
        <div className="card mt-3 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-muted">
          <span>Página {page} de {pages} · {total} reserva(s){status ? ` · filtro: ${status}` : ""}</span>
          <div className="flex gap-2">
            {page > 1 && <a className="btn-ghost !px-3 !py-1.5 text-xs" href={pageHref(page - 1)}>← Anterior</a>}
            {page < pages && <a className="btn-ghost !px-3 !py-1.5 text-xs" href={pageHref(page + 1)}>Próxima →</a>}
          </div>
        </div>
      )}
    </>
  );
}
