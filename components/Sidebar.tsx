"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, CalendarRange, CalendarDays, Users, BedDouble, Car, Wine, Boxes,
  Wallet, FileBarChart2, ScrollText, Settings, ShieldCheck, HeartHandshake, FileText, type LucideIcon,
} from "lucide-react";

type Item = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean };
type Group = { label: string; items: Item[] };

const GROUPS: Group[] = [
  {
    label: "Operação",
    items: [
      { href: "/",               label: "Painel",          icon: LayoutDashboard },
      { href: "/mapa",           label: "Mapa",            icon: CalendarDays },
      { href: "/reservas",       label: "Reservas",        icon: CalendarRange },
      { href: "/clientes",       label: "Clientes",        icon: Users },
      { href: "/acomodacoes",    label: "Acomodações",     icon: BedDouble },
      { href: "/estacionamento", label: "Estacionamento",  icon: Car },
      { href: "/frigobar",       label: "Frigobar",        icon: Wine },
      { href: "/estoque",        label: "Estoque",         icon: Boxes },
    ],
  },
  {
    label: "Gestão",
    items: [
      { href: "/financeiro",     label: "Financeiro",      icon: Wallet },
      { href: "/relatorios",     label: "Relatórios",      icon: FileBarChart2 },
      { href: "/gerencial",       label: "Gerencial",        icon: FileText },
      { href: "/pos-venda",      label: "Pós-venda",       icon: HeartHandshake },
    ],
  },
  {
    label: "Sistema",
    items: [
      { href: "/logs",           label: "Auditoria",       icon: ScrollText, adminOnly: true },
      { href: "/configuracoes",  label: "Estabelecimento", icon: Settings,   adminOnly: true },
      { href: "/admin",          label: "Administração",   icon: ShieldCheck, adminOnly: true },
    ],
  },
];

export default function Sidebar({ userName, nivel }: { userName: string; nivel: number }) {
  const pathname = usePathname();
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.adminOnly || nivel === 1),
  })).filter((g) => g.items.length > 0);
  const iniciais = userName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => (w[0] || "").toUpperCase()).join("");

  return (
    <aside
      className="relative flex w-[76px] shrink-0 flex-col overflow-hidden border-r border-black/30 py-4 print:hidden lg:w-64"
      style={{
        backgroundImage:
          "radial-gradient(130% 55% at 50% -12%, rgba(212,175,55,.16), transparent 55%), linear-gradient(180deg,#122B24 0%,#0F2620 55%,#0C1F1A 100%)",
      }}
    >
      {/* Brand */}
      <div className="mb-6 flex items-center gap-3 px-4 lg:px-5">
        <svg viewBox="0 0 100 100" className="h-9 w-9 shrink-0 drop-shadow">
          <rect width="100" height="100" rx="24" fill="#1B3A30" />
          <path d="M28 62 L50 24 L72 62" fill="none" stroke="#D8B84E" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="50" cy="70" r="4.5" fill="#F7F5EC" />
        </svg>
        <div className="hidden min-w-0 lg:block">
          <p className="font-display text-[15px] font-semibold leading-[1.15] tracking-tight text-[#F5F3EA]">Pousada<br />do Sossego</p>
          <p className="mt-0.5 text-[8.5px] font-semibold uppercase tracking-[.32em] text-[#C9A24B]">Gestão</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-2 lg:px-3">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 hidden px-3 text-[8.5px] font-semibold uppercase tracking-[.3em] text-[#7E948B] lg:block">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center outline-none transition duration-150 lg:flex-row lg:gap-3 lg:px-3 lg:py-[7px] lg:text-left ${
                      active ? "bg-white/[.09] text-[#F5F3EA]" : "text-[#8FA9A0] hover:bg-white/[.05] hover:text-[#EDEBE0]"
                    }`}
                  >
                    {active && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-[#D8B84E]" />}
                    <Icon
                      size={18}
                      strokeWidth={1.7}
                      className={`shrink-0 transition duration-150 ${active ? "text-[#D8B84E]" : "text-[#6E8B80] group-hover:text-[#D8B84E]"}`}
                    />
                    <span className="block w-full truncate text-[8.5px] font-medium leading-tight tracking-wide lg:text-[13px] lg:font-medium lg:tracking-normal">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User */}
      <div className="mt-4 px-2 lg:px-3">
        <div className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.05] p-2.5">
          <div
            aria-hidden
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[12px] font-bold text-[#241D08] ring-1 ring-inset ring-white/50"
            style={{ backgroundImage: "linear-gradient(160deg,#E7CD77 0%,#C9A24B 55%,#AE8A38 100%)" }}
          >
            {iniciais || "?"}
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-[13px] font-semibold text-[#F5F3EA]">{userName}</p>
            <p className="text-[9px] font-medium uppercase tracking-[.22em] text-[#7E948B]">{nivel === 1 ? "Administrador" : "Operador"}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
