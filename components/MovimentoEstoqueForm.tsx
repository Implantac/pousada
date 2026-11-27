"use client";
import { useFormState } from "react-dom";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { movimentarEstoqueAction } from "@/app/(app)/actions";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Entrada/saída de estoque com retorno sem recarregar a página em caso de erro. */
export default function MovimentoEstoqueForm({ itens }: { itens: any[] }) {
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useFormState<ActionState, FormData>(movimentarEstoqueAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, router]);

  return (
    <>
      {state?.erro && (
        <p role="alert" className="mt-2 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"><AlertCircle size={15} /> {state.erro}</p>
      )}
      {state?.ok && (
        <p role="status" className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"><CheckCircle2 size={15} /> {state.ok}</p>
      )}
      <form key={formKey} action={formAction} className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_90px_1fr_auto]">
        <select name="item_id" required className="input" defaultValue="">
          <option value="" disabled>Item…</option>
          {itens.map((i: any) => <option key={i.id} value={i.id}>{i.nome} ({i.quantidade} {i.unidade})</option>)}
        </select>
        <select name="tipo" className="input" defaultValue="entrada">
          <option value="entrada">Entrada</option>
          <option value="saida">Saída</option>
        </select>
        <input name="quantidade" required inputMode="decimal" placeholder="Qtd" className="input" />
        <input name="motivo" placeholder="Motivo (opcional)" className="input" />
        <button className="btn-primary">Registrar</button>
      </form>
    </>
  );
}
