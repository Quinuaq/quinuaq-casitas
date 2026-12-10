import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "./admin-middleware";

/** Envía (o reintenta) un correo al huésped desde el panel. */
export const sendGuestEmailFn = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .validator((data: unknown) =>
    z
      .object({
        reservationId: z.string().min(3).max(40),
        kind: z.enum(["confirmacion", "recordatorio", "resena"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { sendGuestEmail } = await import("./guest-messages.server");
    return sendGuestEmail(context.db, data.reservationId, data.kind);
  });
