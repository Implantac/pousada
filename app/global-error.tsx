"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/observability";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportError(error, { area: "global-error-boundary", digest: error?.digest });
  }, [error]);

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#10261F",
          color: "#F5F3EA",
          fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
          padding: 24,
        }}
      >
        <main
          style={{
            maxWidth: 460,
            width: "100%",
            borderRadius: 24,
            border: "1px solid rgba(250,248,243,.18)",
            background: "rgba(16, 38, 31, .9)",
            boxShadow: "0 24px 80px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.08)",
            padding: 32,
            textAlign: "center",
          }}
        >
          <div
            aria-hidden
            style={{
              width: 68,
              height: 68,
              borderRadius: 20,
              margin: "0 auto 20px",
              display: "grid",
              placeItems: "center",
              background: "rgba(212,175,55,.14)",
              border: "1px solid rgba(212,175,55,.35)",
              color: "#E3C566",
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            !
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 10,
              letterSpacing: ".18em",
              textTransform: "uppercase",
              color: "#C9A24B",
              fontWeight: 700,
            }}
          >
            Falha inesperada
          </p>
          <h1
            style={{
              margin: "8px 0 10px",
              fontSize: 26,
              lineHeight: 1.15,
              color: "#FAF8F3",
              fontFamily: "Georgia, 'Times New Roman', serif",
            }}
          >
            O sistema encontrou um erro
          </h1>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: "rgba(245,243,234,.72)" }}>
            Suas informações não foram perdidas. Tente recarregar esta tela. Se o problema continuar, avise a equipe técnica.
          </p>
          {error.digest && (
            <p style={{ margin: "14px 0 0", fontSize: 10, letterSpacing: ".08em", color: "rgba(245,243,234,.4)" }}>
              Ref.: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 22,
              height: 44,
              padding: "0 22px",
              border: 0,
              borderRadius: 12,
              cursor: "pointer",
              background: "#D4AF37",
              color: "#241D08",
              fontWeight: 800,
              letterSpacing: ".02em",
            }}
          >
            Tentar novamente
          </button>
        </main>
      </body>
    </html>
  );
}
