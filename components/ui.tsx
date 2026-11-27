import { CheckCircle2, AlertCircle, Inbox } from "lucide-react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[24px] font-semibold tracking-[-0.02em] text-ink lg:text-[26px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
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
      className={`banner-in mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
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
    <div className="card p-5 transition duration-200 hover:border-[#D5DDD8]">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-muted">{label}</p>
        {icon && <div className="rounded-xl bg-[#EEF3EF] p-2 text-[#2A5A4A] ring-1 ring-inset ring-[#2A5A4A]/10">{icon}</div>}
      </div>
      <p className="mt-2.5 font-display text-[30px] font-semibold leading-none tracking-[-0.02em] text-ink" style={{ fontFeatureSettings: '"tnum"' }}>{value}</p>
      {hint && <p className="mt-1.5 text-[11px] leading-snug text-muted/90">{hint}</p>}
    </div>
  );
}

export function EmptyState({ title, hint, icon, action }: { title: string; hint?: string; icon?: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-[#FBFCFB] px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF3EF] text-[#2A5A4A] ring-1 ring-inset ring-[#2A5A4A]/10">
        {icon ?? <Inbox size={20} />}
      </div>
      <p className="font-medium text-pine-800">{title}</p>
      {hint && <p className="mt-1 text-sm text-pine-600/70">{hint}</p>}
      {action && <a href={action.href} className="btn-brass mt-4 !h-9 !px-4 text-xs">{action.label}</a>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    reservada: { label: "Reservada",  cls: "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/15" },
    checkin:   { label: "Hospedado",  cls: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/15" },
    checkout:  { label: "Finalizada", cls: "bg-[#EEF3EF] text-[#2A5A4A] ring-1 ring-inset ring-[#2A5A4A]/15" },
    cancelada: { label: "Cancelada",  cls: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15" },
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
    disponivel: { label: "Disponível", cls: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/15", dot: "bg-emerald-500" },
    limpeza:    { label: "Limpeza",    cls: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",   dot: "bg-amber-500" },
    manutencao: { label: "Manutenção", cls: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15",         dot: "bg-red-500" },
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
