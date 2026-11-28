import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData, fmtDataHora, hojeISO } from "@/lib/utils";
import PrintButton from "@/components/PrintButton";
import { ArrowLeft, BedDouble, Mail, MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export default async function ReciboPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();
  const supabase = await supabaseServer();

  const [{ data: r }, { data: consumo }, { data: estab }, { data: ultimaBaixa }] = await Promise.all([
    supabase
      .from("reservas")
      .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, observacoes, created_at, acomodacoes(nome), clientes(nome, cpf, telefone, celular, email), formas_pagamento(nome)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("consumo").select("descricao, quantidade, valor_unitario, total").eq("reserva_id", id).order("created_at"),
    supabase.from("estabelecimento").select("*").limit(1).maybeSingle(),
    supabase.from("logs").select("created_at").eq("acao", "pagamento").ilike("descricao", `Reserva #${id}: pagamento%`).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!r) notFound();

  const res: any = r;
  const est: any = estab ?? {};
  const diarias = Number(res.diarias) || 0;
  const diariaUnit = diarias > 0 ? Number(res.valor_total) / diarias : 0;
  const consumoTotal = (consumo || []).reduce((s: number, x: any) => s + Number(x.total), 0);
  const totalGeral = Number(res.valor_total) + consumoTotal;
  const pago = Number(res.valor_pago);
  const saldo = totalGeral - pago;
  const quitada = saldo <= 0.009;

  const padId = String(res.id).padStart(5, "0");
  const estNome = est.razao_social || "Pousada do Sossego";
  const textoWpp =
    `*Recibo de hospedagem — ${estNome}*\n` +
    `Nº ${padId} · ${fmtData(res.checkin)} → ${fmtData(res.checkout)} (${diarias} diária(s))\n` +
    `Hóspede: ${res.clientes?.nome ?? "Cliente avulso"}\n` +
    `Acomodação: ${res.acomodacoes?.nome ?? "—"}\n` +
    `Total: ${fmtMoeda(totalGeral)} · Pago: ${fmtMoeda(pago)}\n` +
    (quitada ? "Status: QUITADA. Muito obrigado!" : `Saldo a pagar: ${fmtMoeda(saldo)}`);
  const textoEmail = textoWpp.replace(/\*/g, "");
  const mailtoHref = `mailto:${res.clientes?.email ?? ""}?subject=${encodeURIComponent(`Recibo de hospedagem nº ${padId} — ${estNome}`)}&body=${encodeURIComponent(textoEmail)}`;
  const waReciboUrl = whatsappLink(res.clientes?.celular || res.clientes?.telefone, textoWpp);

  return (
    <div className="min-h-screen bg-[#EDEAE1] py-6 print:bg-white print:py-0">
      {/* Barra de ações (não imprime) */}
      <div className="mx-auto mb-4 flex max-w-[820px] flex-wrap items-center justify-between gap-2 px-4 print:hidden">
        <Link href="/reservas" className="btn-ghost"><ArrowLeft size={16} /> Voltar às reservas</Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-widest text-pine-600/70">Documento para o hóspede</span>
          {res.clientes?.email && (
            <a className="btn-ghost !px-3 !py-1.5 text-xs" href={mailtoHref} title={`Enviar para ${res.clientes.email}`}><Mail size={15} /> Enviar por e-mail</a>
          )}
          {waReciboUrl && (
            <a className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700" href={waReciboUrl} target="_blank" rel="noreferrer" title="Enviar resumo do recibo pelo WhatsApp"><MessageCircle size={15} /> WhatsApp</a>
          )}
          <PrintButton />
        </div>
      </div>

      {/* Folha do recibo */}
      <div className="mx-auto max-w-[820px] bg-white p-8 shadow-card print:max-w-none print:p-0 print:shadow-none sm:p-10">
        {/* Cabeçalho do estabelecimento */}
        <div className="flex items-start justify-between gap-6 border-b-2 border-pine-800 pb-5">
          <div className="flex items-center gap-3">
            {est.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={est.logo_url} alt="Logo do estabelecimento" className="h-16 w-16 rounded-xl border border-pine-100 object-contain p-1" />
            ) : (
              <svg viewBox="0 0 100 100" className="h-16 w-16">
                <rect width="100" height="100" rx="20" fill="#16342B" />
                <path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="50" cy="70" r="4.5" fill="#FAF8F3" />
              </svg>
            )}
            <div>
              <p className="font-display text-xl font-bold leading-tight text-pine-950">{est.razao_social || "Pousada do Sossego"}</p>
              {est.cnpj && <p className="text-xs text-pine-700">CNPJ {est.cnpj}</p>}
              <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-pine-600">
                {est.telefone && <span>Tel {est.telefone}</span>}
                {est.celular && <span>Cel {est.celular}</span>}
                {est.email && <span>{est.email}</span>}
                {est.website && <span>{est.website}</span>}
              </p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-display text-[11px] font-semibold uppercase tracking-[.25em] text-brass-600">Recibo de</p>
            <p className="font-display text-2xl font-bold uppercase tracking-wide text-pine-950">Hospedagem</p>
            <p className="mt-1 text-sm font-semibold text-pine-800">Nº {String(res.id).padStart(5, "0")}</p>
            <p className="text-[10px] text-pine-600/70">Emitido em {new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
          </div>
        </div>

        {/* Hóspede */}
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-pine-100 bg-cream p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-pine-600/70">Hóspede</p>
            <p className="mt-1 font-display text-lg font-semibold text-pine-950">{res.clientes?.nome ?? "Cliente avulso"}</p>
            <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-pine-700">
              {res.clientes?.cpf && <span>CPF {res.clientes.cpf}</span>}
              {(res.clientes?.celular || res.clientes?.telefone) && <span>{res.clientes.celular || res.clientes.telefone}</span>}
              {res.clientes?.email && <span>{res.clientes.email}</span>}
            </p>
          </div>
          <div className="rounded-xl border border-pine-100 bg-cream p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-pine-600/70">Estadia</p>
            <p className="mt-1 font-display text-base font-semibold text-pine-950">
              {fmtData(res.checkin)} → {fmtData(res.checkout)}
              <span className="ml-2 text-xs font-medium text-pine-700">({diarias} {diarias === 1 ? "diária" : "diárias"})</span>
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-pine-700"><BedDouble size={12} /> {res.acomodacoes?.nome ?? "Acomodação"}</p>
            <p className="mt-0.5 text-[10px] text-pine-600/70">Reserva criada em {fmtDataHora(res.created_at)}</p>
          </div>
        </div>

        {/* Itens */}
        <table className="mt-5 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-pine-800 text-left">
              <th className="py-2 text-[10px] font-semibold uppercase tracking-[.25em] text-pine-700">Descrição</th>
              <th className="py-2 text-right text-[10px] font-semibold uppercase tracking-[.25em] text-pine-700">Qtd</th>
              <th className="py-2 text-right text-[10px] font-semibold uppercase tracking-[.25em] text-pine-700">Unitário</th>
              <th className="py-2 text-right text-[10px] font-semibold uppercase tracking-[.25em] text-pine-700">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pine-100">
            <tr>
              <td className="py-2.5">Diárias de hospedagem<br /><span className="text-[11px] text-pine-600/70">{fmtData(res.checkin)} a {fmtData(res.checkout)} · {res.acomodacoes?.nome}</span></td>
              <td className="py-2.5 text-right">{diarias}</td>
              <td className="py-2.5 text-right">{fmtMoeda(diariaUnit)}</td>
              <td className="py-2.5 text-right font-semibold">{fmtMoeda(res.valor_total)}</td>
            </tr>
            {(consumo || []).map((c: any, i: number) => (
              <tr key={i}>
                <td className="py-2.5">Consumo — frigobar/bar<br /><span className="text-[11px] text-pine-600/70">{c.descricao}</span></td>
                <td className="py-2.5 text-right">{Number(c.quantidade)}</td>
                <td className="py-2.5 text-right">{fmtMoeda(c.valor_unitario)}</td>
                <td className="py-2.5 text-right">{fmtMoeda(c.total)}</td>
              </tr>
            ))}
            {(consumo || []).length === 0 && (
              <tr><td colSpan={4} className="py-2.5 text-[11px] italic text-pine-600/60">Sem consumo de frigobar/bar nesta estadia.</td></tr>
            )}
          </tbody>
        </table>

        {/* Totais */}
        <div className="mt-5 flex flex-col items-end gap-1 border-t border-pine-100 pt-4 text-sm">
          {consumoTotal > 0 && (
            <div className="flex w-64 items-center justify-between"><span className="text-pine-700">Subtotal consumo</span><span>{fmtMoeda(consumoTotal)}</span></div>
          )}
          <div className="flex w-64 items-center justify-between font-display text-lg font-bold text-pine-950"><span>TOTAL</span><span>{fmtMoeda(totalGeral)}</span></div>
          <div className="flex w-64 items-center justify-between"><span className="text-pine-700">Valor pago</span><span>− {fmtMoeda(pago)}</span></div>
          <div className={`flex w-64 items-center justify-between border-t border-pine-100 pt-1 font-semibold ${quitada ? "text-emerald-700" : "text-red-700"}`}>
            <span>{quitada ? "QUITADA" : "SALDO A PAGAR"}</span>
            <span>{fmtMoeda(Math.max(0, saldo))}</span>
          </div>
          {res.formas_pagamento?.nome && <p className="mt-1 text-[11px] text-pine-600/80">Forma de pagamento: {res.formas_pagamento.nome}</p>}
          {(ultimaBaixa as any)?.created_at && (
            <p className="mt-0.5 text-[10px] text-pine-600/70">{quitada ? "Quitada em" : "Última baixa em"} {fmtDataHora((ultimaBaixa as any).created_at)}</p>
          )}
        </div>

        {res.status === "cancelada" && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-center text-xs font-bold uppercase tracking-widest text-red-700">Reserva cancelada — documento sem validade de cobrança</p>
        )}
        {res.observacoes && (
          <div className="mt-4">
            <p className="text-[10px] font-semibold uppercase tracking-[.25em] text-pine-600/70">Observações</p>
            <p className="mt-1 text-xs text-pine-800">{res.observacoes}</p>
          </div>
        )}

        {/* Assinatura do hóspede */}
        <div className="mt-12 grid gap-8 sm:grid-cols-2">
          <div className="border-t border-pine-800 pt-1 text-center text-[11px] text-pine-700">Assinatura do hóspede</div>
          <div className="border-t border-pine-800 pt-1 text-center text-[11px] text-pine-700">Pousada do Sossego — recebido por</div>
        </div>

        {/* Rodapé */}
        <div className="mt-10 text-center">
          <div className="mx-auto w-56 border-t border-pine-800 pt-1 text-[11px] text-pine-700">{est.razao_social || "Pousada do Sossego"}</div>
          <p className="mt-4 text-[10px] text-pine-600/60">Documento emitido por sistema interno de gestão · {new Date().getFullYear()} · Não substitui nota fiscal nem recibo oficial.</p>
        </div>
      </div>
    </div>
  );
}
