/**
 * Parser/serializer iCal mínimo (RFC 5545 enxuto).
 * Suporta: unfolding de linhas, DTSTART/DTEND em VALUE=DATE ou DATE-TIME,
 * SUMMARY. Sem dependências — suficiente para canais OTA (Booking/Airbnb).
 */

export type IcalEvent = { summary: string; checkin: string; checkout: string; uid?: string; status?: string };

const toISODate = (raw: string): string | null => {
  const s = raw.trim();
  const mDate = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (mDate) return `${mDate[1]}-${mDate[2]}-${mDate[3]}`;
  const mDt = s.match(/^(\d{4})(\d{2})(\d{2})[T ](\d{2})(\d{2})(\d{2})/);
  if (mDt) return `${mDt[1]}-${mDt[2]}-${mDt[3]}`;
  return null;
};

/** Desdobra continuações (linhas que começam com espaço ou tab) e devolve linhas lógicas. */
export function unfold(ics: string): string[] {
  const physical = ics.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const logical: string[] = [];
  for (const line of physical) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && logical.length) {
      logical[logical.length - 1] += line.slice(1);
    } else {
      logical.push(line);
    }
  }
  return logical;
}

export function parseIcs(ics: string): IcalEvent[] {
  const events: IcalEvent[] = [];
  let cur: { summary?: string; checkin?: string; checkout?: string; uid?: string; status?: string } | null = null;
  for (const raw of unfold(ics)) {
    const line = raw.trim();
    if (/^BEGIN:VEVENT\b/i.test(line)) { cur = {}; continue; }
    if (/^END:VEVENT\b/i.test(line)) {
      if (cur?.checkin && cur?.checkout && cur.checkout > cur.checkin) {
        events.push({ summary: cur.summary ?? "Reserva de canal", checkin: cur.checkin, checkout: cur.checkout, uid: cur.uid, status: cur.status });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const sep = line.indexOf(":");
    if (sep < 0) continue;
    const left = line.slice(0, sep).toUpperCase();
    const value = line.slice(sep + 1);
    if (left.startsWith("SUMMARY")) cur.summary = value.replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\n/gi, " ").trim();
    else if (left.startsWith("UID")) cur.uid = value.trim();
    else if (left.startsWith("STATUS")) cur.status = value.trim().toUpperCase();
    else if (left.startsWith("DTSTART")) cur.checkin = toISODate(value) ?? cur.checkin;
    else if (left.startsWith("DTEND")) cur.checkout = toISODate(value) ?? cur.checkout;
  }
  return events;
}

/** Gera um VCALENDAR só com bloqueios de ocupação (sem PII de hóspedes). */
export function buildBusyIcs(reservas: { id: number | string; checkin: string; checkout: string }[], nome = "Pousada do Sossego"): string {
  const esc = (s: string) => s.replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
  const dateCompact = (d: string) => d.replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Pousada do Sossego//Gestao//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(nome)} — Ocupação`,
  ];
  for (const r of reservas) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:reserva-${r.id}@pousada-sossego`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateCompact(r.checkin)}`,
      `DTEND;VALUE=DATE:${dateCompact(r.checkout)}`,
      `SUMMARY:${esc("Ocupado — reserva #" + r.id)}`,
      "TRANSP:OPAQUE",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
