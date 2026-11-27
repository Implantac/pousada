"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, CalendarRange, CalendarDays, Users, BedDouble, Car, Wine, Boxes,
  Wallet, FileBarChart2, ScrollText, Settings, ShieldCheck, type LucideIcon,
} from "lucide-react";

type Item = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean };

const NAV: Item[] = [
  { href: "/",               label: "Painel",          icon: LayoutDashboard },
  { href: "/mapa",           label: "Mapa",            icon: CalendarDays },
  { href: "/reservas",       label: "Reservas",        icon: CalendarRange },
  { href: "/clientes",       label: "Clientes",        icon: Users },
  { href: "/acomodacoes",    label: "Acomodações",     icon: BedDouble },
  { href: "/estacionamento", label: "Estacionamento",  icon: Car },
  { href: "/frigobar",       label: "Frigobar",        icon: Wine },
  { href: "/estoque",        label: "Estoque",         icon: Boxes },
  { href: "/financeiro",     label: "Financeiro",      icon: Wallet },
  { href: "/relatorios",     label: "Relatórios",      icon: FileBarChart2 },
  { href: "/logs",           label: "Auditoria",       icon: ScrollText, adminOnly: true },
  { href: "/configuracoes",  label: "Estabelecimento", icon: Settings,   adminOnly: true },
  { href: "/admin",          label: "Administração",   icon: ShieldCheck, adminOnly: true },
];

export default function Sidebar({ userName, nivel }: { userName: string; nivel: number }) {
  const pathname = usePathname();
  const items = NAV.filter((i) => !i.adminOnly || nivel === 1);

  return (
    <aside className="flex w-[76px] shrink-0 flex-col items-center border-r border-pine-800 bg-pine-950 py-5 lg:w-64 lg:items-stretch lg:px-4 print:hidden">
      {/* Brand */}
      <div className="mb-8 flex items-center gap-3 px-2">
        <svg viewBox="0 0 100 100" className="h-10 w-10 shrink-0">
          <rect width="100" height="100" rx="22" fill="#16342B" />
          <path d="M28 62 L50 26 L72 62" fill="none" stroke="#D4AF37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="50" cy="70" r="4.5" fill="#FAF8F3" />
        </svg>
        <div className="hidden lg:block">
          <p className="font-display text-[17px] font-semibold leading-tight text-cream">Pousada<br />do Sossego</p>
          <p className="text-[10px] uppercase tracking-[.2em] text-brass-400">Gestão</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-pine-800 text-brass-300 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]"
                  : "text-cream/60 hover:bg-pine-900 hover:text-cream"
              }`}
            >
              <Icon size={19} strokeWidth={1.8} className={active ? "text-brass-400" : "text-cream/50 group-hover:text-brass-300"} />
              <span className="hidden lg:inline">{item.label}</span>
              {active && <span className="absolute left-0 top-1/2 hidden h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-brass-400 lg:block" />}
              {active && <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-brass-400 lg:block" />}
            </Link>
          );
        })}
      </nav>

      {/* User */}
      <div className="mt-4 border-t border-pine-800 px-2 pt-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brass-400/15 font-display text-sm font-bold text-brass-400">
            {userName.slice(0, 1).toUpperCase()}
          </div>
          <div className="hidden min-w-0 lg:block">
            <p className="truncate text-sm font-semibold text-cream">{userName}</p>
            <p className="text-[10px] uppercase tracking-widest text-cream/40">{nivel === 1 ? "Administrador" : "Operador"}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
