import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtData, hojeISO, fmtMoeda } from "@/lib/utils";
import { PageHeader, EmptyState } from "@/components/ui";
import { ChevronLeft, ChevronRight, CalendarDays, Users, BedDouble, ArrowRightToLine, ArrowLeftToLine } from "lucide-react";
import { setReservaStatus } from "../actions";
import ConfirmCheckoutButton from "@/components/ConfirmCheckoutButton";

export const dynamic = "force-dynamic";

const isoAddDays = (iso: string, days: number) =>
  new Date(new Date(iso + "T12:00:00").getTime() + days * 86400000).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

const WEEKDAY = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

type Reserva = {
  id: number;
  acomodacao_id: number;
  checkin: string;
  checkout: string;
  status: string;
  clientes: { nome: string } | null;
};

const statusCls: Record<string, string> = {
  reservada: "bg-brass-400/25 text-brass-600 ring-1 ring-inset ring-brass-500/40",
  checkin: "bg-emerald-100 text-emerald-900 ring-1 ring-inset ring-emerald-500/40",
};

export default async function MapaPage(props: { searchParams: Promise<{ inicio?: string; janela?: string }> }) {
  const searchParams = await props.searchParams;
  const supabase = await supabaseServer();
  const hoje = hojeISO();

  const janela = [7, 14, 28].includes(Number(searchParams.janela)) ? Number(searchParams.janela) : 14;
  const inicio = /^\d{4}-\d{2}-\d{2}$/.test(searchParams.inicio || "") ? String(searchParams.inicio) : hoje;
  const fim = isoAddDays(inicio, janela);

  const days = Array.from({ length: janela }, (_, i) => isoAddDays(inicio, i));

  const acomodacoesPromise = (async () => {
    const withSit = await supabase.from("acomodacoes").select("id, nome, numero, capacidade, situacao").eq("ativo", true).order("numero", { ascending: true });
    if (!withSit.error) return withSit;
    // pré-migration 0002: cai no select sem a coluna, sem bloquear a tela
    return supabase.from("acomodacoes").select("id, nome, numero, capacidade").eq("ativo", true).order("numero", { ascending: true });
  })();
  const chegadasPromise = supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome)").eq("status", "reservada").eq("checkin", hoje);
  const saidasPromise = supabase.from("reservas").select("id, acomodacoes(nome), clientes(nome), valor_total, valor_pago").eq("status", "checkin").eq("checkout", hoje);
  const [{ data: acomodacoes }, { data: reservas }, { data: chegadas }, { data: saidas }] = await Promise.all([
    acomodacoesPromise,
    supabase
      .from("reservas")
      .select("id, acomodacao_id, checkin, checkout, status, clientes(nome)")
      .in("status", ["reservada", "checkin"])
      .lt("checkin", fim)
      .gt("checkout", inicio),
    chegadasPromise,
    saidasPromise,
  ]);

  const saidaIds = (saidas || []).map((s: any) => s.id);
  const consumoSaidas = new Map<number, number>();
  if (saidaIds.length) {
    const { data: cons } = await supabase.from("consumo").select("reserva_id, total").in("reserva_id", saidaIds);
    for (const x of (cons || []) as any[]) {
      consumoSaidas.set(x.reserva_id, (consumoSaidas.get(x.reserva_id) || 0) + Number(x.total));
    }
  }

  const porAcomodacao = new Map<number, Reserva[]>();
  for (const r of (reservas || []) as any as Reserva[]) {
    if (!porAcomodacao.has(r.acomodacao_id)) porAcomodacao.set(r.acomodacao_id, []);
    porAcomodacao.get(r.acomodacao_id)!.push(r);
  }

  const reservaNoDia = (lista: Reserva[] | undefined, dia: string) =>
    (lista || []).find((r) => r.checkin <= dia && dia < r.checkout);

  const prevInicio = isoAddDays(inicio, -janela);
  const nextInicio = isoAddDays(inicio, janela);

  return (
    <>
      <PageHeader
        title="Mapa de Reservas"
        subtitle="Ocupação das acomodações dia a dia — passe o cursor nos blocos"
        actions={
          <Link href="/reservas/nova" className="btn-brass">
            <CalendarDays size={16} /> Nova reserva
          </Link>
        }
      />

      {/* controles */}
      <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex items-center gap-2">
          <Link href={`/mapa?inicio=${prevInicio}&janela=${janela}`} className="btn-ghost !px-3" title="Período anterior" aria-label="Período anterior">
            <ChevronLeft size={18} />
          </Link>
          <Link href={`/mapa?inicio=${hoje}&janela=${janela}`} className="btn-ghost !px-4">Hoje</Link>
          <Link href={`/mapa?inicio=${nextInicio}&janela=${janela}`} className="btn-ghost !px-3" title="Próximo período" aria-label="Próximo período">
            <ChevronRight size={18} />
          </Link>
          <span className="ml-1 hidden text-sm font-semibold text-pine-800 sm:inline">
            {fmtData(inicio)} → {fmtData(isoAddDays(inicio, janela - 1))}
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs font-semibold">
          {[7, 14, 28].map((j) => (
            <Link
              key={j}
              href={`/mapa?inicio=${inicio}&janela=${j}`}
              className={`rounded-lg px-3 py-2 transition ${j === janela ? "bg-pine-800 text-cream" : "text-pine-700 hover:bg-pine-100"}`}
            >
              {j} dias
            </Link>
          ))}
        </div>
      </div>

      {/* legenda */}
      <div className="mb-4 flex flex-wrap items-center gap-4 text-[11px] font-medium text-pine-600">
        <span className="flex items-center gap-1.5"><span className="h-3 w-6 rounded bg-brass-400/40 ring-1 ring-inset ring-brass-500/40" /> Reservada</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-6 rounded bg-emerald-100 ring-1 ring-inset ring-emerald-500/40" /> Hospedado</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-6 rounded bg-white ring-1 ring-inset ring-pine-100" /> Livre</span>
      </div>

      {/* Hoje: chegadas e saídas com ação na hora */}
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950">
            <ArrowRightToLine size={16} className="text-emerald-600" /> Chegadas hoje
            <span className="badge bg-emerald-100 text-emerald-800">{chegadas?.length ?? 0}</span>
          </h3>
          <ul className="mt-2 divide-y divide-pine-100">
            {(chegadas || []).map((r: any) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-pine-900">{r.clientes?.nome ?? "Cliente avulso"}</p>
                  <p className="text-xs text-pine-600/70">{r.acomodacoes?.nome}</p>
                </div>
                <form action={setReservaStatus}>
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkin" />
                  <button title="Confirmar check-in" className="flex items-center gap-1.5 rounded-lg border border-emerald-200 px-2.5 py-2 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-50"><ArrowRightToLine size={14} /> Check-in</button>
                </form>
              </li>
            ))}
            {(!chegadas || chegadas.length === 0) && <li className="py-3 text-center text-xs text-pine-600/60">Nenhuma chegada pendente hoje.</li>}
          </ul>
        </section>
        <section className="card p-4">
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-pine-950">
            <ArrowLeftToLine size={16} className="text-sky-600" /> Saídas hoje
            <span className="badge bg-sky-100 text-sky-800">{saidas?.length ?? 0}</span>
          </h3>
          <ul className="mt-2 divide-y divide-pine-100">
            {(saidas || []).map((r: any) => {
              const saldo = Number(r.valor_total) + (consumoSaidas.get(r.id) || 0) - Number(r.valor_pago);
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-pine-900">{r.clientes?.nome ?? "Cliente avulso"}</p>
                    <p className="text-xs text-pine-600/70">{r.acomodacoes?.nome}{saldo > 0.009 && <span className="ml-2 font-semibold text-red-600">saldo {fmtMoeda(saldo)}</span>}</p>
                  </div>
                  <form action={setReservaStatus}>
                    <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="checkout" />
                    <ConfirmCheckoutButton saldo={saldo} title="Confirmar check-out" className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-bold transition ${saldo > 0.009 ? "border-amber-300 text-amber-800 hover:bg-amber-50" : "border-sky-200 text-sky-700 hover:bg-sky-50"}`}><ArrowLeftToLine size={14} /> Check-out</ConfirmCheckoutButton>
                  </form>
                </li>
              );
            })}
            {(!saidas || saidas.length === 0) && <li className="py-3 text-center text-xs text-pine-600/60">Nenhuma saída pendente hoje.</li>}
          </ul>
        </section>
      </div>

      {(!acomodacoes || acomodacoes.length === 0) && <EmptyState title="Nenhuma acomodação ativa" hint="Cadastre acomodações em Acomodações para ver o mapa." />}

      {acomodacoes && acomodacoes.length > 0 && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm" style={{ minWidth: janela * 74 + 190 }}>
              <thead>
                <tr className="bg-pine-950 text-cream/90">
                  <th className="sticky left-0 z-10 bg-pine-950 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider">Acomodação</th>
                  {days.map((d) => {
                    const dow = WEEKDAY[new Date(d + "T12:00:00").getDay()];
                    const dd = d.slice(8, 10);
                    const mm = d.slice(5, 7);
                    const isToday = d === hoje;
                    return (
                      <th key={d} className={`px-1 py-2 text-center align-middle ${isToday ? "bg-pine-800" : ""}`}>
                        <div className={`text-[9px] font-semibold uppercase leading-none ${isToday ? "text-brass-400" : "text-cream/50"}`}>{dow}</div>
                        <div className={`mt-1 text-sm font-bold leading-none ${isToday ? "text-brass-300" : ""}`}>{dd}</div>
                        <div className="text-[9px] leading-none text-cream/40">{mm}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-pine-100 bg-white">
                {acomodacoes.map((ac: any) => {
                  const lista = porAcomodacao.get(ac.id);
                  return (
                    <tr key={ac.id} className="transition hover:bg-[#F4F8F5]/60">
                      <td className="sticky left-0 z-10 border-r border-pine-100 bg-white px-4 py-2 align-middle">
                        <p className="flex items-center gap-2 text-[13px] font-semibold text-pine-900">
                          {ac.situacao && ac.situacao !== "disponivel" && (
                            <span title={ac.situacao === "limpeza" ? "Em limpeza" : "Em manutenção"} className={`h-2 w-2 shrink-0 rounded-full ${ac.situacao === "limpeza" ? "bg-amber-500" : "bg-red-500"}`} />
                          )}
                          {ac.nome}
                        </p>
                        <p className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-pine-600/70">
                          <Users size={10} /> cap. {ac.capacidade} {ac.numero ? `· nº ${ac.numero}` : ""}
                        </p>
                      </td>
                      {days.map((d) => {
                        const r = reservaNoDia(lista, d);
                        const isToday = d === hoje;
                        return (
                          <td key={d} className={`px-1 py-1 text-center ${isToday ? "bg-brass-400/5" : ""}`}>
                            {r ? (
                              <Link
                                href={`/reservas?q=${encodeURIComponent(ac.nome)}`}
                                title={`#${r.id} · ${r.clientes?.nome ?? "Cliente avulso"} · ${fmtData(r.checkin)} → ${fmtData(r.checkout)} · ${r.status === "checkin" ? "Hospedado" : "Reservada"}`}
                                className={`block truncate rounded-lg px-1 py-2 text-[10px] font-semibold transition hover:opacity-80 ${statusCls[r.status] ?? "bg-pine-100 text-pine-800"}`}
                              >
                                {(r.clientes?.nome ?? "Reserva").split(" ")[0]}
                              </Link>
                            ) : (
                              <span className="block rounded-lg px-1 py-2 text-[10px] text-pine-600/25">·</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-pine-600/70">
        <BedDouble size={12} /> Clique em um bloco para ver as reservas da acomodação. Canceladas não aparecem no mapa.
      </p>
    </>
  );
}
