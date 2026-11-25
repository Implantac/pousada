"use client";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

export default function SubmitButton({ label = "Salvar", className = "btn-primary" }: { label?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${className} disabled:opacity-60`}>
      {pending && <Loader2 size={16} className="animate-spin" />}
      {pending ? "Salvando…" : label}
    </button>
  );
}
