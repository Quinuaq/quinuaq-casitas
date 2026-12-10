import { getCasita } from "./casitas";

/** Evento tal como lo devuelve la función SQL get_ical_events (fin exclusivo). */
export interface ICalExportEvent {
  uid: string;
  start_date: string; // YYYY-MM-DD
  end_date_exclusive: string; // YYYY-MM-DD
  kind: "reservation" | "block";
}

function toICalDate(dateStr: string): string {
  return String(dateStr).slice(0, 10).replace(/-/g, "");
}

function nowStamp(): string {
  return new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/**
 * Feed iCal (RFC 5545) para Airbnb y Booking.com.
 * No incluye nombres ni datos de huéspedes: solo qué noches están ocupadas.
 */
export function generateICalFeed(casitaId: string, events: ICalExportEvent[]): string {
  const casitaName = getCasita(casitaId)?.name || casitaId;
  const dtStamp = nowStamp();

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//QuinuaQ Casitas//Hospitality OS//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:QuinuaQ Casitas - ${casitaName}`,
    "X-WR-TIMEZONE:America/Lima",
  ];

  for (const ev of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.uid}@casitas.quinuaq.com`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${toICalDate(ev.start_date)}`,
      `DTEND;VALUE=DATE:${toICalDate(ev.end_date_exclusive)}`,
      `SUMMARY:${ev.kind === "reservation" ? "Reservado - QuinuaQ" : "No disponible - QuinuaQ"}`,
      "STATUS:CONFIRMED",
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
