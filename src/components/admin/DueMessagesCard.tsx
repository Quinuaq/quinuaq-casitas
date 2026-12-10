import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import type { Reservation } from "@/types/pms";
import { getCasita } from "@/lib/casitas";
import {
  buildGuestMessage,
  guestWhatsAppLink,
  GUEST_MESSAGE_LABEL,
  type GuestMessageKind,
} from "@/lib/guest-messages";
import { getDueGuestMessages, logWhatsAppMessage } from "@/lib/supabase-pms";

/**
 * "Mensajes para hoy": recordatorios de llegada, pedidos de reseña y confirmaciones
 * que aún no se enviaron. Un clic abre WhatsApp con el texto listo y lo marca como enviado.
 */
export function DueMessagesCard() {
  const [items, setItems] = useState<{ kind: GuestMessageKind; reservation: Reservation }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    getDueGuestMessages()
      .then((list) => {
        setItems(list);
        setError(null);
      })
      .catch((err) => setError(err?.message));
  useEffect(() => {
    load();
  }, []);

  if (!error && items.length === 0) return null;

  const send = async (kind: GuestMessageKind, r: Reservation) => {
    const { text } = buildGuestMessage(kind, r, getCasita(r.casita_id)?.name ?? r.casita_id);
    const link = guestWhatsAppLink(r.guest_phone, text);
    if (!link) return;
    window.open(link, "_blank", "noopener,noreferrer");
    await logWhatsAppMessage(r.id, kind);
    load();
  };

  return (
    <section
      className="bg-white border border-[#1B1917]/10 p-5 space-y-3"
      aria-labelledby="due-messages-title"
    >
      <h2 id="due-messages-title" className="font-serif text-xl flex items-center gap-2">
        <MessageCircle className="w-5 h-5 text-[#1f7a4d]" /> Mensajes para hoy
      </h2>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <ul className="divide-y divide-[#1B1917]/10">
        {items.map(({ kind, reservation: r }) => (
          <li
            key={`${r.id}-${kind}`}
            className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
          >
            <div>
              <span className="font-medium">{r.guest_name}</span>
              <span className="text-[#5f6b63]">
                {" "}
                · {GUEST_MESSAGE_LABEL[kind]} · {r.id}
              </span>
              <span className="block text-xs text-[#5f6b63]">
                {getCasita(r.casita_id)?.name ?? r.casita_id} · {r.check_in} → {r.check_out}
              </span>
            </div>
            <button
              type="button"
              onClick={() => send(kind, r)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1f7a4d] hover:bg-[#17603c] text-white text-xs rounded"
            >
              <MessageCircle className="w-3.5 h-3.5" /> Enviar por WhatsApp
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-[#5f6b63]">
        Si configuras el envío de correos, a los huéspedes con correo se les envía automáticamente
        cada mañana.
      </p>
    </section>
  );
}
