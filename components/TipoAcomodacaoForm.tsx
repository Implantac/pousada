"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salvarTipoAcomodacaoAction } from "@/app/(app)/actions";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

export default function TipoAcomodacaoForm() {
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useActionState<ActionState, FormData>(salvarTipoAcomodacaoAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, router]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
          <AlertCircle size={15} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 size={15} /> {state.ok}
        </div>
      )}
      <form key={formKey} action={formAction} className="mt-3 flex gap-2">
        <input name="nome" required placeholder="Novo tipo…" aria-label="Novo tipo de acomodação" className="input flex-1" />
        <SubmitButton label="Adicionar" className="btn-primary" />
      </form>
    </>
  );
}
