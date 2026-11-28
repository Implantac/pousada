import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { fmtMoeda, fmtData } from "@/lib/utils";
import { PageHeader, StatCard, StatusBadge, AtivoBadge, EmptyState } from "@/components/ui";
import { ArrowLeft, Pencil, Phone, Mail, MapPin, BedDouble, MoonStar, Wallet, Ticket, CalendarClock, FileText } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ClientePerfilPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const id = Number(params.id);
  if (!Number.isFinite(id)) notFound();
  const supabase = await supabaseServer();

  const { data: c } = await supabase.from("clientes").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();

  const { data: reservas } = await supabase
    .from("reservas")
    .select("id, checkin, checkout, diarias, valor_total, valor_pago, status, acomodacoes(nome)")
    .eq("cliente_id", id)
    .order("checkin", { ascending: false });

  const ativas = ((reservas || []) as any[]).filter((r) => r.status !== "cancelada");
  const estadias = ativas.length;
  const diarias = ativas.reduce((s, r) => s + Number(r.diarias), 0);
  const gasto = ativas.reduce((s, r) => s + Number(r.valor_total), 0);
  const pago = ativas.reduce((s, r) => s + Number(r.valor_pago), 0);
  const saldo = gasto - pago;
  const ticket = estadias ? gasto / estadias : 0;
  const ultima = ativas.length ? ativas.map((r) => r.checkout).sort().slice(-1)[0] : null;

  return (
    <>
      <PageHeader
        title={c.nome}
        subtitle="Perfil e histórico completo do hóspede"
        actions={
          <div className="flex items-center gap-2">
            <Link href="/clientes" className="btn-ghost"><ArrowLeft size={16} /> Voltar</Link>
            <Link href={`/clientes?edit=${c.id}`} className="btn-primary"><Pencil size={15} /> Editar</Link>
          </div>
        }
      />

      {/* Cartão de contato */}
      <div className="card mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-pine-800 font-display text-2xl font-bold text-brass-400">
          {String(c.nome || "?").charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-xl font-semibold text-pine-950">{c.nome}</p>
            <AtivoBadge ativo={c.ativo} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-pine-700">
            {c.cpf && <span className="inline-flex items-center gap-1"><FileText size={12} /> CPF {c.cpf}</span>}
            {(c.celular || c.telefone) && <span className="inline-flex items-center gap-1"><Phone size={12} /> {c.celular || c.telefone}</span>}
            {c.email && <span className="inline-flex items-center gap-1"><Mail size={12} /> {c.email}</span>}
            {(c.cidade || c.uf) && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {[c.cidade, c.uf].filter(Boolean).join("/")}</span>}
          </div>
        </div>
      </div>

      {/* Estatísticas do hóspede */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 lg:gap-4">
        <StatCard label="Estadias" value={estadias} hint="reservas não canceladas" icon={<MoonStar size={18} />} />
        <StatCard label="Diárias" value={diarias} hint="noites na casa" icon={<BedDouble size={18} />} />
        <StatCard label="Gasto total" value={<span className="text-lg">{fmtMoeda(gasto)}</span>} hint={saldo > 0.009 ? `saldo pendente ${fmtMoeda(saldo)}` : "tudo quitado"} icon={<Wallet size={18} />} />
        <StatCard label="Ticket médio" value={<span className="text-lg">{fmtMoeda(ticket)}</span>} hint="por estadia" icon={<Ticket size={18} />} />
        <StatCard label="Última visita" value={<span className="text-lg">{ultima ? fmtData(ultima) : "—"}</span>} hint="check-out mais recente" icon={<CalendarClock size={18} />} />
      </div>

      {/* Histórico de reservas */}
      <div className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-pine-100 px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-pine-950">Histórico de reservas</h2>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-pine-600/70">{reservas?.length ?? 0} registro(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead className="bg-pine-100/50">
              <tr><th className="th">#</th><th className="th">Período</th><th className="th">Acomodação</th><th className="th">Diárias</th><th className="th">Total</th><th className="th">Pago</th><th className="th">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-pine-100">
              {((reservas || []) as any[]).slice(0, 20).map((r) => (
                <tr key={r.id} className="transition hover:bg-[#F4F8F5]">
                  <td className="td font-semibold text-pine-800">#{r.id}</td>
                  <td className="td whitespace-nowrap">{fmtData(r.checkin)} → {fmtData(r.checkout)}</td>
                  <td className="td">{r.acomodacoes?.nome ?? "—"}</td>
                  <td className="td">{r.diarias}</td>
                  <td className="td">{fmtMoeda(r.valor_total)}</td>
                  <td className="td">{fmtMoeda(r.valor_pago)}</td>
                  <td className="td"><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!reservas || reservas.length === 0) && (
            <div className="p-6"><EmptyState title="Ainda não há reservas para este hóspede" hint="As próximas estadias aparecerão aqui." /></div>
          )}
        </div>
      </div>
    </>
  );
}
