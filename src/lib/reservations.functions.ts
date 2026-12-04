import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createGuestBooking } from "./supabase-pms";

const reservationSchema = z.object({
  casita_id: z.string().min(1).max(60),
  casita_name: z.string().max(120).optional(),
  guest_name: z.string().trim().min(2).max(120),
  guest_phone: z.string().trim().min(6).max(40),
  guest_email: z.string().email().max(160).optional().or(z.literal("")),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guests: z.number().int().min(1).max(20),
  message: z.string().max(1000).optional().or(z.literal("")),
  privacy_accepted: z.literal(true, {
    error: "Debes aceptar el aviso de privacidad para enviar la solicitud.",
  }),
  turnstile_token: z.string().max(4096).optional(),
});

/**
 * Crea la solicitud de reserva. El precio NO viene del navegador: lo calcula la
 * base de datos (función create_web_reservation), que además comprueba la
 * disponibilidad. Si algo falla se lanza un error y el huésped lo ve.
 */
export const createReservation = createServerFn({ method: "POST" })
  .validator((data: unknown) => reservationSchema.parse(data))
  .handler(async ({ data }) => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { verifyTurnstile } = await import("./turnstile.server");
    await verifyTurnstile(data.turnstile_token, getRequest()?.headers.get("cf-connecting-ip"));

    const result = await createGuestBooking({
      casitaId: data.casita_id,
      guestName: data.guest_name,
      guestPhone: data.guest_phone,
      guestEmail: data.guest_email || undefined,
      checkIn: data.check_in,
      checkOut: data.check_out,
      guestsCount: data.guests,
      notes: data.message || undefined,
    });
    // Aviso al equipo (Telegram, correo o webhook, si están configurados).
    const { notifyTeam } = await import("./notify.server");
    await notifyTeam(
      `Nueva solicitud ${result.reservationCode} · ${data.casita_name ?? data.casita_id}`,
      [
        `Huésped: ${data.guest_name} · ${data.guest_phone}${data.guest_email ? ` · ${data.guest_email}` : ""}`,
        `Fechas: ${data.check_in} → ${data.check_out} (${result.nights} noches) · ${data.guests} personas`,
        `Total: S/ ${result.totalPrice} · Adelanto sugerido: S/ ${Math.round(result.totalPrice * 0.5)}`,
        data.message ? `Mensaje: ${data.message}` : "",
        "Panel: https://casitas.quinuaq.com/admin/reservas",
      ].filter(Boolean),
      { type: "reservation", code: result.reservationCode, ...data, turnstile_token: undefined },
    );

    return {
      id: result.reservationCode,
      reservationCode: result.reservationCode,
      totalPrice: result.totalPrice,
      nights: result.nights,
    };
  });
