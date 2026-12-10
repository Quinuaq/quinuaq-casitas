import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ManagerOnly } from "@/components/admin/AdminRole";
import { useEffect, useState } from "react";
import { Tags, CalendarHeart, Trash2 } from "lucide-react";
import {
  getCasitaRates,
  updateCasitaRates,
  getHolidayList,
  addHoliday,
  removeHoliday,
  type CasitaRateRow,
} from "@/lib/supabase-pms";
import { AdminLoadError } from "@/components/admin/AdminLoadError";

export const Route = createFileRoute("/admin/tarifas")({
  head: () => ({ meta: [{ title: "Tarifas y feriados — QuinuaQ Casitas" }] }),
  component: () => (
    <ManagerOnly>
      <AdminRatesPage />
    </ManagerOnly>
  ),
});

type Draft = Record<string, CasitaRateRow>;
const FIELDS: { key: keyof CasitaRateRow; label: string; hint?: string }[] = [
  { key: "price_weekday", label: "Dom. a jue. (S/)" },
  { key: "price_weekend", label: "Vie. y sáb. (S/)" },
  { key: "price_holiday", label: "Feriado (S/)" },
  { key: "extra_guest_fee", label: "Persona extra (S/)", hint: "por noche, desde la 3.ª" },
  { key: "max_guests", label: "Capacidad" },
];

function AdminRatesPage() {
  const router = useRouter();
  const [rows, setRows] = useState<CasitaRateRow[]>([]);
  const [draft, setDraft] = useState<Draft>({});
  const [holidays, setHolidays] = useState<{ holiday_date: string; name: string }[]>([]);
  const [newHoliday, setNewHoliday] = useState({ date: "", name: "" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const [r, h] = await Promise.all([getCasitaRates(), getHolidayList()]);
      setRows(r);
      setDraft(Object.fromEntries(r.map((row) => [row.id, { ...row }])));
      setHolidays(h);
    } catch (err: any) {
      setLoadError(err?.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const setField = (id: string, key: keyof CasitaRateRow, value: number | boolean) =>
    setDraft((d) => ({ ...d, [id]: { ...d[id], [key]: value } }));

  const isDirty = (id: string) => {
    const a = rows.find((r) => r.id === id);
    const b = draft[id];
    return a && b && FIELDS.some((f) => a[f.key] !== b[f.key])
      ? true
      : a?.is_active !== b?.is_active;
  };

  const save = async (id: string) => {
    const d = draft[id];
    if (!d) return;
    if (
      [d.price_weekday, d.price_weekend, d.price_holiday].some((v) => !(v > 0)) ||
      d.extra_guest_fee < 0 ||
      d.max_guests < 1
    ) {
      setMessage({
        kind: "error",
        text: "Revisa los valores: los precios deben ser mayores que 0 y la capacidad al menos 1.",
      });
      return;
    }
    setSavingId(id);
    setMessage(null);
    try {
      await updateCasitaRates(id, {
        price_weekday: d.price_weekday,
        price_weekend: d.price_weekend,
        price_holiday: d.price_holiday,
        extra_guest_fee: d.extra_guest_fee,
        max_guests: d.max_guests,
        is_active: d.is_active,
      });
      setMessage({
        kind: "ok",
        text: `Tarifas de ${d.name} guardadas. La web pública ya usa los nuevos precios.`,
      });
      await load();
      router.invalidate(); // refresca las tarifas en toda la app
    } catch (err: any) {
      setMessage({ kind: "error", text: err?.message });
    } finally {
      setSavingId(null);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHoliday.date || newHoliday.name.trim().length < 3) return;
    try {
      await addHoliday(newHoliday.date, newHoliday.name);
      setNewHoliday({ date: "", name: "" });
      setHolidays(await getHolidayList());
    } catch (err: any) {
      setMessage({ kind: "error", text: err?.message });
    }
  };

  const handleRemoveHoliday = async (date: string) => {
    if (!window.confirm(`¿Quitar el feriado del ${date}? Esas noches pasarán a la tarifa normal.`))
      return;
    try {
      await removeHoliday(date);
      setHolidays(await getHolidayList());
    } catch (err: any) {
      setMessage({ kind: "error", text: err?.message });
    }
  };

  const inputClass =
    "w-full bg-[#F7F4EF] border border-[#1B1917]/15 px-2.5 py-2 text-sm focus:outline-none focus:border-[#7a5d26]";

  return (
    <div className="p-6 md:p-10 space-y-10 flex-1">
      <AdminLoadError message={loadError} onRetry={load} />
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#7a5d26] font-medium mb-1">
          <Tags className="w-4 h-4" /> Precios
        </div>
        <h1 className="font-serif text-3xl md:text-4xl font-light">Tarifas y feriados</h1>
        <p className="text-sm text-[#5f6b63] mt-1 max-w-2xl">
          Los cambios se aplican de inmediato en la web, en el cálculo de las solicitudes y en las
          reservas nuevas. Las reservas ya registradas conservan su precio.
        </p>
      </div>

      {message && (
        <div
          role={message.kind === "error" ? "alert" : "status"}
          className={`p-4 text-sm border ${message.kind === "error" ? "bg-red-50 border-red-200 text-red-800" : "bg-emerald-50 border-emerald-200 text-emerald-900"}`}
        >
          {message.text}
        </div>
      )}

      <section className="space-y-4" aria-labelledby="tarifas-heading">
        <h2 id="tarifas-heading" className="font-serif text-2xl">
          Tarifas por noche
        </h2>
        <div className="grid gap-4">
          {rows.map((row) => {
            const d = draft[row.id] ?? row;
            return (
              <div key={row.id} className="bg-white border border-[#1B1917]/10 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-serif text-xl">{row.name}</h3>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={d.is_active}
                      onChange={(e) => setField(row.id, "is_active", e.target.checked)}
                      className="w-4 h-4"
                    />
                    Publicada en la web
                  </label>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {FIELDS.map((f) => (
                    <label key={f.key} className="block text-xs text-[#5f6b63]">
                      <span className="block mb-1">
                        {f.label}
                        {f.hint && <span className="block text-[11px]">{f.hint}</span>}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={f.key === "extra_guest_fee" ? 0 : 1}
                        step={f.key === "max_guests" ? 1 : 5}
                        value={Number(d[f.key])}
                        onChange={(e) => setField(row.id, f.key, Number(e.target.value))}
                        className={inputClass}
                      />
                    </label>
                  ))}
                </div>
                <div className="flex items-center justify-end gap-3">
                  {isDirty(row.id) && (
                    <span className="text-xs text-[#7a5d26]">Cambios sin guardar</span>
                  )}
                  <button
                    type="button"
                    onClick={() => save(row.id)}
                    disabled={savingId === row.id || !isDirty(row.id)}
                    className="px-4 py-2 bg-[#10271C] text-white text-xs uppercase tracking-wider disabled:opacity-40"
                  >
                    {savingId === row.id ? "Guardando…" : "Guardar"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="feriados-heading">
        <h2 id="feriados-heading" className="font-serif text-2xl flex items-center gap-2">
          <CalendarHeart className="w-5 h-5 text-[#7a5d26]" /> Feriados y fechas especiales
        </h2>
        <p className="text-sm text-[#5f6b63] max-w-2xl">
          Las noches de estas fechas usan la tarifa de feriado. Añade aquí, por ejemplo, la Semana
          Santa ayacuchana o fiestas locales.
        </p>
        <form
          onSubmit={handleAddHoliday}
          className="flex flex-wrap items-end gap-3 bg-white border border-[#1B1917]/10 p-4"
        >
          <label className="text-xs text-[#5f6b63]">
            <span className="block mb-1">Fecha</span>
            <input
              type="date"
              required
              value={newHoliday.date}
              onChange={(e) => setNewHoliday((h) => ({ ...h, date: e.target.value }))}
              className={inputClass}
            />
          </label>
          <label className="text-xs text-[#5f6b63] flex-1 min-w-[200px]">
            <span className="block mb-1">Nombre</span>
            <input
              required
              minLength={3}
              maxLength={80}
              placeholder="Ej. Semana Santa en Ayacucho"
              value={newHoliday.name}
              onChange={(e) => setNewHoliday((h) => ({ ...h, name: e.target.value }))}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            className="px-4 py-2.5 bg-[#10271C] text-white text-xs uppercase tracking-wider"
          >
            Añadir
          </button>
        </form>
        <ul className="bg-white border border-[#1B1917]/10 divide-y divide-[#1B1917]/5">
          {holidays.length === 0 && (
            <li className="p-4 text-sm text-[#5f6b63]">No hay feriados próximos.</li>
          )}
          {holidays.map((h) => (
            <li
              key={h.holiday_date}
              className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
            >
              <span>
                <span className="font-mono">{h.holiday_date}</span> · {h.name}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveHoliday(h.holiday_date)}
                className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" /> Quitar
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
