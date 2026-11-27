"use client";
import React, { useRef } from "react";
import { Ban } from "lucide-react";

/**
 * Cancelamento de reserva com motivo opcional (via prompt).
 * Se o usuário cancelar o prompt, a submissão é bloqueada; se confirmar,
 * o motivo vai no input oculto `motivo` e é registrado em Auditoria/observações.
 */
export default function CancelReservaButton({ className }: { className?: string }) {
  const motivoRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input type="hidden" name="motivo" ref={motivoRef} defaultValue="" />
      <button
        type="submit"
        title="Cancelar reserva"
        aria-label="Cancelar reserva"
        className={className}
        onClick={(e) => {
          const m = window.prompt("Motivo do cancelamento (opcional — fica em Auditoria e nas observações):", "");
          if (m === null) {
            e.preventDefault();
            return;
          }
          if (motivoRef.current) motivoRef.current.value = m.trim();
        }}
      >
        <Ban size={16} />
      </button>
    </>
  );
}
