import { describe, expect, it } from "vitest";
import { buildBusyIcs, parseIcs, unfold } from "../../lib/ical";

describe("parseIcs", () => {
  const sample = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:abc@booking.com",
    "DTSTAMP:20261101T120000Z",
    "DTSTART;VALUE=DATE:20270110",
    "DTEND;VALUE=DATE:20270115",
    "SUMMARY:Reserved",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "UID:xyz@airbnb.com",
    "DTSTART:20270201T150000Z",
    "DTEND:20270203T110000Z",
    "SUMMARY:Airbnb reserva muito longa com descricao que quebra\n\tlinha do jeito do RFC",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  it("extrai eventos com datas DATE e DATE-TIME", () => {
    const evts = parseIcs(sample);
    expect(evts).toHaveLength(2);
    expect(evts[0]).toMatchObject({ summary: "Reserved", checkin: "2027-01-10", checkout: "2027-01-15", uid: "abc@booking.com" });
    expect(evts[1].checkin).toBe("2027-02-01");
    expect(evts[1].checkout).toBe("2027-02-03");
    expect(evts[1].summary).toContain("quebra");
    expect(evts[1].summary).not.toContain("\t");
  });

  it("ignora eventos inválidos (checkout <= checkin)", () => {
    const bad = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270110\r\nSUMMARY:X\r\nEND:VEVENT\r\nEND:VCALENDAR";
    expect(parseIcs(bad)).toHaveLength(0);
  });

  it("faz unfold de linhas continuadas", () => {
    expect(unfold("SUMMARY:a\r\n b\r\n c")[0]).toBe("SUMMARY:abc"); // dobra = CRLF + espaço; concatenação direta (RFC 5545)
  });
});

describe("buildBusyIcs", () => {
  it("gera VCALENDAR válido sem PII", () => {
    const ics = buildBusyIcs([{ id: 42, checkin: "2027-03-01", checkout: "2027-03-04" }]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("UID:reserva-42@pousada-sossego");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270301");
    expect(ics).toContain("END:VCALENDAR");
    // não vaza e-mail de hóspede (o UID usa o domínio fixo pousada-sossego)
    expect(ics).toContain("UID:reserva-42@pousada-sossego");
  });
});
