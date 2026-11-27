"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Users, CalendarDays, BedDouble, CornerDownLeft, X } from "lucide-react";

type Resultado =
  | { group: "Hóspedes"; label: string; sub: string; href: string }
  | { group: "Reservas"; label: string; sub: string; href: string }
  | { group: "Acomodações"; label: string; sub: string; href: string };

export default function BuscaGlobal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [itens, setItens] = useState<Resultado[]>([]);
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setSel(0);
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setItens([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/busca?q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
        if (!res.ok) {
          setItens([]);
          return;
        }
        const data = await res.json();
        const out: Resultado[] = [];
        for (const c of data.clientes ?? []) {
          out.push({ group: "Hóspedes", label: c.nome, sub: [c.cpf, c.celular || c.telefone || c.email].filter(Boolean).join(" · ") || "Hóspede", href: `/clientes/${c.id}` });
        }
        for (const r of data.reservas ?? []) {
          out.push({
            group: "Reservas",
            label: `#${r.id} · ${r.clientes?.nome ?? "Cliente avulso"}`,
            sub: `${r.acomodacoes?.nome ?? "Acomodação"} · ${r.checkin} → ${r.checkout}`,
            href: `/reservas?q=${r.id}`,
          });
        }
        for (const a of data.acomodacoes ?? []) {
          out.push({ group: "Acomodações", label: a.nome, sub: a.numero ? `Unidade ${a.numero}` : "Acomodação", href: `/acomodacoes` });
        }
        setItens(out);
        setSel(0);
      } catch {
        /* abortado */
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const grupos = useMemo(() => {
    const map = new Map<string, Resultado[]>();
    for (const item of itens) {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group)!.push(item);
    }
    return [...map.entries()];
  }, [itens]);

  const flat = useMemo(() => itens, [itens]);

  const ir = useCallback(
    (href: string) => {
      setOpen(false);
      setQ("");
      setItens([]);
      router.push(href);
    },
    [router]
  );

  return (
    <>
      {/* Gatilho no header */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Buscar (Ctrl/⌘ K)"
        className="hidden items-center gap-2 rounded-xl border border-pine-100 bg-white px-3 py-1.5 text-xs text-pine-600 transition hover:border-brass-400/60 hover:text-pine-900 sm:flex"
      >
        <Search size={14} />
        <span>Buscar hóspede, reserva…</span>
        <kbd className="ml-2 rounded-md border border-pine-100 bg-cream px-1.5 py-0.5 font-sans text-[10px] font-semibold text-pine-700">⌘K</kbd>
      </button>

      {/* Paleta de comando */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-pine-950/50 pt-[12vh] backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
          <div className="card w-full max-w-lg overflow-hidden !bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-pine-100 px-4">
              <Search size={18} className="shrink-0 text-pine-600/70" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSel((s) => Math.min(flat.length - 1, s + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSel((s) => Math.max(0, s - 1));
                  } else if (e.key === "Enter" && flat[sel]) {
                    e.preventDefault();
                    ir(flat[sel].href);
                  }
                }}
                placeholder="Hóspede, CPF, nº da reserva, acomodação…"
                className="h-14 w-full bg-transparent text-sm outline-none placeholder:text-pine-600/40"
                aria-label="Busca global"
              />
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-pine-600/60 transition hover:bg-pine-100 hover:text-pine-900" aria-label="Fechar">
                <X size={16} />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {q.trim().length < 2 && <p className="px-3 py-6 text-center text-xs text-pine-600/60">Digite ao menos 2 caracteres para buscar.</p>}
              {q.trim().length >= 2 && !loading && itens.length === 0 && <p className="px-3 py-6 text-center text-xs text-pine-600/60">Nada encontrado para “{q.trim()}”.</p>}
              {loading && <p className="px-3 py-6 text-center text-xs text-pine-600/60">Buscando…</p>}
              {grupos.map(([grupo, rs]) => (
                <div key={grupo} className="mb-1">
                  <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[.2em] text-pine-600/60">{grupo}</p>
                  {rs.map((item) => {
                    const idx = flat.indexOf(item);
                    const Icon = item.group === "Hóspedes" ? Users : item.group === "Reservas" ? CalendarDays : BedDouble;
                    const active = idx === sel;
                    return (
                      <button
                        key={`${item.group}-${item.label}-${idx}`}
                        type="button"
                        onMouseEnter={() => setSel(idx)}
                        onClick={() => ir(item.href)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${active ? "bg-pine-800 text-cream" : "text-pine-900 hover:bg-pine-100/70"}`}
                      >
                        <Icon size={16} className={active ? "text-brass-400" : "text-pine-600/70"} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold">{item.label}</span>
                          <span className={`block truncate text-[10px] ${active ? "text-cream/60" : "text-pine-600/60"}`}>{item.sub}</span>
                        </span>
                        {active && <CornerDownLeft size={14} className="text-brass-400" />}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-pine-100 px-4 py-2 text-[10px] text-pine-600/60">
              <span>↑↓ navegar · Enter abrir · Esc fechar</span>
              <span className="font-semibold uppercase tracking-widest">Busca global</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
