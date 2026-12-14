"use client";
import { useEffect, useState } from "react";
import { Calculator } from "lucide-react";
import { calcularEstadia, type Tarifa } from "@/lib/tarifas";

const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Estimativa ao vivo de diárias × diária da acomodação (+ tarifas sazonais vigentes nas datas). */
export default function ReservaEstimator({ tarifas = [] }: { tarifas?: Tarifa[] }) {
  const [state, setState] = useState<{ tom: "ok" | "warn" | "idle"; msg: string }>({ tom: "idle", msg: "Selecione a acomodação e as datas para ver o valor estimado." });

  useEffect(() => {
    const ac = document.getElementById("acomodacao_id") as HTMLSelectElement | null;
    const ci = document.getElementById("checkin") as HTMLInputElement | null;
    const co = document.getElementById("checkout") as HTMLInputElement | null;
    if (!ac || !ci || !co) return;

    function calc() {
      const opt = ac!.selectedOptions?.length ? ac!.selectedOptions[0] : null;
      const valor = Number(opt?.getAttribute("data-valor") || 0);
      const acomodacaoId = Number(ac!.value) || null;
      const d1 = ci!.value, d2 = co!.value;
      if (!valor) { setState({ tom: "idle", msg: "Selecione a acomodação para ver o valor estimado." }); return; }
      if (!d1 || !d2) { setState({ tom: "idle", msg: "Informe check-in e check-out para ver o valor estimado." }); return; }
      const dias = Math.round((new Date(d2 + "T00:00:00").getTime() - new Date(d1 + "T00:00:00").getTime()) / 86400000);
      if (dias <= 0) { setState({ tom: "warn", msg: "Atenção: o check-out deve ser depois do check-in." }); return; }
      const r = calcularEstadia(tarifas, acomodacaoId, valor, d1, d2);
      const extra = r.sazonais > 0 ? ` · inclui ${r.sazonais} noite(s) com tarifa sazonal` : "";
      setState({ tom: "ok", msg: `${r.noites} diária(s) = ${fmt(r.total)} (estimado${extra})` });
    }

    const els = [ac, ci, co];
    els.forEach((el) => { el.addEventListener("input", calc); el.addEventListener("change", calc); });
    calc();
    return () => els.forEach((el) => { el.removeEventListener("input", calc); el.removeEventListener("change", calc); });
  }, [tarifas]);

  const cls =
    state.tom === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : state.tom === "warn" ? "border-amber-200 bg-amber-50 text-amber-800"
    : "border-pine-100 bg-cream text-pine-700";

  return (
    <div className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${cls}`} aria-live="polite">
      <Calculator size={16} className="shrink-0" />
      <span>{state.msg}</span>
    </div>
  );
}
