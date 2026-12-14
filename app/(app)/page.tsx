import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData, hojeISO } from "@/lib/utils";
import { PageHeader, StatCard, StatusBadge, EmptyState } from "@/components/ui";
import { ReceitaDiariaChart } from "@/components/charts-lazy";
import { setReservaStatus } from "./actions";
import ConfirmCheckoutButton from "@/components/ConfirmCheckoutButton";
import { whatsappLink, msgConfirmacaoReserva, msgLembreteCheckout } from "@/lib/whatsapp";
import { BedDouble, ArrowRightToLine, ArrowLeftToLine, DoorOpen, Percent, Plus, Banknote, Gauge, TrendingUp, CalendarRange, ChevronRight, AlertTriangle, CheckCircle2, Sparkles, MessageCircle, Target, ArrowUpRight, ArrowDownRight } from "lucide-react";

export const dynamic = "force-dynamic";

function WaLink({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noreferrer" title="Enviar WhatsApp" aria-label="Enviar WhatsApp"
       className="rounded-lg border border-emerald-200 p-1.5 text-emerald-600 transition hover:bg-emerald-50">
      <MessageCircle size={14} />
    </a>
  );
}

export default async function DashboardPage() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: perfilDash } = user
    ? await supabase.from("perfis").select("nome").eq("id", user.id).maybeSingle()
    : { data: null };
  const primeiroNome = String((perfilDash as any)?.nome || user?.email?.split("@")[0] || "equipe").split(" ")[0];
  const horaSP = Number(new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }));
  const saudacao = horaSP < 12 ? "Bom dia" : horaSP < 18 ? "Boa tarde" : "Boa noite";
  const hoje = hojeISO();
  const [yy, mm] = hoje.split("-").map(Number);
  const mesInicio = `${yy}-${String(mm).padStart(2, "0")}-01`;
  const nextM = new Date(yy, mm, 1);
  const nextMes = `${nextM.getFullYear()}-${String(nextM.getMonth() + 1).padStart(2, "0")}-01`;
  const prevM = new Date(yy, mm - 2, 1);
  const prevMes = `${prevM.getFullYear()}-${String(prevM.getMonth() + 1).padStart(2, "0")}-01`;
  const diasDecorridos = Number(hoje.slice(8, 10));

  const [{ count: totalAcom }, { data: emCasa }, { data: checkins }, { data: checkouts }, { data: ultimas }, { data: revenueRows }, { data: mesRows }, { data: prevRows }, { data: proximas7 }, { data: previstas30 }, { data: indisponiveis }] =
    await Promise.all([
      supabase.from("acomodacoes").select("*", { count: "exact", head: true }).eq("ativo", true),
      supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome, celular, telefone)").eq("status", "checkin"),
      supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome, celular, telefone), valor_total, diarias, checkout, precheckin_token").eq("status", "reservada").eq("checkin", hoje),
      supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome, celular, telefone), valor_total, valor_pago").eq("status", "checkin").eq("checkout", hoje),
      supabase.from("reservas").select("id, checkin, checkout, valor_total, status, acomodacoes(nome), clientes(nome)")
        .order("created_at", { ascending: false }).limit(6),
      supabase.from("reservas").select("checkout, valor_pago").eq("status", "checkout")
        .gte("checkout", new Date(Date.now() - 13 * 864e5).toLocaleDateString("sv-SE")),
      supabase.from("reservas").select("valor_total, valor_pago, diarias").eq("status", "checkout")
        .gte("checkout", mesInicio).lt("checkout", nextMes),
      supabase.from("reservas").select("valor_pago").eq("status", "checkout")
        .gte("checkout", prevMes).lt("checkout", mesInicio),
      supabase.from("reservas").select("id, checkin, checkout, valor_pago, valor_total, diarias, precheckin_token, acomodacoes(nome), clientes(nome, celular, telefone)")
        .eq("status", "reservada").gt("checkin", hoje).lte("checkin", new Date(Date.now() + 7 * 864e5).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }))
        .order("checkin", { ascending: true }).limit(8),
      supabase.from("reservas").select("diarias, valor_total")
        .in("status", ["reservada", "checkin"]).gte("checkin", hoje)
        .lte("checkin", new Date(Date.now() + 30 * 864e5).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })),
      supabase.from("acomodacoes").select("id, nome, situacao").eq("ativo", true).neq("situacao", "disponivel"),
    ]);

  const saidaIds = (checkouts || []).map((s: any) => s.id);
  const consumoSaidas = new Map<number, number>();
  if (saidaIds.length) {
    const { data: cons } = await supabase.from("consumo").select("reserva_id, total").in("reserva_id", saidaIds);
    for (const x of (cons || []) as any[]) {
      consumoSaidas.set(x.reserva_id, (consumoSaidas.get(x.reserva_id) || 0) + Number(x.total));
    }
  }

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

  // Metas do mês + pace vs mesmo período do mês anterior (competência check-out)
  const diasNoMes = new Date(yy, mm, 0).getDate();
  const diasNoMesAnterior = new Date(yy, mm - 1, 0).getDate();
  const prevSameEndISO = new Date(yy, mm - 1, Math.min(diasDecorridos, diasNoMesAnterior)).toLocaleDateString("sv-SE");
  const [{ data: prevSameRows }, metasRes] = await Promise.all([
    supabase.from("reservas").select("valor_pago, diarias").eq("status", "checkout").gte("checkout", prevMes).lte("checkout", prevSameEndISO),
    supabase.from("estabelecimento").select("meta_receita_mes, meta_diarias_mes").limit(1).maybeSingle(),
  ]);
  const metasOk = !metasRes.error;
  const metaReceita = metasOk ? Number((metasRes.data as any)?.meta_receita_mes ?? 0) : 0;
  const metaDiarias = metasOk ? Number((metasRes.data as any)?.meta_diarias_mes ?? 0) : 0;
  const receitaPrevSame = ((prevSameRows || []) as any[]).reduce((sum: number, r: any) => sum + Number(r.valor_pago), 0);
  const diariasPrevSame = ((prevSameRows || []) as any[]).reduce((sum: number, r: any) => sum + Number(r.diarias), 0);
  const paceReceita = receitaPrevSame > 0 ? Math.round(((receitaMes - receitaPrevSame) / receitaPrevSame) * 100) : null;
  const paceDiarias = diariasPrevSame > 0 ? Math.round(((totDiariasMes - diariasPrevSame) / diariasPrevSame) * 100) : null;
  const projecaoReceita = diasDecorridos > 0 ? (receitaMes * diasNoMes) / diasDecorridos : receitaMes;
  const projecaoDiarias = diasDecorridos > 0 ? (totDiariasMes * diasNoMes) / diasDecorridos : totDiariasMes;
  const pctMetaReceita = metaReceita > 0 ? Math.min(100, (receitaMes / metaReceita) * 100) : null;
  const pctMetaDiarias = metaDiarias > 0 ? Math.min(100, (totDiariasMes / metaDiarias) * 100) : null;
  const faltaReceita = metaReceita > 0 ? Math.max(0, metaReceita - receitaMes) : null;

  // previsão de receita (próximos 30 dias)
  const receitaPrevista30 = (previstas30 || []).reduce((s: number, r: any) => s + Number(r.valor_total), 0);
  const diariasPrevistas30 = (previstas30 || []).reduce((s: number, r: any) => s + Number(r.diarias), 0);
  const ocupPrevista30 = totalAcom ? Math.min(100, Math.round((diariasPrevistas30 / (totalAcom * 30)) * 100)) : 0;

  // central de alertas inteligentes
  const saidasComSaldo = (checkouts || []).filter((r: any) => Number(r.valor_total) + (consumoSaidas.get(r.id) || 0) - Number(r.valor_pago) > 0.009);
  const chegadasSemEntrada = (proximas7 || []).filter((r: any) => Number(r.valor_pago) <= 0.009);
  const indisponiveisList = ((indisponiveis || []) as any[]) ?? [];
  const alertas: { tom: "red" | "amber"; texto: string; href: string }[] = [];
  if (saidasComSaldo.length > 0) alertas.push({ tom: "red", texto: `${saidasComSaldo.length} saída(s) hoje com saldo pendente`, href: "/reservas?status=checkin" });
  if (indisponiveisList.length > 0) alertas.push({ tom: "amber", texto: `${indisponiveisList.length} acomodação(ões) em limpeza/manutenção: ${indisponiveisList.map((a) => a.nome).slice(0, 3).join(", ")}${indisponiveisList.length > 3 ? "…" : ""}`, href: "/acomodacoes" });
  if (chegadasSemEntrada.length > 0) alertas.push({ tom: "amber", texto: `${chegadasSemEntrada.length} chegada(s) nos próximos 7 dias sem nenhuma entrada (valor pago = 0)`, href: "/reservas?status=reservada" });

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

  // WhatsApp 1 clique — fila do dia (mesmos templates da tela Reservas)
  const base = "https://pousada-sossego.vercel.app";
  const waChegada = (r: any) => {
    const cli = r.clientes ?? {};
    const nome = (cli.nome ?? "hóspede").split(" ")[0];
    const preCheckinUrl = r.precheckin_token ? `${base}/pre-checkin/${r.precheckin_token}` : null;
    return whatsappLink(cli.celular || cli.telefone, msgConfirmacaoReserva({ nome, id: r.id, checkin: fmtData(r.checkin ?? hoje), checkout: fmtData(r.checkout), diarias: Number(r.diarias) || 0, acomodacao: r.acomodacoes?.nome, total: fmtMoeda(r.valor_total), preCheckinUrl }));
  };
  const waSaida = (r: any) => {
    const nome = (r.clientes?.nome ?? "hóspede").split(" ")[0];
    return whatsappLink(r.clientes?.celular || r.clientes?.telefone, msgLembreteCheckout({ nome, checkout: fmtData(r.checkout) }));
  };
  return (
    <>
      <PageHeader
        title="Painel"
        subtitle={`${saudacao}, ${primeiroNome} — visão geral da operação de hoje`}
        actions={<Link href="/reservas/nova" className="btn-brass"><Plus size={16} /> Nova reserva</Link>}
      />

      {alertas.length > 0 ? (
        <div className="mb-4 flex flex-col gap-2">
          {alertas.map((a, i) => (
            <Link
              key={i}
              href={a.href}
              className={`group flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                a.tom === "red"
                  ? "border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
                  : "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              <AlertTriangle size={16} className={a.tom === "red" ? "text-red-500" : "text-amber-500"} />
              <span className="flex-1">{a.texto}</span>
              <ChevronRight size={14} className="transition group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      ) : (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 size={16} className="text-emerald-600" />
          Operação em ordem — nenhuma pendência para hoje.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6 lg:gap-4">
        <StatCard label="Hospedados" value={emCasa?.length ?? 0} hint="acomodações ocupadas" icon={<BedDouble size={18} />} />
        <StatCard label="Ocupação" value={`${ocupacao}%`} hint={`${totalAcom ?? 0} acomodações ativas`} icon={<Percent size={18} />} />
        <StatCard label="Check-ins hoje" value={checkins?.length ?? 0} hint={fmtData(hoje)} icon={<ArrowRightToLine size={18} />} />
        <StatCard label="Check-outs hoje" value={checkouts?.length ?? 0} hint={fmtData(hoje)} icon={<ArrowLeftToLine size={18} />} />
        <StatCard label="Receita hoje" value={<span className="text-xl">{fmtMoeda(receitaHoje)}</span>} hint="pagamentos finalizados" icon={<DoorOpen size={18} />} />
        <StatCard label="Receita 14d" value={<span className="text-xl">{fmtMoeda(receita14)}</span>} hint="últimos 14 dias" icon={<BedDouble size={18} />} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 lg:gap-4">
        <StatCard label="Diária média (ADR · mês)" value={<span className="text-xl">{fmtMoeda(adr)}</span>} hint={`${totDiariasMes} diária(s) · ${fmtMoeda(totVendidoMes)} vendidos`} icon={<Banknote size={18} />} />
        <StatCard label="RevPAR (mês)" value={<span className="text-xl">{fmtMoeda(revpar)}</span>} hint={`${totalAcom ?? 0} acomodações × ${diasDecorridos} dia(s)`} icon={<Gauge size={18} />} />
        <StatCard
          label="Previsão 30 dias"
          value={<span className="text-xl">{fmtMoeda(receitaPrevista30)}</span>}
          hint={`${diariasPrevistas30} diária(s) · ocupação prevista ${ocupPrevista30}%`}
          icon={<Sparkles size={18} />}
        />
        <StatCard
          label="Receita no mês"
          value={<span className="text-xl">{fmtMoeda(receitaMes)}</span>}
          hint={deltaMes === null ? "sem base de comparação no mês anterior" : `${deltaMes >= 0 ? "▲ +" : "▼ −"}${Math.abs(deltaMes)}% vs mês anterior`}
          icon={<TrendingUp size={18} />}
        />
      </div>

      {/* Metas & pickup do mês */}
      <section className="mt-4 card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pine-100 px-5 py-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950"><Target size={17} className="text-brass-500" /> Metas &amp; pickup do mês</h2>
            <p className="text-[10px] text-pine-600/80">Competência check-out · dia {diasDecorridos} de {diasNoMes} · ritmo comparado ao mesmo período de {new Date(yy, mm - 2, 1).toLocaleDateString("pt-BR", { month: "long" })}</p>
          </div>
          {metasOk ? (
            <Link href="/configuracoes" className="text-[11px] font-semibold text-pine-700 hover:underline">Editar metas →</Link>
          ) : (
            <span className="text-[10px] text-amber-800">Rode <code>0011_metas.sql</code> para ativar metas</span>
          )}
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-pine-600">Receita do mês {metaReceita > 0 ? `· meta ${fmtMoeda(metaReceita)}` : "· sem meta"}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-pine-950">{fmtMoeda(receitaMes)}</p>
            {pctMetaReceita !== null && (
              <>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-pine-100"><div className="h-full rounded-full bg-gradient-to-r from-brass-500 to-pine-700 transition-all" style={{ width: `${pctMetaReceita}%` }} /></div>
                <p className="mt-1 text-[10px] text-pine-600"><strong>{pctMetaReceita.toFixed(0)}%</strong> da meta{faltaReceita !== null && faltaReceita > 0 ? ` · faltam ${fmtMoeda(faltaReceita)}` : " · meta atingida 🎉"}</p>
              </>
            )}
            <p className="mt-1.5 text-[10px] text-pine-600">Projeção de fechamento: <strong>{fmtMoeda(projecaoReceita)}</strong> no ritmo atual</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-pine-600">Diárias vendidas {metaDiarias > 0 ? `· meta ${metaDiarias}` : "· sem meta"}</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-pine-950">{totDiariasMes}{metaDiarias > 0 && <span className="text-base font-semibold text-pine-500"> / {metaDiarias}</span>}</p>
            {pctMetaDiarias !== null && (
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-pine-100"><div className="h-full rounded-full bg-gradient-to-r from-brass-500 to-pine-700 transition-all" style={{ width: `${pctMetaDiarias}%` }} /></div>
            )}
            <p className="mt-1.5 text-[10px] text-pine-600">Projeção: <strong>{Math.round(projecaoDiarias)} diária(s)</strong> no ritmo atual · {totalAcom ?? 0} acomodações</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-pine-600">Pickup — ritmo vs mês anterior</p>
            <div className="mt-1 space-y-1.5 text-[11px]">
              <p className="flex items-center justify-between gap-2">
                <span className="text-pine-700">Receita (mesmo período)</span>
                <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${paceReceita === null ? "text-pine-500" : paceReceita >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {paceReceita === null ? "sem base" : <>{paceReceita >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{paceReceita >= 0 ? "+" : "−"}{Math.abs(paceReceita)}%</>}
                  <span className="font-normal text-pine-500">· {fmtMoeda(receitaPrevSame)} no mês ant.</span>
                </span>
              </p>
              <p className="flex items-center justify-between gap-2">
                <span className="text-pine-700">Diárias (mesmo período)</span>
                <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${paceDiarias === null ? "text-pine-500" : paceDiarias >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {paceDiarias === null ? "sem base" : <>{paceDiarias >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{paceDiarias >= 0 ? "+" : "−"}{Math.abs(paceDiarias)}%</>}
                  <span className="font-normal text-pine-500">· {diariasPrevSame} no mês ant.</span>
                </span>
              </p>
              {deltaMes !== null && <p className="border-t border-pine-100 pt-1.5 text-[10px] text-pine-600/80">vs mês anterior fechado: <strong>{deltaMes >= 0 ? "+" : "−"}{Math.abs(deltaMes)}%</strong> na receita ({fmtMoeda(receitaMesAnterior)})</p>}
            </div>
          </div>
        </div>
      </section>

      {/* Operação de hoje: agir sem sair do painel */}
      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-pine-950">Operação de hoje</h2>
          <Link href="/mapa" className="inline-flex items-center gap-1 text-xs font-semibold text-pine-700 transition hover:text-pine-900">Ver mapa completo <ChevronRight size={14} /></Link>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Chegadas */}
          <div className="card p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-pine-700">
              <ArrowRightToLine size={15} className="text-emerald-600" /> Chegadas hoje
              <span className="badge bg-emerald-100 text-emerald-800">{checkins?.length ?? 0}</span>
            </h3>
            <ul className="mt-2 divide-y divide-pine-100">
              {(checkins || []).map((r: any) => {
                const wa = waChegada(r);
                return (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-pine-900">{r.clientes?.nome ?? "Cliente avulso"}</p>
                      <p className="text-[10px] text-pine-600/70">{r.acomodacoes?.nome}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <WaLink href={wa} />
                      <form action={setReservaStatus}>
                        <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkin" />
                        <button title="Confirmar check-in" className="rounded-lg border border-emerald-200 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 transition hover:bg-emerald-50">Check-in</button>
                      </form>
                    </div>
                  </li>
                );
              })}
              {(!checkins || checkins.length === 0) && <li className="py-3 text-center text-[11px] text-pine-600/60">Nenhuma chegada pendente.</li>}
            </ul>
          </div>
          {/* Saídas */}
          <div className="card p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-pine-700">
              <ArrowLeftToLine size={15} className="text-sky-600" /> Saídas hoje
              <span className="badge bg-sky-100 text-sky-800">{checkouts?.length ?? 0}</span>
            </h3>
            <ul className="mt-2 divide-y divide-pine-100">
              {(checkouts || []).map((r: any) => {
                const saldo = Number(r.valor_total) + (consumoSaidas.get(r.id) || 0) - Number(r.valor_pago);
                return (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-pine-900">{r.clientes?.nome ?? "Cliente avulso"}</p>
                      <p className="text-[10px] text-pine-600/70">{r.acomodacoes?.nome}{saldo > 0.009 && <span className="ml-1.5 font-semibold text-red-600">saldo {fmtMoeda(saldo)}</span>}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <WaLink href={waSaida(r)} />
                      <form action={setReservaStatus}>
                        <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkout" />
                        <ConfirmCheckoutButton saldo={saldo} title="Check-out" className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide transition ${saldo > 0.009 ? "border-amber-300 text-amber-800 hover:bg-amber-50" : "border-sky-200 text-sky-700 hover:bg-sky-50"}`}>Check-out</ConfirmCheckoutButton>
                      </form>
                    </div>
                  </li>
                );
              })}
              {(!checkouts || checkouts.length === 0) && <li className="py-3 text-center text-[11px] text-pine-600/60">Nenhuma saída pendente.</li>}
            </ul>
          </div>
          {/* Próximos 7 dias */}
          <div className="card p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-pine-700">
              <CalendarRange size={15} className="text-brass-600" /> Próximos 7 dias
              <span className="badge bg-brass-400/15 text-brass-600">{proximas7?.length ?? 0} chegada(s)</span>
            </h3>
            <ul className="mt-2 divide-y divide-pine-100">
              {(proximas7 || []).map((r: any) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-pine-900">{r.clientes?.nome ?? "Cliente avulso"}</p>
                    <p className="text-[10px] text-pine-600/70">{r.acomodacoes?.nome}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <WaLink href={waChegada(r)} />
                    <span className="shrink-0 rounded-lg border border-pine-100 bg-cream px-2 py-1 text-[10px] font-semibold text-pine-800">{fmtData(r.checkin)}</span>
                  </div>
                </li>
              ))}
              {(!proximas7 || proximas7.length === 0) && <li className="py-3 text-center text-[11px] text-pine-600/60">Nenhuma chegada nos próximos 7 dias.</li>}
            </ul>
          </div>
        </div>
      </section>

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
