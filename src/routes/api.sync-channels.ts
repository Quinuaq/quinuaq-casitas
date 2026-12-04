import { createFileRoute } from "@tanstack/react-router";
import { syncAllChannels } from "@/lib/ical-importer";

/**
 * Sincronización automática para un cron externo (p. ej. cada 30 minutos):
 *   POST /api/sync-channels   con cabecera  Authorization: Bearer <CRON_SECRET>
 * Requiere las variables de entorno CRON_SECRET y SUPABASE_SERVICE_ROLE_KEY
 * en el servidor (Cloudflare → Settings → Variables and Secrets).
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
  try {
    const results = await syncAllChannels(supabaseAdmin as any);
    return Response.json({
      ok: results.every((r) => r.success),
      synced: results.length,
      results,
    });
  } catch (err: any) {
    console.error("[api/sync-channels]", err);
    return Response.json({ error: err?.message || "Error al sincronizar" }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/sync-channels")({
  server: {
    handlers: {
      POST: async ({ request }) => handle(request),
      GET: async ({ request }) => handle(request),
    },
  },
});
