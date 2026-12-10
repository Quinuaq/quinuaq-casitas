import { createFileRoute } from "@tanstack/react-router";
import { getCasita } from "@/lib/casitas";
import { generateICalFeed, type ICalExportEvent } from "@/lib/ical-generator";
import { createServerSupabase } from "@/lib/supabase-config";

/**
 * Feed iCal de exportación: /api/ical/<casita>.ics?canal=airbnb|booking
 * Con `canal`, no se le devuelven a ese canal sus propios bloqueos importados.
 * No contiene datos personales (solo fechas ocupadas).
 */
export const Route = createFileRoute("/api/ical/$casitaId")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const casitaId = String(params.casitaId).replace(/\.ics$/i, "");
        if (!getCasita(casitaId)) {
          return new Response("Casita no encontrada", { status: 404 });
        }

        const canal = new URL(request.url).searchParams.get("canal");
        const exclude =
          canal === "airbnb" ? "airbnb_ical" : canal === "booking" ? "booking_ical" : null;

        const db = createServerSupabase();
        const { data, error } = await db.rpc("get_ical_events", {
          p_casita_id: casitaId,
          p_exclude_source: exclude,
        });
        if (error) {
          console.error("[api/ical]", error);
          return new Response("No se pudo generar el calendario", { status: 500 });
        }

        return new Response(generateICalFeed(casitaId, (data ?? []) as ICalExportEvent[]), {
          headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": `inline; filename="quinuaq-${casitaId}.ics"`,
            "Cache-Control": "public, max-age=600",
          },
        });
      },
    },
  },
});
