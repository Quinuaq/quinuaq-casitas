import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "./admin-middleware";
import { syncAllChannels } from "./ical-importer";

/** Sincroniza ahora los calendarios de Airbnb/Booking (botón del panel). */
export const syncChannelsNow = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((data: unknown) =>
    z.object({ casitaId: z.string().min(1).max(60).optional() }).parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    return syncAllChannels(context.db, data.casitaId);
  });
