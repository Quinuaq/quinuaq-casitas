import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createServerSupabase } from "./supabase-config";
import { BUSINESS } from "./public-site";

const complaintSchema = z.object({
  type: z.enum(["reclamo", "queja"]),
  name: z.string().trim().min(3).max(160),
  docType: z.enum(["DNI", "CE", "Pasaporte", "RUC", "Otro"]),
  docNumber: z.string().trim().min(5).max(20),
  address: z.string().trim().min(5).max(250),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().email().max(160),
  isMinor: z.boolean(),
  guardian: z.string().trim().max(160).optional().or(z.literal("")),
  itemType: z.enum(["producto", "servicio"]),
  itemDescription: z.string().trim().min(3).max(500),
  amount: z.number().nonnegative().max(1_000_000).optional(),
  reservationCode: z.string().trim().max(40).optional().or(z.literal("")),
  detail: z.string().trim().min(10).max(3000),
  request: z.string().trim().min(3).max(2000),
  privacyAccepted: z.literal(true),
  turnstileToken: z.string().max(4096).optional(),
});

export type ComplaintInput = z.infer<typeof complaintSchema>;

export interface ComplaintReceipt extends Omit<
  ComplaintInput,
  "privacyAccepted" | "turnstileToken"
> {
  code: string;
  createdAt: string;
  dueDate: string;
  emailSent: boolean;
}

/** Registra una hoja de reclamación y devuelve la constancia (con número y plazo). */
export const submitComplaint = createServerFn({ method: "POST" })
  .validator((data: unknown) => complaintSchema.parse(data))
  .handler(async ({ data }): Promise<ComplaintReceipt> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { verifyTurnstile } = await import("./turnstile.server");
    await verifyTurnstile(data.turnstileToken, getRequest()?.headers.get("cf-connecting-ip"));

    const db = createServerSupabase();
    const { data: rows, error } = await db.rpc("create_complaint", {
      p_type: data.type,
      p_name: data.name,
      p_doc_type: data.docType,
      p_doc_number: data.docNumber,
      p_address: data.address,
      p_phone: data.phone || null,
      p_email: data.email,
      p_is_minor: data.isMinor,
      p_guardian: data.guardian || null,
      p_item_type: data.itemType,
      p_item_description: data.itemDescription,
      p_amount: data.amount ?? null,
      p_reservation_code: data.reservationCode || null,
      p_detail: data.detail,
      p_request: data.request,
    });
    if (error)
      throw new Error(error.message || "No se pudo registrar la hoja. Inténtalo de nuevo.");
    const row = Array.isArray(rows) ? rows[0] : rows;

    const { privacyAccepted: _p, turnstileToken: _t, ...fields } = data;
    const receipt: ComplaintReceipt = {
      ...fields,
      code: row.code,
      createdAt: row.created_at,
      dueDate: String(row.due_date).slice(0, 10),
      emailSent: false,
    };

    const { notifyTeam, sendEmail } = await import("./notify.server");
    const summary = complaintText(receipt);
    receipt.emailSent = await sendEmail(
      receipt.email,
      `Hoja de reclamación ${receipt.code} · ${BUSINESS.tradeName}`,
      summary,
    );
    await notifyTeam(
      `Nueva hoja de reclamación ${receipt.code} (${receipt.type})`,
      [
        `${receipt.name} · ${receipt.email}`,
        `Responder antes del ${receipt.dueDate}`,
        "Panel: https://casitas.quinuaq.com/admin/reclamaciones",
      ],
      { type: "complaint", code: receipt.code },
    );
    return receipt;
  });

/** Texto de la constancia (correo al consumidor y versión imprimible). */
export function complaintText(r: ComplaintReceipt): string {
  return [
    `HOJA DE RECLAMACIÓN N.º ${r.code}`,
    `Fecha: ${new Date(r.createdAt).toLocaleString("es-PE", { timeZone: "America/Lima" })}`,
    "",
    `Proveedor: ${BUSINESS.legalName || BUSINESS.tradeName}${BUSINESS.ruc ? ` · RUC ${BUSINESS.ruc}` : ""}`,
    `Domicilio: ${BUSINESS.address}`,
    "",
    "1. Consumidor",
    `Nombre: ${r.name}`,
    `Documento: ${r.docType} ${r.docNumber}`,
    `Domicilio: ${r.address}`,
    `Teléfono: ${r.phone || "—"} · Correo: ${r.email}`,
    r.isMinor ? `Padre, madre o apoderado: ${r.guardian}` : null,
    "",
    "2. Bien contratado",
    `${r.itemType === "producto" ? "Producto" : "Servicio"}: ${r.itemDescription}`,
    `Monto reclamado: ${r.amount != null ? `S/ ${r.amount}` : "—"}${r.reservationCode ? ` · Reserva ${r.reservationCode}` : ""}`,
    "",
    `3. Detalle del ${r.type}`,
    r.detail,
    "",
    "Pedido del consumidor:",
    r.request,
    "",
    `El proveedor responderá en un plazo máximo de 15 días hábiles (a más tardar el ${r.dueDate}).`,
    "Reclamo: disconformidad relacionada con los productos o servicios.",
    "Queja: disconformidad no relacionada con los productos o servicios, o malestar respecto a la atención al público.",
    "La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
