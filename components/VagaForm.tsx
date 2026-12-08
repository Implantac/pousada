"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { salvarVagaAction } from "@/app/(app)/actions";
import { Field } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import { CheckCircle2, AlertCircle } from "lucide-react";

type ActionState = { ok?: string; erro?: string };

export default function VagaForm() {
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [state, formAction] = useActionState<ActionState, FormData>(salvarVagaAction as any, {});

  useEffect(() => {
    if (state?.ok) {
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state?.ok, router]);

  return (
    <>
      {state?.erro && (
        <div role="alert" className="mt-3 flex w-full items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-800">
          <AlertCircle size={16} /> {state.erro}
        </div>
      )}
      {state?.ok && (
        <div role="status" className="mt-3 flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">
          <CheckCircle2 size={16} /> {state.ok}
        </div>
      )}
      <form key={formKey} action={formAction} className="flex flex-wrap items-end gap-3">
        <Field label="Nova vaga (código)"><input name="codigo" required placeholder="V-06" className="input w-40" /></Field>
        <SubmitButton label="Adicionar vaga" className="btn-brass" />
      </form>
    </>
  );
}
