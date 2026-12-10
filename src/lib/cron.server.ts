/**
 * Tareas programadas en una sola llamada (cada hora):
 *   1. Caducar solicitudes web sin adelanto (48 h).
 *   2. Sincronizar calendarios de Airbnb y Booking.
 *   3. Una vez al día (09:00 de Lima) o si se fuerza: correos de confirmación,
 *      recordatorio de llegada y pedido de reseña.
 * Requiere SUPABASE_SERVICE_ROLE_KEY (y RESEND_API_KEY para los correos).
 */
export async function runScheduledTasks(options: { forceMessages?: boolean } = {}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { syncAllChannels } = await import("./ical-importer");
  const { sendGuestEmail } = await import("./guest-messages.server");
  const db = supabaseAdmin as any;
  const summary: Record<string, unknown> = {};

  const { data: expired, error: expErr } = await db.rpc("expire_stale_web_requests", {
    p_hours: 48,
  });
  summary.expired = expErr ? `error: ${expErr.message}` : expired;

  try {
    const results = await syncAllChannels(db);
    summary.sync = {
      ok: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
    };
  } catch (err: any) {
    summary.sync = `error: ${err?.message}`;
  }

  const limaHour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Lima",
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
  );
  if (options.forceMessages || limaHour === 9) {
    const { data: due, error } = await db.rpc("guest_messages_due");
    if (error) {
      summary.messages = `error: ${error.message}`;
    } else {
      let sent = 0;
      let withoutEmail = 0;
      for (const item of (due ?? []) as {
        reservation_id: string;
        kind: "confirmacion" | "recordatorio" | "resena";
      }[]) {
        const r = await sendGuestEmail(db, item.reservation_id, item.kind);
        if (r.sent) sent++;
        if (r.reason === "sin_correo") withoutEmail++;
      }
      summary.messages = { sent, pendingWhatsApp: withoutEmail };
    }
  } else {
    summary.messages = "solo a las 09:00 (hora de Lima)";
  }
  return summary;
}
