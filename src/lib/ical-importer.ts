import type { SupabaseClient } from "@supabase/supabase-js";
import { addDaysISO, limaTodayISO } from "./stay-dates";

export type OtaSource = "airbnb_ical" | "booking_ical";

export interface ParsedEvent {
  startDate: string; // YYYY-MM-DD, primera noche
  endDate: string; // YYYY-MM-DD, EXCLUSIVO (día de salida, como en iCal)
  summary: string;
}

export interface SyncResult {
  casitaId: string;
  source: OtaSource;
  success: boolean;
  count: number;
  conflicts: string[];
  error?: string;
}

function toISO(raw: string): string {
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

/**
 * Lector de iCal tolerante con lo que envían Airbnb y Booking:
 * líneas plegadas, DTSTART con TZID o con hora, DTEND ausente y eventos cancelados.
 */
export function parseICalText(icalText: string): ParsedEvent[] {
  const unfolded = icalText.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
  const events: ParsedEvent[] = [];

  for (const chunk of unfolded.split("BEGIN:VEVENT").slice(1)) {
    const block = chunk.split("END:VEVENT")[0];
    const field = (name: string) =>
      block.match(new RegExp(`^${name}(?:;[^:\\n]*)?:(.*)$`, "m"))?.[1]?.trim();

    if (field("STATUS")?.toUpperCase() === "CANCELLED") continue;

    const start = field("DTSTART")?.match(/^(\d{8})/)?.[1];
    if (!start) continue;
    const startDate = toISO(start);

    const end = field("DTEND")?.match(/^(\d{8})/)?.[1];
    let endDate = end ? toISO(end) : addDaysISO(startDate, 1);
    if (endDate <= startDate) endDate = addDaysISO(startDate, 1);

    const summary = (field("SUMMARY") || "Reserva externa").replace(/\\,/g, ",").slice(0, 120);
    events.push({ startDate, endDate, summary });
  }
  return events;
}

/**
 * Descarga el calendario de una OTA y reemplaza los bloqueos de esa fuente.
 * Se ejecuta en el servidor (en el navegador lo impediría CORS).
 * Si la descarga o la inserción fallan, los bloqueos anteriores se conservan.
 * Detecta reservas directas que se cruzan con el calendario externo (posible overbooking).
 */
export async function syncOTAFeed(
  db: SupabaseClient,
  casitaId: string,
  feedUrl: string,
  source: OtaSource,
): Promise<SyncResult> {
  const result: SyncResult = { casitaId, source, success: false, count: 0, conflicts: [] };
  try {
    if (!/^https:\/\//i.test(feedUrl))
      throw new Error("La URL del calendario debe empezar por https://");

    const response = await fetch(feedUrl, {
      headers: { "User-Agent": "QuinuaQ-Hospitality-Bot/1.0", Accept: "text/calendar" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`El canal respondió HTTP ${response.status}`);

    const text = await response.text();
    if (!text.includes("BEGIN:VCALENDAR"))
      throw new Error("La URL no devolvió un calendario iCal válido");

    const today = limaTodayISO();
    const events = parseICalText(text).filter((ev) => ev.endDate > today);
    const label = source === "airbnb_ical" ? "Airbnb" : "Booking";

    // 1. Bloqueos actuales de esta fuente (se borran solo si lo nuevo se guardó bien)
    const { data: previous, error: prevErr } = await db
      .from("date_blocks")
      .select("id")
      .eq("casita_id", casitaId)
      .eq("source", source);
    if (prevErr) throw new Error(prevErr.message);

    // 2. Insertar los nuevos (date_blocks.end_date es inclusivo → DTEND - 1)
    if (events.length > 0) {
      const { error: insErr } = await db.from("date_blocks").insert(
        events.map((ev) => ({
          casita_id: casitaId,
          start_date: ev.startDate,
          end_date: addDaysISO(ev.endDate, -1),
          reason: `${label}: ${ev.summary}`,
          source,
        })),
      );
      if (insErr) throw new Error(insErr.message);
    }

    // 3. Borrar los anteriores
    const oldIds = (previous ?? []).map((row: { id: string }) => row.id);
    if (oldIds.length > 0) {
      const { error: delErr } = await db.from("date_blocks").delete().in("id", oldIds);
      if (delErr) throw new Error(delErr.message);
    }

    // 4. ¿Alguna reserva directa se cruza con una reserva real del canal?
    //    Las OTAs también exportan como "No disponible" las fechas que les enviamos
    //    nosotros; esas no cuentan. Solo Airbnb distingue sus reservas ("Reserved").
    const realBookings = events.filter((ev) => /reserved|reservado|booked/i.test(ev.summary));
    if (realBookings.length > 0) {
      const { data: active } = await db
        .from("reservations")
        .select("id, check_in, check_out, source")
        .eq("casita_id", casitaId)
        .neq("status", "cancelled")
        .gt("check_out", today);
      for (const r of active ?? []) {
        if (r.source === "airbnb" || r.source === "booking") continue;
        if (realBookings.some((ev) => ev.startDate < r.check_out && ev.endDate > r.check_in)) {
          result.conflicts.push(r.id);
        }
      }
    }

    result.success = true;
    result.count = events.length;
  } catch (err: any) {
    console.error(`[syncOTAFeed] ${casitaId} ${source}:`, err);
    result.error =
      err?.name === "TimeoutError"
        ? "El canal tardó demasiado en responder"
        : err?.message || "Error al sincronizar";
  }

  await db.from("sync_logs").insert({
    casita_id: casitaId,
    source,
    status: !result.success ? "error" : result.conflicts.length ? "warning" : "success",
    events_count: result.count,
    error_message: result.error
      ? result.error
      : result.conflicts.length
        ? `Posible overbooking con: ${result.conflicts.join(", ")}`
        : null,
  });

  return result;
}

/** Sincroniza Airbnb y Booking de una casita (o de todas si no se indica). */
export async function syncAllChannels(
  db: SupabaseClient,
  casitaId?: string,
): Promise<SyncResult[]> {
  let query = db
    .from("casitas")
    .select("id, airbnb_ical_url, booking_ical_url")
    .eq("is_active", true);
  if (casitaId) query = query.eq("id", casitaId);
  const { data: casitas, error } = await query;
  if (error) throw new Error(error.message);

  const results: SyncResult[] = [];
  for (const c of casitas ?? []) {
    if (c.airbnb_ical_url)
      results.push(await syncOTAFeed(db, c.id, c.airbnb_ical_url, "airbnb_ical"));
    if (c.booking_ical_url)
      results.push(await syncOTAFeed(db, c.id, c.booking_ical_url, "booking_ical"));
  }
  return results;
}
