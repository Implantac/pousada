import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData, hojeISO } from "@/lib/utils";
import { BedDouble, CalendarDays, MessageCircle, Lock } from "lucide-react";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Fechamento — Pousada do Sossego" };

const wa = (fone: string | null | undefined, msg: string) => {
  if (!fone) return null;
  return `https://wa.me/55${String(fone).replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`;
};

export default async function FechamentoPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return notFound();

  const num = Number(id);
  if (!Number.isFinite(num)) notFound();
  const { data: f, error } = await supabase.from("fechamentos").select("id, data, user_id, snapshot, created_at").eq("id", num).maybeSingle();
  if (error || !f) notFound();
  const s: any = (f as any).snapshot ?? {};

  const { data: est } = await supabase.from("estabelecimento").select("razao_social, cnpj, telefone, celular, logo_url").limit(1).maybeSingle();
  const fone = (est as any)?.celular || (est as any)?.telefone;

  const { data: perfil } = (f as any).user_id
    ? await supabase.from("perfis").select("nome").eq("id", (f as any).user_id).maybeSingle()
    : { data: null };

  const co = s.checkouts ?? {};
  const desp = s.despesas ?? {};
  const wppMsg = [
    `🌙 Fechamento do dia ${fmtData(f.data)} — ${(est as any)?.razao_social ?? "Pousada do Sossego"}`,
    `Check-outs: ${co.qtd ?? 0} (${co.diarias ?? 0} diárias)`,
    `Faturado: ${fmtMoeda(co.faturado)} · Recebido: ${fmtMoeda((co.recebido ?? 0) + (s.consumos?.total ?? 0))} · A receber: ${fmtMoeda(co.a_receber)}`,
    `Consumos: ${fmtMoeda(s.consumos?.total)} · Despesas do dia: ${fmtMoeda(desp.total)}`,
    `Resultado do dia: ${fmtMoeda(s.resultado_dia)}`,
    co.a_receber > 0 ? `⚠️ Pendência: ${fmtMoeda(co.a_receber)} a receber` : "✅ Sem saldo pendente",
    `Fechado por ${s.fechado_por ?? (perfil as any)?.nome ?? "recepção"} às ${new Date(s.fechado_em ?? (f as any).created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}`,
  ].join("\n");
  const waLink = wa(fone, wppMsg);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 print:py-0">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link href="/financeiro" className="text-xs font-semibold text-pine-700 hover:underline">← Financeiro</Link>
        <div className="flex items-center gap-2">
          <PrintButton className="btn-ghost inline-flex items-center gap-1.5 !px-3 !py-1.5 text-xs" />
        </div>
      </div>

      <article className="card p-6 print:border-none print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b border-pine-100 pb-4">
          <div className="flex items-center gap-3">
            {(est as any)?.logo_url && <img src={(est as any).logo_url} alt="Logo" className="h-14 w-14 rounded-xl object-contain" />}
            <div>
              <p className="font-display text-lg font-semibold text-pine-950">{(est as any)?.razao_social ?? "Pousada do Sossego"}</p>
              <p className="text-[11px] text-pine-600">{(est as any)?.cnpj ? `${(est as any).cnpj} · ` : ""}Fechamento operacional do dia {fmtData(f.data)}</p>
            </div>
          </div>
          <div className="rounded-xl bg-pine-800 px-3 py-2 text-right text-cream">
            <p className="text-[9px] uppercase tracking-widest text-brass-400">Fechamento</p>
            <p className="font-display text-lg font-bold">#{String(f.id).padStart(4, "0")}</p>
          </div>
        </header>

        <div className="mt-4 grid grid-cols-2 gap-3 text-center md:grid-cols-4">
          {[
            ["Check-outs", String(co.qtd ?? 0)],
            ["Diárias", String(co.diarias ?? 0)],
            ["Limpeza pendente", s.limpeza_pendente === null ? "—" : String(s.limpeza_pendente)],
            ["Fechado por", s.fechado_por ?? (perfil as any)?.nome ?? "—"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-cream px-3 py-2">
              <p className="text-[9px] uppercase tracking-widest text-pine-600">{k}</p>
              <p className="mt-0.5 truncate font-semibold text-pine-950" title={v}>{v}</p>
            </div>
          ))}
        </div>

        <section className="mt-5">
          <h2 className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.25em] text-pine-700"><CalendarDays size={12} /> Receita do dia</h2>
          <div className="mt-2 flex items-center justify-between border-b border-pine-100 py-1.5 text-sm"><span>Hospedagem faturada (check-out no dia)</span><strong>{fmtMoeda(co.faturado)}</strong></div>
          <div className="flex items-center justify-between border-b border-pine-100 py-1.5 text-sm"><span>Consumos (frigobar/bar)</span><strong>{fmtMoeda(s.consumos?.total)}</strong></div>
          <div className="flex items-center justify-between py-1.5 text-sm font-semibold text-emerald-800"><span>Receita total</span><strong>{fmtMoeda(s.receita_dia)}</strong></div>
        </section>

        {Array.isArray(co.itens) && co.itens.length > 0 && (
          <section className="mt-5">
            <h2 className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.25em] text-pine-700"><BedDouble size={12} /> Reservas encerradas</h2>
            <table className="mt-2 w-full text-xs">
              <thead><tr className="text-left text-pine-600"><th className="py-1">#</th><th>Acomodação</th><th className="text-right">Total</th><th className="text-right">Recebido</th></tr></thead>
              <tbody>
                {co.itens.map((r: any) => (
                  <tr key={r.id} className="border-t border-pine-100"><td className="py-1">#{r.id}</td><td>{r.acomodacao}</td><td className="text-right">{fmtMoeda(r.total)}</td><td className="text-right">{fmtMoeda(r.pago)}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-pine-100 p-3">
            <p className="text-[9px] uppercase tracking-widest text-pine-600">Recebido</p>
            <p className="font-display text-xl font-bold text-emerald-800">{fmtMoeda((co.recebido ?? 0) + (s.consumos?.total ?? 0))}</p>
            <p className="mt-0.5 text-[10px] text-pine-600">A receber neste fechamento: {fmtMoeda(co.a_receber)}</p>
          </div>
          <div className="rounded-xl border border-pine-100 p-3">
            <p className="text-[9px] uppercase tracking-widest text-pine-600">Despesas do dia</p>
            <p className="font-display text-xl font-bold text-red-800">{fmtMoeda(desp.total)}</p>
            <ul className="mt-1 space-y-0.5 text-[10px] text-pine-700">
              {(desp.itens ?? []).slice(0, 4).map((d: any, i: number) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{d.categoria} — {d.descricao}</span><span>{fmtMoeda(d.valor)}</span></li>)}
              {(desp.itens ?? []).length > 4 && <li className="text-pine-500">+{(desp.itens).length - 4} despesa(s)</li>}
              {(desp.itens ?? []).length === 0 && <li className="text-pine-500">Nenhuma despesa lançada.</li>}
            </ul>
          </div>
        </section>

        <div className="mt-5 border-t border-pine-100 pt-4">
          <div className="flex items-center justify-between"><span className="font-semibold text-pine-950">Resultado do dia</span><span className={`font-display text-2xl font-bold ${Number(s.resultado_dia ?? 0) >= 0 ? "text-emerald-800" : "text-red-800"}`}>{fmtMoeda(s.resultado_dia)}</span></div>
          <p className="mt-1 flex items-center gap-1.5 text-[9px] text-pine-500"><Lock size={9} /> Documento imutável gerado em {new Date(s.fechado_em ?? (f as any).created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · snapshot #{f.id}</p>
        </div>

        {waLink && (
          <div className="mt-5 print:hidden">
            <a href={waLink} target="_blank" rel="noreferrer" className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700">
              <MessageCircle size={18} /> Enviar resumo ao dono no WhatsApp
            </a>
          </div>
        )}
      </article>
    </main>
  );
}
