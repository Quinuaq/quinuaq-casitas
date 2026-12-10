import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as generatedClient } from "@/integrations/supabase/client";
import type {
  Reservation,
  DateBlock,
  Payment,
  ReservationStatus,
  PaymentMethod,
  PaymentType,
  SyncLog,
} from "@/types/pms";
import { limaTodayISO, limaMonthStartISO } from "./stay-dates";

/**
 * Un único cliente de Supabase para toda la app (navegador y servidor).
 * Antes había dos clientes con la misma sesión, lo que provocaba avisos de
 * "Multiple GoTrueClient instances" y que las server functions no recibieran el token.
 * Los tipos generados por Lovable describen el esquema antiguo, por eso se usa sin tipar.
 */
export const supabase = generatedClient as unknown as SupabaseClient;

/** Convierte un error de Supabase en un mensaje legible. */
function friendlyError(error: { message?: string } | null | undefined, fallback: string): Error {
  const message = error?.message?.trim();
  return new Error(message && !message.startsWith("JWT") ? message : fallback);
}

// -----------------------------------------------------------------------------
// Web pública
// -----------------------------------------------------------------------------

/** Noches ocupadas ('YYYY-MM-DD') de una casita, sin datos personales (RPC). */
export async function getCasitaBlockedDates(casitaId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc("get_occupied_dates", { p_casita_id: casitaId });
  if (error) {
    console.error("[getCasitaBlockedDates]", error);
    return [];
  }
  return ((data as unknown[]) ?? []).map((value) => String(value).slice(0, 10));
}

/** Fechas de feriado ('YYYY-MM-DD') para la tarifa de feriado. */
export async function getHolidays(): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("holidays")
    .select("holiday_date")
    .gte("holiday_date", limaTodayISO(-60));
  if (error) {
    console.warn("[getHolidays]", error);
    return new Set();
  }
  return new Set((data ?? []).map((row: { holiday_date: string }) => row.holiday_date));
}

/**
 * Crea una solicitud de reserva web. La base de datos valida los datos,
 * comprueba la disponibilidad y calcula el precio (no se confía en el navegador).
 */
export async function createGuestBooking(data: {
  casitaId: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  notes?: string;
}): Promise<{ reservationCode: string; totalPrice: number; nights: number }> {
  const { data: rows, error } = await supabase.rpc("create_web_reservation", {
    p_casita_id: data.casitaId,
    p_guest_name: data.guestName,
    p_guest_phone: data.guestPhone,
    p_guest_email: data.guestEmail ?? null,
    p_check_in: data.checkIn,
    p_check_out: data.checkOut,
    p_guests: data.guestsCount,
    p_notes: data.notes ?? null,
  });

  if (error) {
    console.error("[createGuestBooking]", error);
    throw friendlyError(error, "No pudimos registrar tu solicitud. Escríbenos por WhatsApp.");
  }

  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row?.reservation_code) {
    throw new Error("No pudimos registrar tu solicitud. Escríbenos por WhatsApp.");
  }
  return {
    reservationCode: row.reservation_code,
    totalPrice: Number(row.total_price),
    nights: Number(row.nights),
  };
}

// -----------------------------------------------------------------------------
// Panel de administración (requiere sesión de un usuario en admin_users)
// -----------------------------------------------------------------------------

export async function getAdminReservations(): Promise<Reservation[]> {
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw friendlyError(error, "No se pudieron cargar las reservas.");
  return (data as Reservation[]) ?? [];
}

export async function getAdminDateBlocks(): Promise<DateBlock[]> {
  const { data, error } = await supabase
    .from("date_blocks")
    .select("*")
    .order("start_date", { ascending: true });
  if (error) throw friendlyError(error, "No se pudieron cargar los bloqueos.");
  return (data as DateBlock[]) ?? [];
}

/** endDate es INCLUSIVO: última noche bloqueada. */
export async function createAdminDateBlock(data: {
  casitaId: string;
  startDate: string;
  endDate: string;
  reason: string;
}): Promise<{ id: string }> {
  const { data: row, error } = await supabase
    .from("date_blocks")
    .insert({
      casita_id: data.casitaId,
      start_date: data.startDate,
      end_date: data.endDate,
      reason: data.reason,
      source: "admin",
    })
    .select("id")
    .single();
  if (error) throw friendlyError(error, "No se pudo crear el bloqueo.");
  return { id: row.id };
}

export async function deleteAdminDateBlock(id: string): Promise<void> {
  const { error } = await supabase.from("date_blocks").delete().eq("id", id);
  if (error) throw friendlyError(error, "No se pudo eliminar el bloqueo.");
}

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus,
  notes?: string,
): Promise<void> {
  const updates: Record<string, unknown> = { status };
  if (notes !== undefined) updates.notes = notes;
  const { error } = await supabase.from("reservations").update(updates).eq("id", id);
  if (error) throw friendlyError(error, "No se pudo actualizar la reserva.");
}

/** Crea una reserva desde el panel (teléfono, WhatsApp o walk-in). */
export async function createAdminReservation(data: {
  casitaId: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  totalPrice: number;
  source: "admin_manual" | "whatsapp_direct" | "walkin";
  status?: ReservationStatus;
  arrivalTime?: string;
  notes?: string;
}): Promise<{ reservationCode: string }> {
  const { data: row, error } = await supabase
    .from("reservations")
    .insert({
      casita_id: data.casitaId,
      guest_name: data.guestName.trim(),
      guest_phone: data.guestPhone.trim(),
      guest_email: data.guestEmail?.trim() || null,
      check_in: data.checkIn,
      check_out: data.checkOut,
      guests_count: data.guestsCount,
      total_price: data.totalPrice,
      paid_amount: 0,
      status: data.status ?? "pending",
      source: data.source,
      arrival_time: data.arrivalTime || null,
      notes: data.notes?.trim() || null,
    })
    .select("id")
    .single();
  if (error) throw friendlyError(error, "No se pudo crear la reserva.");
  return { reservationCode: row.id };
}

/** Walk-in: el huésped ya está en recepción, entra directo como "En estadía". */
export async function createWalkinBooking(data: {
  casitaId: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  totalPrice: number;
  arrivalTime: string;
  notes?: string;
}): Promise<{ reservationCode: string }> {
  return createAdminReservation({ ...data, source: "walkin", status: "checked_in" });
}

/**
 * Registra un pago. `paid_amount` y el paso de "pendiente" a "confirmada"
 * los calcula la base de datos (trigger), así no hay carreras ni estados incorrectos.
 */
export async function recordReservationPayment(data: {
  reservationId: string;
  amount: number;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  transactionRef?: string;
  notes?: string;
}): Promise<void> {
  const { error } = await supabase.from("payments").insert({
    reservation_id: data.reservationId,
    amount: Math.abs(data.amount),
    payment_type: data.paymentType,
    payment_method: data.paymentMethod,
    transaction_ref: data.transactionRef || null,
    notes: data.notes || null,
  });
  if (error) throw friendlyError(error, "No se pudo registrar el pago.");
}

export async function getReservationPayments(reservationId: string): Promise<Payment[]> {
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .eq("reservation_id", reservationId)
    .order("created_at", { ascending: true });
  if (error) throw friendlyError(error, "No se pudieron cargar los pagos.");
  return (data as Payment[]) ?? [];
}

/** Ingresos cobrados este mes (por fecha de pago, hora de Lima). Los reembolsos restan. */
export async function getMonthRevenue(): Promise<number> {
  const monthStart = `${limaMonthStartISO()}T00:00:00-05:00`;
  const { data, error } = await supabase
    .from("payments")
    .select("amount, payment_type")
    .gte("created_at", monthStart);
  if (error) throw friendlyError(error, "No se pudieron cargar los ingresos.");
  return (data ?? []).reduce(
    (sum: number, p: { amount: number; payment_type: PaymentType }) =>
      sum + (p.payment_type === "reembolso" ? -Number(p.amount) : Number(p.amount)),
    0,
  );
}

/** Ocupación de hoy (fecha de Lima). */
export async function getTodayOccupancy(): Promise<{
  staying: Reservation[];
  arriving: Reservation[];
  departing: Reservation[];
}> {
  const today = limaTodayISO();
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .neq("status", "cancelled")
    .lte("check_in", today)
    .gte("check_out", today);
  if (error) throw friendlyError(error, "No se pudo cargar la ocupación de hoy.");

  const res = (data as Reservation[]) ?? [];
  return {
    staying: res.filter((r) => r.check_in < today && r.check_out > today),
    arriving: res.filter((r) => r.check_in === today),
    departing: res.filter((r) => r.check_out === today),
  };
}

export async function updateCasitaICalUrls(
  casitaId: string,
  airbnbUrl: string,
  bookingUrl: string,
) {
  for (const url of [airbnbUrl, bookingUrl]) {
    if (url && !/^https:\/\//i.test(url.trim())) {
      throw new Error("Los enlaces iCal deben empezar por https://");
    }
  }
  const { error } = await supabase
    .from("casitas")
    .update({
      airbnb_ical_url: airbnbUrl.trim() || null,
      booking_ical_url: bookingUrl.trim() || null,
    })
    .eq("id", casitaId);
  if (error) throw friendlyError(error, "No se pudo guardar la configuración.");
}

export async function getRecentSyncLogs(limit = 50): Promise<SyncLog[]> {
  const { data, error } = await supabase
    .from("sync_logs")
    .select("*")
    .order("synced_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.warn("[getRecentSyncLogs]", error);
    return [];
  }
  return (data as SyncLog[]) ?? [];
}

export async function getDBCasitas(): Promise<
  { id: string; airbnb_ical_url: string | null; booking_ical_url: string | null }[]
> {
  const { data, error } = await supabase
    .from("casitas")
    .select("id, airbnb_ical_url, booking_ical_url")
    .order("name", { ascending: true });
  if (error) throw friendlyError(error, "No se pudieron cargar las casitas.");
  return data ?? [];
}

export async function getReservationById(id: string): Promise<Reservation | null> {
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw friendlyError(error, "No se pudo cargar la reserva.");
  return (data as Reservation) ?? null;
}

// -----------------------------------------------------------------------------
// Libro de Reclamaciones (panel)
// -----------------------------------------------------------------------------
export interface Complaint {
  id: string;
  code: string;
  complaint_type: "reclamo" | "queja";
  consumer_name: string;
  consumer_doc_type: string;
  consumer_doc_number: string;
  consumer_address: string;
  consumer_phone: string | null;
  consumer_email: string;
  is_minor: boolean;
  guardian_name: string | null;
  item_type: string;
  item_description: string;
  amount_claimed: number | null;
  reservation_code: string | null;
  detail: string;
  consumer_request: string;
  status: "recibido" | "en_proceso" | "respondido";
  provider_response: string | null;
  responded_at: string | null;
  responded_by: string | null;
  due_date: string;
  created_at: string;
}

export async function getComplaints(): Promise<Complaint[]> {
  const { data, error } = await supabase
    .from("complaints")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw friendlyError(error, "No se pudo cargar el Libro de Reclamaciones.");
  return (data as Complaint[]) ?? [];
}

export async function updateComplaint(
  id: string,
  changes: { status: Complaint["status"]; provider_response: string | null },
): Promise<void> {
  const { error } = await supabase.from("complaints").update(changes).eq("id", id);
  if (error) throw friendlyError(error, "No se pudo guardar la respuesta.");
}

// -----------------------------------------------------------------------------
// Búsqueda de disponibilidad (pública)
// -----------------------------------------------------------------------------
export interface CasitaAvailability {
  casita_id: string;
  available: boolean;
  reason: "ocupada" | "capacidad" | "fecha_pasada" | null;
  nights: number;
  total_price: number | null;
}

export async function searchAvailability(
  checkIn: string,
  checkOut: string,
  guests: number,
): Promise<Map<string, CasitaAvailability>> {
  const { data, error } = await supabase.rpc("search_availability", {
    p_check_in: checkIn,
    p_check_out: checkOut,
    p_guests: guests,
  });
  if (error) throw friendlyError(error, "No pudimos consultar la disponibilidad.");
  return new Map(
    ((data as CasitaAvailability[]) ?? []).map((row) => [
      row.casita_id,
      { ...row, total_price: row.total_price == null ? null : Number(row.total_price) },
    ]),
  );
}

// -----------------------------------------------------------------------------
// Tarifas y feriados (panel)
// -----------------------------------------------------------------------------
export interface CasitaRateRow {
  id: string;
  name: string;
  max_guests: number;
  price_weekday: number;
  price_weekend: number;
  price_holiday: number;
  extra_guest_fee: number;
  is_active: boolean;
  updated_at?: string;
}

export async function getCasitaRates(): Promise<CasitaRateRow[]> {
  const { data, error } = await supabase
    .from("casitas")
    .select(
      "id, name, max_guests, price_weekday, price_weekend, price_holiday, extra_guest_fee, is_active, updated_at",
    )
    .order("name");
  if (error) throw friendlyError(error, "No se pudieron cargar las tarifas.");
  return (data ?? []).map((r: any) => ({
    ...r,
    max_guests: Number(r.max_guests),
    price_weekday: Number(r.price_weekday),
    price_weekend: Number(r.price_weekend),
    price_holiday: Number(r.price_holiday),
    extra_guest_fee: Number(r.extra_guest_fee),
  }));
}

export async function updateCasitaRates(
  id: string,
  rates: Pick<
    CasitaRateRow,
    | "max_guests"
    | "price_weekday"
    | "price_weekend"
    | "price_holiday"
    | "extra_guest_fee"
    | "is_active"
  >,
): Promise<void> {
  const { error } = await supabase.from("casitas").update(rates).eq("id", id);
  if (error) throw friendlyError(error, "No se pudo guardar la tarifa.");
}

export async function getHolidayList(): Promise<{ holiday_date: string; name: string }[]> {
  const { data, error } = await supabase
    .from("holidays")
    .select("holiday_date, name")
    .gte("holiday_date", limaTodayISO(-30))
    .order("holiday_date");
  if (error) throw friendlyError(error, "No se pudieron cargar los feriados.");
  return data ?? [];
}

export async function addHoliday(date: string, name: string): Promise<void> {
  const { error } = await supabase
    .from("holidays")
    .upsert({ holiday_date: date, name: name.trim() });
  if (error) throw friendlyError(error, "No se pudo guardar el feriado.");
}

export async function removeHoliday(date: string): Promise<void> {
  const { error } = await supabase.from("holidays").delete().eq("holiday_date", date);
  if (error) throw friendlyError(error, "No se pudo eliminar el feriado.");
}

// -----------------------------------------------------------------------------
// Mensajes al huésped (panel)
// -----------------------------------------------------------------------------
export interface GuestMessageLog {
  id: string;
  reservation_id: string;
  kind: "confirmacion" | "recordatorio" | "resena";
  channel: "email" | "whatsapp";
  status: "sent" | "failed";
  error: string | null;
  sent_by: string | null;
  created_at: string;
}

export async function getGuestMessages(reservationId: string): Promise<GuestMessageLog[]> {
  const { data, error } = await supabase
    .from("guest_messages")
    .select("*")
    .eq("reservation_id", reservationId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data as GuestMessageLog[]) ?? [];
}

/** Registra un mensaje enviado por WhatsApp desde el panel. */
export async function logWhatsAppMessage(
  reservationId: string,
  kind: GuestMessageLog["kind"],
): Promise<void> {
  const { error } = await supabase
    .from("guest_messages")
    .insert({ reservation_id: reservationId, kind, channel: "whatsapp" });
  if (error) console.warn("[logWhatsAppMessage]", error);
}

/** Mensajes que tocan hoy (recordatorios, reseñas y confirmaciones aún no enviadas). */
export async function getDueGuestMessages(): Promise<
  { kind: GuestMessageLog["kind"]; reservation: Reservation }[]
> {
  const { data, error } = await supabase.rpc("admin_guest_messages_due");
  if (error) throw friendlyError(error, "No se pudieron cargar los mensajes pendientes.");
  const due = (data as { reservation_id: string; kind: GuestMessageLog["kind"] }[]) ?? [];
  if (due.length === 0) return [];
  const { data: res, error: resErr } = await supabase
    .from("reservations")
    .select("*")
    .in("id", [...new Set(due.map((d) => d.reservation_id))]);
  if (resErr) throw friendlyError(resErr, "No se pudieron cargar los mensajes pendientes.");
  const byId = new Map((res as Reservation[]).map((r) => [r.id, r]));
  return due
    .filter((d) => byId.has(d.reservation_id))
    .map((d) => ({ kind: d.kind, reservation: byId.get(d.reservation_id)! }));
}

// -----------------------------------------------------------------------------
// Equipo (solo gerencia)
// -----------------------------------------------------------------------------
export type StaffRole = "gerencia" | "recepcion";
export interface StaffMember {
  user_id: string;
  email: string;
  role: StaffRole;
  require_mfa: boolean;
  has_mfa: boolean;
  created_at: string;
}

export async function listStaff(): Promise<StaffMember[]> {
  const { data, error } = await supabase.rpc("list_staff");
  if (error) throw friendlyError(error, "No se pudo cargar el equipo.");
  return (data as StaffMember[]) ?? [];
}
export async function addStaff(email: string, role: StaffRole): Promise<void> {
  const { error } = await supabase.rpc("add_staff", { p_email: email, p_role: role });
  if (error) throw friendlyError(error, "No se pudo añadir a la persona.");
}
export async function updateStaff(
  userId: string,
  role: StaffRole,
  requireMfa: boolean,
): Promise<void> {
  const { error } = await supabase.rpc("update_staff", {
    p_user: userId,
    p_role: role,
    p_require_mfa: requireMfa,
  });
  if (error) throw friendlyError(error, "No se pudo actualizar.");
}
export async function removeStaff(userId: string): Promise<void> {
  const { error } = await supabase.rpc("remove_staff", { p_user: userId });
  if (error) throw friendlyError(error, "No se pudo quitar el acceso.");
}

// -----------------------------------------------------------------------------
// Reportes (solo gerencia)
// -----------------------------------------------------------------------------
export interface ReportByCasita {
  casita_id: string;
  nights_period: number;
  nights_direct: number;
  nights_ota: number;
  nights_blocked: number;
  revenue: number;
}
export interface ReportByChannel {
  channel: string;
  nights: number;
  revenue: number;
  reservations: number;
}
export interface ReportMonth {
  month: string;
  nights_available: number;
  nights_sold: number;
  revenue: number;
  collected: number;
}

const num = (v: unknown) => Number(v ?? 0);

export async function getReport(from: string, toExclusive: string) {
  const [byCasita, byChannel] = await Promise.all([
    supabase.rpc("report_by_casita", { p_from: from, p_to: toExclusive }),
    supabase.rpc("report_by_channel", { p_from: from, p_to: toExclusive }),
  ]);
  if (byCasita.error) throw friendlyError(byCasita.error, "No se pudo calcular el reporte.");
  if (byChannel.error) throw friendlyError(byChannel.error, "No se pudo calcular el reporte.");
  return {
    byCasita: ((byCasita.data as any[]) ?? []).map((r) => ({
      casita_id: r.casita_id,
      nights_period: num(r.nights_period),
      nights_direct: num(r.nights_direct),
      nights_ota: num(r.nights_ota),
      nights_blocked: num(r.nights_blocked),
      revenue: num(r.revenue),
    })) as ReportByCasita[],
    byChannel: ((byChannel.data as any[]) ?? []).map((r) => ({
      channel: r.channel,
      nights: num(r.nights),
      revenue: num(r.revenue),
      reservations: num(r.reservations),
    })) as ReportByChannel[],
  };
}

export async function getMonthlyReport(months = 12): Promise<ReportMonth[]> {
  const { data, error } = await supabase.rpc("report_monthly", { p_months: months });
  if (error) throw friendlyError(error, "No se pudo calcular la serie mensual.");
  return ((data as any[]) ?? []).map((r) => ({
    month: String(r.month).slice(0, 10),
    nights_available: num(r.nights_available),
    nights_sold: num(r.nights_sold),
    revenue: num(r.revenue),
    collected: num(r.collected),
  }));
}

/** Pagos de un periodo, para exportar. */
export async function getPaymentsBetween(
  fromISO: string,
  toExclusiveISO: string,
): Promise<Payment[]> {
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .gte("created_at", `${fromISO}T00:00:00-05:00`)
    .lt("created_at", `${toExclusiveISO}T00:00:00-05:00`)
    .order("created_at");
  if (error) throw friendlyError(error, "No se pudieron cargar los pagos.");
  return (data as Payment[]) ?? [];
}

/** Reservas que tienen al menos una noche en el periodo, para exportar. */
export async function getReservationsBetween(
  fromISO: string,
  toExclusiveISO: string,
): Promise<Reservation[]> {
  const { data, error } = await supabase
    .from("reservations")
    .select("*")
    .lt("check_in", toExclusiveISO)
    .gt("check_out", fromISO)
    .order("check_in");
  if (error) throw friendlyError(error, "No se pudieron cargar las reservas.");
  return (data as Reservation[]) ?? [];
}

/** Actualiza los datos editables de una reserva (la base valida la disponibilidad). */
export async function updateReservationDetails(
  id: string,
  changes: Partial<
    Pick<
      Reservation,
      | "casita_id"
      | "guest_name"
      | "guest_phone"
      | "guest_email"
      | "check_in"
      | "check_out"
      | "guests_count"
      | "total_price"
      | "notes"
    > & { arrival_time: string | null }
  >,
): Promise<void> {
  const { error } = await supabase.from("reservations").update(changes).eq("id", id);
  if (error) throw friendlyError(error, "No se pudo guardar la reserva.");
}
