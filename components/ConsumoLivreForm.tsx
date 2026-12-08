"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { addConsumoLivreAction } from "@/app/(app)/actions";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Consumo avulso (descrição livre) com preservação do que foi digitado. */
export default function ConsumoLivreForm({ reservas }: { reservas: { id: number; nome: string }[] }) {
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useActionState<ActionState, FormData>(addConsumoLivreAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, router]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mt-2 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          <AlertCircle size={15} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 size={15} /> {state.ok}
        </div>
      )}
      <form key={formKey} action={formAction} className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_80px_110px_auto]">
        <select name="reserva_id" required className="input" defaultValue="" aria-label="Reserva">
          <option value="" disabled>Reserva (hospedado)…</option>
          {reservas.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
        </select>
        <input name="descricao" required placeholder="Consumo adicional (ex.: frigobar extra)" aria-label="Descrição" className="input" />
        <input type="number" min={1} name="quantidade" defaultValue={1} aria-label="Quantidade" className="input" />
        <input name="valor_unitario" inputMode="decimal" placeholder="R$ unit." aria-label="Valor unitário" className="input" />
        <SubmitButton label="Lançar" className="btn-ghost" />
      </form>
    </>
  );
}
