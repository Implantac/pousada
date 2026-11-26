"use client";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="card max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertTriangle size={26} />
        </div>
        <h2 className="font-display text-2xl font-semibold text-pine-950">Algo saiu do previsto</h2>
        <p className="mt-2 text-sm leading-relaxed text-pine-600/90">
          Não foi possível carregar esta tela agora. Verifique sua conexão e tente de novo.
        </p>
        <button onClick={reset} className="btn-primary mx-auto mt-6">
          <RotateCcw size={16} /> Tentar novamente
        </button>
      </div>
    </div>
  );
}
