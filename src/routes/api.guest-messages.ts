import { createFileRoute } from "@tanstack/react-router";

/**
 * Mensajes automáticos del día (llamar una vez al día, p. ej. 09:00 de Lima):
 *   POST /api/guest-messages   con cabecera  Authorization: Bearer <CRON_SECRET>
 * Envía por correo los recordatorios de llegada, pedidos de reseña y confirmaciones
 * pendientes. Los huéspedes sin correo aparecen en el panel ("Mensajes para hoy")
 * para enviarles el mensaje por WhatsApp con un clic.
 * Requiere CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY y RESEND_API_KEY.
 */
async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json(
      { error: "Configura CRON_SECRET y SUPABASE_SERVICE_ROLE_KEY en el servidor." },
      { status: 503 },
    );
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { sendGuestEmail } = await import("@/lib/guest-messages.server");
  const db = supabaseAdmin as any;

  const { data: due, error } = await db.rpc("guest_messages_due");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const results: { reservation: string; kind: string; sent: boolean; reason?: string }[] = [];
  for (const item of (due ?? []) as {
    reservation_id: string;
    kind: "confirmacion" | "recordatorio" | "resena";
  }[]) {
    const r = await sendGuestEmail(db, item.reservation_id, item.kind);
    results.push({ reservation: item.reservation_id, kind: item.kind, ...r });
  }
  return Response.json({
    sent: results.filter((r) => r.sent).length,
    pendingWhatsApp: results.filter((r) => r.reason === "sin_correo").length,
    results,
  });
}

export const Route = createFileRoute("/api/guest-messages")({
  server: {
    handlers: {
      POST: async ({ request }) => handle(request),
      GET: async ({ request }) => handle(request),
    },
  },
});
