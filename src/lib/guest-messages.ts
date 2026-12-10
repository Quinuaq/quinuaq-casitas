import { BUSINESS, MAPS_URL, REVIEWS_URL } from "./public-site";

export type GuestMessageKind = "confirmacion" | "recordatorio" | "resena";

export const GUEST_MESSAGE_LABEL: Record<GuestMessageKind, string> = {
  confirmacion: "Confirmación de reserva",
  recordatorio: "Recordatorio de llegada",
  resena: "Pedido de reseña",
};

export interface GuestMessageReservation {
  id: string;
  guest_name: string;
  guest_phone: string;
  guest_email?: string | null;
  check_in: string;
  check_out: string;
  nights: number;
  guests_count: number;
  total_price: number;
  paid_amount: number;
  arrival_time?: string | null;
}

function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** Texto de cada mensaje. Se usa igual en el correo y en WhatsApp. */
export function buildGuestMessage(
  kind: GuestMessageKind,
  r: GuestMessageReservation,
  casitaName: string,
): { subject: string; text: string } {
  const name = firstName(r.guest_name);
  const balance = Math.max(0, Number(r.total_price) - Number(r.paid_amount));
  const firma = `Equipo de ${BUSINESS.tradeName}\nWhatsApp ${BUSINESS.phone}`;

  if (kind === "confirmacion") {
    return {
      subject: `Tu reserva ${r.id} está confirmada · ${BUSINESS.tradeName}`,
      text: [
        `Hola ${name}:`,
        "",
        `Recibimos tu adelanto y tu reserva está confirmada.`,
        "",
        `Reserva: ${r.id}`,
        `Alojamiento: ${casitaName}`,
        `Llegada: ${longDate(r.check_in)} (desde las 14:00)`,
        `Salida: ${longDate(r.check_out)} (hasta las 12:00)`,
        `Huéspedes: ${r.guests_count} · ${r.nights} ${r.nights === 1 ? "noche" : "noches"}`,
        `Total: S/ ${r.total_price} · Pagado: S/ ${r.paid_amount}${balance > 0 ? ` · Saldo al llegar: S/ ${balance}` : ""}`,
        "",
        `Cómo llegar: ${MAPS_URL}`,
        "",
        "Si cambian tus planes o necesitas algo, respóndenos por aquí.",
        "",
        firma,
      ].join("\n"),
    };
  }

  if (kind === "recordatorio") {
    return {
      subject: `Te esperamos el ${longDate(r.check_in)} · ${BUSINESS.tradeName}`,
      text: [
        `Hola ${name}:`,
        "",
        `Te esperamos el ${longDate(r.check_in)} en ${casitaName}. El check-in es desde las 14:00.`,
        "",
        `Dirección: ${BUSINESS.address}`,
        `Ubicación en Google Maps: ${MAPS_URL}`,
        "En las noches hace frío en Quinua: trae abrigo.",
        balance > 0
          ? `Saldo pendiente al llegar: S/ ${balance} (Yape, Plin, transferencia o efectivo).`
          : "",
        "",
        "¿A qué hora piensas llegar? Así te recibimos.",
        "",
        firma,
      ]
        .filter((line, i, all) => line !== "" || all[i - 1] !== "")
        .join("\n"),
    };
  }

  return {
    subject: `Gracias por tu visita · ${BUSINESS.tradeName}`,
    text: [
      `Hola ${name}:`,
      "",
      `Gracias por quedarte en ${casitaName}. Esperamos que hayas descansado.`,
      "",
      "Tu opinión ayuda a otros viajeros y a los jóvenes que se forman con nosotros. ¿Nos dejarías una reseña en Google? Toma un minuto:",
      REVIEWS_URL,
      "",
      "Y si algo no estuvo bien, cuéntanos directamente para mejorarlo.",
      "",
      firma,
    ].join("\n"),
  };
}

/** Enlace de WhatsApp al número del huésped (asume Perú si son 9 dígitos que empiezan en 9). */
export function guestWhatsAppLink(phone: string, text: string): string | null {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 9 && digits.startsWith("9")) digits = `51${digits}`;
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
