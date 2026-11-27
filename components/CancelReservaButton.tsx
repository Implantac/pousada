"use client";
import React, { useRef } from "react";
import { Ban } from "lucide-react";

/**
 * Cancelamento de reserva com motivo opcional (via prompt).
 * Se o usuário cancelar o prompt, a submissão é bloqueada; se confirmar,
 * o motivo vai no input oculto `motivo` e é registrado em Auditoria/observações.
 * Se a reserva tiver valor pago, um segundo confirm pergunta sobre ESTORNO:
 * OK = devolve o valor (campo "pago" zerado, com registro em Auditoria);
 * Cancelar = mantém o valor (ex.: retenção por no-show/desistência).
 */
export default function CancelReservaButton({ className, valorPago = 0 }: { className?: string; valorPago?: number }) {
  const motivoRef = useRef<HTMLInputElement>(null);
  const estornarRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input type="hidden" name="motivo" ref={motivoRef} defaultValue="" />
      <input type="hidden" name="estornar" ref={estornarRef} defaultValue="0" />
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
          if (estornarRef.current) {
            if (valorPago > 0) {
              const dev = window.confirm(`Esta reserva tem ${valorPago.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} pagos.\n\nRegistrar ESTORNO (devolver ao hóspede)?\n\nOK = devolver e zerar o "pago".\nCancelar = manter o valor (retenção por no-show/desistência).`);
              estornarRef.current.value = dev ? "1" : "0";
            } else {
              estornarRef.current.value = "0";
            }
          }
        }}
      >
        <Ban size={16} />
      </button>
    </>
  );
}
