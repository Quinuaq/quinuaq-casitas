import { createFileRoute } from "@tanstack/react-router";

/**
 * Tarea programada única para un cron externo (cada hora, p. ej. cron-job.org):
 *   POST /api/cron        con cabecera  Authorization: Bearer <CRON_SECRET>
 *   POST /api/cron?mensajes=1   fuerza el envío de los correos del día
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
  const { runScheduledTasks } = await import("@/lib/cron.server");
  const force = new URL(request.url).searchParams.get("mensajes") === "1";
  try {
    return Response.json(await runScheduledTasks({ forceMessages: force }));
  } catch (err: any) {
    console.error("[api/cron]", err);
    return Response.json(
      { error: err?.message || "Error en la tarea programada" },
      { status: 500 },
    );
  }
}

export const Route = createFileRoute("/api/cron")({
  server: {
    handlers: {
      POST: async ({ request }) => handle(request),
      GET: async ({ request }) => handle(request),
    },
  },
});
