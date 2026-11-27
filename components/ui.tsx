import { CheckCircle2, AlertCircle, Inbox } from "lucide-react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-semibold text-pine-950">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-pine-600/80">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Banner({ searchParams }: { searchParams: { ok?: string; erro?: string } }) {
  if (!searchParams?.ok && !searchParams?.erro) return null;
  const ok = Boolean(searchParams.ok);
  const msg = decodeURIComponent(String(searchParams.ok || searchParams.erro));
  return (
    <div
      role="status"
      className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
        ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {ok ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
      {msg}
    </div>
  );
}

export function StatCard({ label, value, hint, icon }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[.15em] text-pine-600">{label}</p>
        {icon && <div className="rounded-xl bg-pine-100 p-2 text-pine-700">{icon}</div>}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold text-pine-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-pine-600/70">{hint}</p>}
    </div>
  );
}

export function EmptyState({ title, hint, icon }: { title: string; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-pine-100 px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-brass-400/15 text-brass-500">
        {icon ?? <Inbox size={20} />}
      </div>
      <p className="font-medium text-pine-800">{title}</p>
      {hint && <p className="mt-1 text-sm text-pine-600/70">{hint}</p>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    reservada: { label: "Reservada",  cls: "bg-sky-100 text-sky-800" },
    checkin:   { label: "Hospedado",  cls: "bg-emerald-100 text-emerald-800" },
    checkout:  { label: "Finalizada", cls: "bg-pine-100 text-pine-800" },
    cancelada: { label: "Cancelada",  cls: "bg-red-100 text-red-700" },
  };
  const s = map[status] ?? { label: status, cls: "bg-slate-100 text-slate-700" };
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}

export function AtivoBadge({ ativo }: { ativo: boolean }) {
  return (
    <span className={`badge ${ativo ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>
      {ativo ? "Ativo" : "Inativo"}
    </span>
  );
}

export function SituacaoBadge({ situacao }: { situacao?: string | null }) {
  const map: Record<string, { label: string; cls: string; dot: string }> = {
    disponivel: { label: "Disponível", cls: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500" },
    limpeza:    { label: "Limpeza",    cls: "bg-amber-100 text-amber-800",     dot: "bg-amber-500" },
    manutencao: { label: "Manutenção", cls: "bg-red-100 text-red-700",         dot: "bg-red-500" },
  };
  const s = map[situacao || "disponivel"] ?? map.disponivel;
  return (
    <span className={`badge ${s.cls}`} title="Situação da acomodação">
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
