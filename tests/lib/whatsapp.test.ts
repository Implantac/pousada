import { describe, expect, it } from "vitest";
import { msgConfirmacaoReserva, whatsappLink } from "../../lib/whatsapp";

describe("whatsappLink", () => {
  it("adiciona DDI 55 para número brasileiro nacional", () => {
    expect(whatsappLink("(43) 99999-0000", "Olá")).toBe(
      "https://wa.me/5543999990000?text=Ol%C3%A1"
    );
  });

  it("preserva número que já tem DDI 55", () => {
    expect(whatsappLink("55 43 99999-0000", "Teste")).toBe(
      "https://wa.me/5543999990000?text=Teste"
    );
  });

  it("remove zero à esquerda do DDD/local", () => {
    expect(whatsappLink("043999990000", "Oi")).toBe(
      "https://wa.me/5543999990000?text=Oi"
    );
  });

  it("retorna null para número incompleto ou vazio", () => {
    expect(whatsappLink("1199", "Oi")).toBeNull();
    expect(whatsappLink("", "Oi")).toBeNull();
    expect(whatsappLink(null, "Oi")).toBeNull();
  });
});

describe("msgConfirmacaoReserva", () => {
  const base = {
    nome: "Maria",
    id: 42,
    checkin: "27/11/2026",
    checkout: "29/11/2026",
    diarias: 2,
    acomodacao: "Suíte Jardim",
    total: "R$ 900,00",
  };

  it("inclui número, período e acomodação", () => {
    const msg = msgConfirmacaoReserva(base);
    expect(msg).toContain("42");
    expect(msg).toContain("27/11/2026");
    expect(msg).toContain("Suíte Jardim");
    expect(msg).toContain("2 diárias");
  });

  it("usa singular para 1 diária", () => {
    expect(msgConfirmacaoReserva({ ...base, diarias: 1 })).toContain("1 diária");
    expect(msgConfirmacaoReserva({ ...base, diarias: 1 })).not.toContain("1 diárias");
  });

  it("inclui pré-check-in apenas quando informado", () => {
    expect(msgConfirmacaoReserva(base)).not.toContain("Pré-check-in");
    expect(
      msgConfirmacaoReserva({ ...base, preCheckinUrl: "https://pousada-sossego.vercel.app/pre-checkin/token" })
    ).toContain("/pre-checkin/token");
  });
});
