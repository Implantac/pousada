"use client";
import { useFormState } from "react-dom";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salvarItemEstoqueAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import { CheckCircle2, AlertCircle, Boxes } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

/** Novo/editar item de estoque sem perda do que foi digitado em caso de erro. */
export default function EstoqueItemForm({ categorias, editando }: { categorias: any[]; editando: any | null }) {
  const router = useRouter();
  const e: any = editando ?? {};
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useFormState<ActionState, FormData>(salvarItemEstoqueAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, router]);

  return (
    <>
      {state?.erro && (
        <p role="alert" className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700"><AlertCircle size={15} /> {state.erro}</p>
      )}
      {state?.ok && (
        <p role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-700"><CheckCircle2 size={15} /> {state.ok}</p>
      )}
      <form key={formKey} action={formAction} className="mt-4 space-y-3">
        {editando && <input type="hidden" name="id" value={e.id} />}
        <Field label="Nome *"><input name="nome" required defaultValue={e.nome ?? ""} className="input" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Categoria">
            <select name="categoria_id" defaultValue={e.categoria_id ?? ""} className="input">
              <option value="">—</option>
              {categorias.map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Field>
          <Field label="Unidade"><input name="unidade" defaultValue={e.unidade ?? "un"} className="input" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {!editando && <Field label="Qtd. inicial"><input name="quantidade" inputMode="decimal" defaultValue="0" className="input" /></Field>}
          <Field label="Estoque mínimo"><input name="minimo" inputMode="decimal" defaultValue={e.minimo ?? 0} className="input" /></Field>
        </div>
        <div className="flex gap-2">
          <button className="btn-brass">{editando ? "Salvar" : "Cadastrar"}</button>
          {editando && <a href="/estoque" className="btn-ghost">Cancelar</a>}
        </div>
      </form>
    </>
  );
}
