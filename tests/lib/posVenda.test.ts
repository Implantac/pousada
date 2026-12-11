import { describe, expect, it } from "vitest";
import { renderTemplate } from "../../lib/posVenda";

describe("renderTemplate", () => {
  it("substitui placeholders conhecidos", () => {
    const msg = renderTemplate("Olá, {{primeiro_nome}}! Sua última estadia: {{ultima_estada}}. Veja: {{link_nps}}", {
      nome: "Maria Silva",
      ultima_estada: "05/07/2026",
      link_nps: "https://x/nps/t",
    });
    expect(msg).toBe("Olá, Maria! Sua última estadia: 05/07/2026. Veja: https://x/nps/t");
  });

  it("mantém placeholder desconhecido intacto", () => {
    expect(renderTemplate("{{desconhecido}} ok", {})).toBe("{{desconhecido}} ok");
  });

  it("funciona sem nome (fallback educado)", () => {
    expect(renderTemplate("Olá, {{primeiro_nome}}!", {})).toBe("Olá, tudo bem!");
  });
});
