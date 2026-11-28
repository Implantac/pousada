"use client";

import { useEffect } from "react";

/** Registra o service worker apenas em produção — em dev o cache atrapalha o HMR. */
export default function PwaRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.warn("[PWA] Falha ao registrar service worker:", error);
    });
  }, []);

  return null;
}
