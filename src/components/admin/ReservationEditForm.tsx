import { useEffect, useMemo, useState } from "react";
import type { Reservation } from "@/types/pms";
import { calculateQuote } from "@/lib/casitas";
import { useCasitas } from "@/lib/rates";
import { getHolidays, updateReservationDetails } from "@/lib/supabase-pms";

/**
 * Edición de una reserva: huésped, casita, fechas, personas, precio y notas.
 * La base de datos rechaza el cambio si las nuevas fechas se cruzan con otra
 * reserva o un bloqueo, y lo registra en la auditoría.
 */
export function ReservationEditForm({
  reservation,
  onCancel,
  onSaved,
}: {
  reservation: Reservation;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const casitas = useCasitas({ includeInactive: true });
  const [form, setForm] = useState({
    casita_id: reservation.casita_id,
    guest_name: reservation.guest_name,
    guest_phone: reservation.guest_phone,
    guest_email: reservation.guest_email ?? "",
    check_in: reservation.check_in,
    check_out: reservation.check_out,
    guests_count: reservation.guests_count,
    total_price: Number(reservation.total_price),
    arrival_time:
      (reservation as Reservation & { arrival_time?: string | null }).arrival_time ?? "",
    notes: reservation.notes ?? "",
  });
  const [holidays, setHolidays] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getHolidays().then(setHolidays);
  }, []);

  const casita = casitas.find((c) => c.id === form.casita_id) ?? casitas[0];
  const stayChanged =
    form.casita_id !== reservation.casita_id ||
    form.check_in !== reservation.check_in ||
    form.check_out !== reservation.check_out ||
    form.guests_count !== reservation.guests_count;

  const suggested = useMemo(() => {
    if (!form.check_in || !form.check_out || form.check_out <= form.check_in) return null;
    return calculateQuote(casita, form.check_in, form.check_out, form.guests_count, holidays).total;
  }, [casita, form.check_in, form.check_out, form.guests_count, holidays]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.check_out <= form.check_in)
      return setError("La salida debe ser posterior a la llegada.");
    if (form.guests_count < 1 || form.guests_count > casita.maxGuests)
      return setError(`${casita.name} admite hasta ${casita.maxGuests} personas.`);
    if (!(form.total_price >= 0)) return setError("Revisa el precio total.");
    if (form.guest_name.trim().length < 2 || form.guest_phone.trim().length < 6)
      return setError("Revisa el nombre y el teléfono del huésped.");

    setSaving(true);
    setError(null);
    try {
      await updateReservationDetails(reservation.id, {
        casita_id: form.casita_id,
        guest_name: form.guest_name.trim(),
        guest_phone: form.guest_phone.trim(),
        guest_email: form.guest_email.trim() || null,
        check_in: form.check_in,
        check_out: form.check_out,
        guests_count: form.guests_count,
        total_price: form.total_price,
        arrival_time: form.arrival_time || null,
        notes: form.notes.trim() || null,
      } as any);
      onSaved();
    } catch (err: any) {
      setError(err?.message || "No se pudo guardar.");
      setSaving(false);
    }
  };

  const input =
    "w-full bg-[#F7F4EF] border border-[#1B1917]/15 px-3 py-2 text-sm focus:outline-none focus:border-[#7a5d26]";
  const label = "block text-xs text-[#5f6b63] mb-1";

  return (
    <form onSubmit={save} className="border border-[#7a5d26]/40 bg-[#FBF8F1] p-4 space-y-4">
      <h4 className="text-xs uppercase tracking-wider text-[#7a5d26] font-medium">
        Editar reserva {reservation.id}
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block sm:col-span-2">
          <span className={label}>Casita</span>
          <select
            className={input}
            value={form.casita_id}
            onChange={(e) => set("casita_id", e.target.value)}
          >
            {casitas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={label}>Llegada</span>
          <input
            type="date"
            required
            className={input}
            value={form.check_in}
            onChange={(e) => set("check_in", e.target.value)}
          />
        </label>
        <label className="block">
          <span className={label}>Salida</span>
          <input
            type="date"
            required
            className={input}
            value={form.check_out}
            min={form.check_in}
            onChange={(e) => set("check_out", e.target.value)}
          />
        </label>
        <label className="block">
          <span className={label}>Personas</span>
          <input
            type="number"
            min={1}
            max={casita.maxGuests}
            required
            className={input}
            value={form.guests_count}
            onChange={(e) => set("guests_count", Number(e.target.value))}
          />
        </label>
        <label className="block">
          <span className={label}>Hora estimada de llegada</span>
          <input
            type="time"
            className={input}
            value={form.arrival_time}
            onChange={(e) => set("arrival_time", e.target.value)}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>Precio total (S/)</span>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              min={0}
              step="0.01"
              required
              className={input}
              value={form.total_price}
              onChange={(e) => set("total_price", Number(e.target.value))}
            />
            {suggested !== null && suggested !== form.total_price && (
              <button
                type="button"
                onClick={() => set("total_price", suggested)}
                className="shrink-0 px-3 py-2 border border-[#10271C] text-[#10271C] text-xs"
              >
                Usar tarifa: S/ {suggested}
              </button>
            )}
          </div>
          {stayChanged && suggested !== null && suggested !== form.total_price && (
            <span className="block text-xs text-[#7a5d26] mt-1">
              Cambiaste la estancia: según las tarifas vigentes serían S/ {suggested}.
            </span>
          )}
        </label>
        <label className="block">
          <span className={label}>Nombre del huésped</span>
          <input
            required
            className={input}
            value={form.guest_name}
            onChange={(e) => set("guest_name", e.target.value)}
          />
        </label>
        <label className="block">
          <span className={label}>Teléfono / WhatsApp</span>
          <input
            required
            type="tel"
            className={input}
            value={form.guest_phone}
            onChange={(e) => set("guest_phone", e.target.value)}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>Correo</span>
          <input
            type="email"
            className={input}
            value={form.guest_email}
            onChange={(e) => set("guest_email", e.target.value)}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>Notas internas</span>
          <textarea
            rows={3}
            className={input}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 border border-[#1B1917]/20 text-xs uppercase tracking-wider"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 bg-[#10271C] text-white text-xs uppercase tracking-wider disabled:opacity-50"
        >
          {saving ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}
