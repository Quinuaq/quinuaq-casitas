import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, Mail } from "lucide-react";
import type { Reservation } from "@/types/pms";
import { getCasita } from "@/lib/casitas";
import {
  buildGuestMessage,
  guestWhatsAppLink,
  GUEST_MESSAGE_LABEL,
  type GuestMessageKind,
} from "@/lib/guest-messages";
import { getGuestMessages, logWhatsAppMessage, type GuestMessageLog } from "@/lib/supabase-pms";
import { sendGuestEmailFn } from "@/lib/guest-messages.functions";

const KINDS: GuestMessageKind[] = ["confirmacion", "recordatorio", "resena"];

const EMAIL_REASON: Record<string, string> = {
  sin_correo: "La reserva no tiene correo.",
  sin_configuracion: "El envío de correos no está configurado (RESEND_API_KEY).",
  ya_enviado: "Ese correo ya se había enviado.",
  error: "El proveedor de correo rechazó el envío.",
  no_encontrada: "No se encontró la reserva.",
};

/** Mensajes al huésped: WhatsApp con un clic (texto listo) y correo automático. */
export function GuestMessagesPanel({ reservation }: { reservation: Reservation }) {
  const sendEmail = useServerFn(sendGuestEmailFn);
  const [log, setLog] = useState<GuestMessageLog[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const casitaName = getCasita(reservation.casita_id)?.name ?? reservation.casita_id;

  const refresh = () => getGuestMessages(reservation.id).then(setLog);
  useEffect(() => {
    refresh();
  }, [reservation.id]);

  const lastSent = (kind: GuestMessageKind) =>
    log.find((m) => m.kind === kind && m.status === "sent");

  const openWhatsApp = async (kind: GuestMessageKind) => {
    const { text } = buildGuestMessage(kind, reservation, casitaName);
    const link = guestWhatsAppLink(reservation.guest_phone, text);
    if (!link) {
      setNote("El teléfono de la reserva no parece válido para WhatsApp.");
      return;
    }
    window.open(link, "_blank", "noopener,noreferrer");
    await logWhatsAppMessage(reservation.id, kind);
    refresh();
  };

  const emailIt = async (kind: GuestMessageKind) => {
    setBusy(kind);
    setNote(null);
    try {
      const result = await sendEmail({ data: { reservationId: reservation.id, kind } });
      setNote(
        result.sent
          ? `Correo enviado a ${reservation.guest_email}.`
          : EMAIL_REASON[result.reason ?? "error"],
      );
      refresh();
    } catch (err: any) {
      setNote(err?.message || "No se pudo enviar el correo.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <h4 className="text-xs uppercase tracking-wider text-[#5f6b63] font-medium">
        Mensajes al huésped
      </h4>
      <ul className="divide-y divide-[#1B1917]/10 border border-[#1B1917]/10">
        {KINDS.map((kind) => {
          const sent = lastSent(kind);
          return (
            <li
              key={kind}
              className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm"
            >
              <div>
                <span className="font-medium">{GUEST_MESSAGE_LABEL[kind]}</span>
                <span className="block text-xs text-[#5f6b63]">
                  {sent
                    ? `Enviado por ${sent.channel === "email" ? "correo" : "WhatsApp"} el ${new Date(sent.created_at).toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "short", timeStyle: "short" })}`
                    : "Sin enviar"}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openWhatsApp(kind)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1f7a4d] hover:bg-[#17603c] text-white text-xs rounded"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
                {reservation.guest_email && (
                  <button
                    type="button"
                    onClick={() => emailIt(kind)}
                    disabled={busy === kind}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#10271C] text-[#10271C] text-xs rounded disabled:opacity-50"
                  >
                    <Mail className="w-3.5 h-3.5" /> {busy === kind ? "Enviando…" : "Correo"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {note && (
        <p role="status" className="text-xs text-[#5f6b63]">
          {note}
        </p>
      )}
    </div>
  );
}
