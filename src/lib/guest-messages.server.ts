import type { SupabaseClient } from "@supabase/supabase-js";
import { getCasita } from "./casitas";
import {
  buildGuestMessage,
  type GuestMessageKind,
  type GuestMessageReservation,
} from "./guest-messages";
import { sendEmail } from "./notify.server";

export type EmailResult = {
  sent: boolean;
  reason?: "sin_correo" | "sin_configuracion" | "ya_enviado" | "error" | "no_encontrada";
};

/**
 * Envía por correo un mensaje al huésped y lo registra en guest_messages.
 * No repite un correo ya enviado del mismo tipo para la misma reserva.
 */
export async function sendGuestEmail(
  db: SupabaseClient,
  reservationId: string,
  kind: GuestMessageKind,
): Promise<EmailResult> {
  if (!process.env.RESEND_API_KEY) return { sent: false, reason: "sin_configuracion" };

  const { data: r } = await db
    .from("reservations")
    .select("*")
    .eq("id", reservationId)
    .maybeSingle();
  if (!r) return { sent: false, reason: "no_encontrada" };
  if (!r.guest_email) return { sent: false, reason: "sin_correo" };

  const { data: previous } = await db
    .from("guest_messages")
    .select("id")
    .eq("reservation_id", reservationId)
    .eq("kind", kind)
    .eq("channel", "email")
    .eq("status", "sent")
    .limit(1);
  if (previous?.length) return { sent: false, reason: "ya_enviado" };

  const casitaName = getCasita(r.casita_id)?.name ?? r.casita_id;
  const msg = buildGuestMessage(kind, r as GuestMessageReservation, casitaName);
  const ok = await sendEmail(r.guest_email, msg.subject, msg.text);

  await db.from("guest_messages").insert({
    reservation_id: reservationId,
    kind,
    channel: "email",
    status: ok ? "sent" : "failed",
    error: ok ? null : "El proveedor de correo no aceptó el envío",
  });
  return ok ? { sent: true } : { sent: false, reason: "error" };
}
