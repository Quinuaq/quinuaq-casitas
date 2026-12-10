import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { BarChart3, Download } from "lucide-react";
import { ManagerOnly } from "@/components/admin/AdminRole";
import { AdminLoadError } from "@/components/admin/AdminLoadError";
import { getCasita } from "@/lib/casitas";
import {
  getReport,
  getMonthlyReport,
  getPaymentsBetween,
  getReservationsBetween,
  type ReportByCasita,
  type ReportByChannel,
  type ReportMonth,
} from "@/lib/supabase-pms";
import { addDaysISO, limaTodayISO } from "@/lib/stay-dates";
import { downloadXlsx } from "@/lib/xlsx-lite";

export const Route = createFileRoute("/admin/reportes")({
  head: () => ({ meta: [{ title: "Reportes — QuinuaQ Casitas" }] }),
  component: () => (
    <ManagerOnly>
      <AdminReportsPage />
    </ManagerOnly>
  ),
});

// Una sola tinta para series únicas (validada: luminosidad, croma y contraste sobre blanco).
const SERIES = "#1f7a4d";
const GRID = "#E5E6DF";
const INK_MUTED = "#5f6b63";

const CHANNEL_LABEL: Record<string, string> = {
  web: "Web (solicitud)",
  whatsapp_direct: "WhatsApp",
  admin_manual: "Reserva manual",
  walkin: "Walk-in",
  airbnb: "Airbnb (registrada)",
  booking: "Booking (registrada)",
  airbnb_ical: "Airbnb (calendario)",
  booking_ical: "Booking (calendario)",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  checked_in: "En estadía",
  checked_out: "Finalizada",
  cancelled: "Cancelada",
};

const soles = (n: number) =>
  `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
const pct = (n: number) => `${(n * 100).toLocaleString("es-PE", { maximumFractionDigits: 1 })}%`;
const monthLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`)
    .toLocaleDateString("es-PE", { month: "short", year: "2-digit" })
    .replace(".", "");

function monthRange(offset: number): { from: string; to: string } {
  const today = limaTodayISO();
  const d = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + offset);
  const from = d.toISOString().slice(0, 10);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return { from, to: d.toISOString().slice(0, 10) };
}

const PRESETS = [
  { label: "Este mes", range: () => monthRange(0) },
  { label: "Mes anterior", range: () => monthRange(-1) },
  { label: "Últimos 3 meses", range: () => ({ from: monthRange(-2).from, to: monthRange(0).to }) },
  {
    label: "Este año",
    range: () => ({
      from: `${limaTodayISO().slice(0, 4)}-01-01`,
      to: `${limaTodayISO().slice(0, 4)}-12-31`,
    }),
  },
];

function AdminReportsPage() {
  const [range, setRange] = useState(() => monthRange(0));
  const [byCasita, setByCasita] = useState<ReportByCasita[]>([]);
  const [byChannel, setByChannel] = useState<ReportByChannel[]>([]);
  const [monthly, setMonthly] = useState<ReportMonth[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const toExclusive = addDaysISO(range.to, 1);
  const validRange = range.from && range.to && range.to >= range.from;

  const load = async () => {
    if (!validRange) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [report, months] = await Promise.all([
        getReport(range.from, toExclusive),
        getMonthlyReport(12),
      ]);
      setByCasita(report.byCasita);
      setByChannel(report.byChannel);
      setMonthly(months);
    } catch (err: any) {
      setLoadError(err?.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [range.from, range.to]);

  const totals = useMemo(() => {
    const t = byCasita.reduce(
      (acc, r) => ({
        period: acc.period + r.nights_period,
        direct: acc.direct + r.nights_direct,
        ota: acc.ota + r.nights_ota,
        blocked: acc.blocked + r.nights_blocked,
        revenue: acc.revenue + r.revenue,
      }),
      { period: 0, direct: 0, ota: 0, blocked: 0, revenue: 0 },
    );
    const available = Math.max(0, t.period - t.blocked);
    return {
      ...t,
      available,
      occupancy: available ? (t.direct + t.ota) / available : 0,
      adr: t.direct ? t.revenue / t.direct : 0,
      revpar: available ? t.revenue / available : 0,
    };
  }, [byCasita]);

  const chartData = monthly.map((m) => ({
    month: monthLabel(m.month),
    occupancy: m.nights_available ? m.nights_sold / m.nights_available : 0,
    revenue: m.revenue,
    collected: m.collected,
  }));

  const exportExcel = async () => {
    setExporting(true);
    try {
      const [payments, reservations] = await Promise.all([
        getPaymentsBetween(range.from, toExclusive),
        getReservationsBetween(range.from, toExclusive),
      ]);
      const name = (id: string) => getCasita(id)?.name ?? id;
      downloadXlsx(`QuinuaQ-reporte-${range.from}-al-${range.to}`, [
        {
          name: "Por casita",
          columns: [
            { header: "Casita", width: 30 },
            { header: "Noches del periodo", width: 18 },
            { header: "Bloqueos manuales", width: 18 },
            { header: "Noches directas", width: 16 },
            { header: "Noches Airbnb/Booking", width: 22 },
            { header: "Ocupación", width: 12 },
            { header: "Ingreso por estancias", width: 22 },
            { header: "Tarifa promedio", width: 16 },
          ],
          rows: [
            ...byCasita.map((r) => {
              const available = r.nights_period - r.nights_blocked;
              return [
                name(r.casita_id),
                r.nights_period,
                r.nights_blocked,
                r.nights_direct,
                r.nights_ota,
                {
                  value: available ? (r.nights_direct + r.nights_ota) / available : 0,
                  type: "percent" as const,
                },
                { value: r.revenue, type: "money" as const },
                {
                  value: r.nights_direct ? r.revenue / r.nights_direct : null,
                  type: "money" as const,
                },
              ];
            }),
            [
              "TOTAL",
              totals.period,
              totals.blocked,
              totals.direct,
              totals.ota,
              { value: totals.occupancy, type: "percent" as const },
              { value: totals.revenue, type: "money" as const },
              { value: totals.adr || null, type: "money" as const },
            ],
          ],
        },
        {
          name: "Por canal",
          columns: [
            { header: "Canal", width: 24 },
            { header: "Noches", width: 10 },
            { header: "Reservas", width: 10 },
            { header: "Ingreso por estancias", width: 22 },
          ],
          rows: byChannel.map((c) => [
            CHANNEL_LABEL[c.channel] ?? c.channel,
            c.nights,
            c.reservations,
            { value: c.revenue, type: "money" as const },
          ]),
        },
        {
          name: "Reservas",
          columns: [
            { header: "Código", width: 16 },
            { header: "Casita", width: 28 },
            { header: "Huésped", width: 26 },
            { header: "Teléfono", width: 16 },
            { header: "Llegada", width: 12 },
            { header: "Salida", width: 12 },
            { header: "Noches", width: 8 },
            { header: "Personas", width: 9 },
            { header: "Estado", width: 12 },
            { header: "Canal", width: 18 },
            { header: "Total", width: 14 },
            { header: "Pagado", width: 14 },
            { header: "Saldo", width: 14 },
          ],
          rows: reservations.map((r) => [
            r.id,
            name(r.casita_id),
            r.guest_name,
            r.guest_phone,
            { value: r.check_in, type: "date" as const },
            { value: r.check_out, type: "date" as const },
            r.nights,
            r.guests_count,
            STATUS_LABEL[r.status] ?? r.status,
            CHANNEL_LABEL[r.source] ?? r.source,
            { value: Number(r.total_price), type: "money" as const },
            { value: Number(r.paid_amount), type: "money" as const },
            {
              value: Math.max(0, Number(r.total_price) - Number(r.paid_amount)),
              type: "money" as const,
            },
          ]),
        },
        {
          name: "Pagos",
          columns: [
            { header: "Fecha", width: 12 },
            { header: "Reserva", width: 16 },
            { header: "Tipo", width: 16 },
            { header: "Medio", width: 18 },
            { header: "Operación", width: 18 },
            { header: "Monto", width: 14 },
            { header: "Registrado por", width: 28 },
          ],
          rows: payments.map((p) => [
            {
              value: new Date(p.created_at).toLocaleDateString("en-CA", {
                timeZone: "America/Lima",
              }),
              type: "date" as const,
            },
            p.reservation_id,
            p.payment_type.replace(/_/g, " "),
            p.payment_method.replace(/_/g, " "),
            p.transaction_ref ?? "",
            {
              value: p.payment_type === "reembolso" ? -Number(p.amount) : Number(p.amount),
              type: "money" as const,
            },
            p.received_by ?? "",
          ]),
        },
        {
          name: "Mensual (12 meses)",
          columns: [
            { header: "Mes", width: 12 },
            { header: "Noches disponibles", width: 18 },
            { header: "Noches vendidas", width: 16 },
            { header: "Ocupación", width: 12 },
            { header: "Ingreso por estancias", width: 22 },
            { header: "Cobrado en el mes", width: 18 },
          ],
          rows: monthly.map((m) => [
            { value: m.month, type: "date" as const },
            m.nights_available,
            m.nights_sold,
            {
              value: m.nights_available ? m.nights_sold / m.nights_available : 0,
              type: "percent" as const,
            },
            { value: m.revenue, type: "money" as const },
            { value: m.collected, type: "money" as const },
          ]),
        },
      ]);
    } catch (err: any) {
      setLoadError(err?.message || "No se pudo generar el Excel.");
    } finally {
      setExporting(false);
    }
  };

  const tiles = [
    {
      label: "Ocupación",
      value: pct(totals.occupancy),
      hint: `${totals.direct + totals.ota} de ${totals.available} noches disponibles`,
    },
    {
      label: "Tarifa promedio por noche",
      value: soles(totals.adr),
      hint: "Ingreso directo ÷ noches directas",
    },
    { label: "Ingreso por noche disponible", value: soles(totals.revpar), hint: "RevPAR" },
    {
      label: "Ingreso por estancias",
      value: soles(totals.revenue),
      hint: "Reservas directas, repartido por noche",
    },
  ];

  return (
    <div className="p-6 md:p-10 space-y-8 flex-1">
      <AdminLoadError message={loadError} onRetry={load} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#7a5d26] font-medium mb-1">
            <BarChart3 className="w-4 h-4" /> Gerencia
          </div>
          <h1 className="font-serif text-3xl md:text-4xl font-light">Reportes</h1>
        </div>
        <button
          type="button"
          onClick={exportExcel}
          disabled={exporting || loading || !validRange}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#10271C] hover:bg-[#7a5d26] text-white text-xs uppercase tracking-wider disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> {exporting ? "Generando…" : "Exportar a Excel"}
        </button>
      </div>

      {/* Filtros en una sola fila */}
      <div className="flex flex-wrap items-end gap-3 bg-white border border-[#1B1917]/10 p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Periodos rápidos">
          {PRESETS.map((p) => {
            const r = p.range();
            const active = r.from === range.from && r.to === range.to;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(r)}
                className={`px-3 py-2 text-xs border ${active ? "bg-[#10271C] text-white border-[#10271C]" : "border-[#1B1917]/20"}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <label className="text-xs text-[#5f6b63]">
          <span className="block mb-1">Desde</span>
          <input
            type="date"
            value={range.from}
            max={range.to}
            onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
            className="border border-[#1B1917]/15 px-2 py-1.5 text-sm"
          />
        </label>
        <label className="text-xs text-[#5f6b63]">
          <span className="block mb-1">Hasta (incluido)</span>
          <input
            type="date"
            value={range.to}
            min={range.from}
            onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
            className="border border-[#1B1917]/15 px-2 py-1.5 text-sm"
          />
        </label>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-busy={loading}>
        {tiles.map((t) => (
          <div key={t.label} className="bg-white border border-[#1B1917]/10 p-5">
            <p className="text-xs uppercase tracking-wider text-[#5f6b63]">{t.label}</p>
            <p className="font-serif text-4xl text-[#1B1917] mt-2">{loading ? "—" : t.value}</p>
            <p className="text-xs text-[#5f6b63] mt-1">{t.hint}</p>
          </div>
        ))}
      </div>

      {/* Gráficos mensuales: una medida por gráfico */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ChartCard
          title="Ocupación por mes"
          subtitle="Últimos 12 meses · incluye noches de Airbnb y Booking"
        >
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              barCategoryGap="30%"
            >
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={{ stroke: GRID }}
                tick={{ fontSize: 12, fill: INK_MUTED }}
              />
              <YAxis
                tickFormatter={(v) => `${Math.round(v * 100)}%`}
                domain={[0, 1]}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: INK_MUTED }}
                width={44}
              />
              <Tooltip
                cursor={{ fill: "rgba(31,122,77,0.06)" }}
                formatter={(v: number) => [pct(v), "Ocupación"]}
              />
              <Bar
                dataKey="occupancy"
                fill={SERIES}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
                name="Ocupación"
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard
          title="Ingreso por estancias por mes"
          subtitle="Reservas directas, repartido por noche"
        >
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              barCategoryGap="30%"
            >
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={{ stroke: GRID }}
                tick={{ fontSize: 12, fill: INK_MUTED }}
              />
              <YAxis
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: INK_MUTED }}
                width={44}
              />
              <Tooltip
                cursor={{ fill: "rgba(31,122,77,0.06)" }}
                formatter={(v: number) => [soles(v), "Ingreso"]}
              />
              <Bar
                dataKey="revenue"
                fill={SERIES}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
                name="Ingreso"
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <details className="bg-white border border-[#1B1917]/10 p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Ver los datos mensuales en tabla
        </summary>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm min-w-[560px]">
            <thead className="text-xs uppercase tracking-wider text-[#5f6b63] text-left">
              <tr>
                <th className="p-2">Mes</th>
                <th className="p-2 text-right">Ocupación</th>
                <th className="p-2 text-right">Noches vendidas</th>
                <th className="p-2 text-right">Ingreso por estancias</th>
                <th className="p-2 text-right">Cobrado en el mes</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((m) => (
                <tr key={m.month} className="border-t border-[#1B1917]/5">
                  <td className="p-2">{monthLabel(m.month)}</td>
                  <td className="p-2 text-right">
                    {pct(m.nights_available ? m.nights_sold / m.nights_available : 0)}
                  </td>
                  <td className="p-2 text-right">{m.nights_sold}</td>
                  <td className="p-2 text-right">{soles(m.revenue)}</td>
                  <td className="p-2 text-right">{soles(m.collected)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* Tablas del periodo */}
      <section className="space-y-3" aria-labelledby="por-casita">
        <h2 id="por-casita" className="font-serif text-2xl">
          Por casita
        </h2>
        <div className="bg-white border border-[#1B1917]/10 overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-[#F7F4EF] text-xs uppercase tracking-wider text-[#5f6b63] text-left">
              <tr>
                <th className="p-3">Casita</th>
                <th className="p-3 text-right">Ocupación</th>
                <th className="p-3 text-right">Directas</th>
                <th className="p-3 text-right">Airbnb/Booking</th>
                <th className="p-3 text-right">Bloqueadas</th>
                <th className="p-3 text-right">Ingreso</th>
                <th className="p-3 text-right">Tarifa promedio</th>
              </tr>
            </thead>
            <tbody>
              {byCasita.map((r) => {
                const available = r.nights_period - r.nights_blocked;
                return (
                  <tr key={r.casita_id} className="border-t border-[#1B1917]/5">
                    <td className="p-3">{getCasita(r.casita_id)?.name ?? r.casita_id}</td>
                    <td className="p-3 text-right">
                      {pct(available ? (r.nights_direct + r.nights_ota) / available : 0)}
                    </td>
                    <td className="p-3 text-right">{r.nights_direct}</td>
                    <td className="p-3 text-right">{r.nights_ota}</td>
                    <td className="p-3 text-right">{r.nights_blocked}</td>
                    <td className="p-3 text-right">{soles(r.revenue)}</td>
                    <td className="p-3 text-right">
                      {r.nights_direct ? soles(r.revenue / r.nights_direct) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="por-canal">
        <h2 id="por-canal" className="font-serif text-2xl">
          Por canal
        </h2>
        <div className="bg-white border border-[#1B1917]/10 overflow-x-auto">
          <table className="w-full text-sm min-w-[560px]">
            <thead className="bg-[#F7F4EF] text-xs uppercase tracking-wider text-[#5f6b63] text-left">
              <tr>
                <th className="p-3">Canal</th>
                <th className="p-3 text-right">Noches</th>
                <th className="p-3 text-right">Reservas</th>
                <th className="p-3 text-right">Ingreso</th>
              </tr>
            </thead>
            <tbody>
              {byChannel.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-[#5f6b63]">
                    Sin noches vendidas en el periodo.
                  </td>
                </tr>
              )}
              {byChannel.map((c) => (
                <tr key={c.channel} className="border-t border-[#1B1917]/5">
                  <td className="p-3">{CHANNEL_LABEL[c.channel] ?? c.channel}</td>
                  <td className="p-3 text-right">{c.nights}</td>
                  <td className="p-3 text-right">
                    {c.channel.endsWith("_ical") ? "—" : c.reservations}
                  </td>
                  <td className="p-3 text-right">
                    {c.channel.endsWith("_ical") ? "No disponible" : soles(c.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#5f6b63]">
          “Airbnb/Booking (calendario)” son noches que esos canales tienen ocupadas según su
          calendario; su importe se ve en cada plataforma. Las solicitudes pendientes no cuentan
          hasta que se confirman.
        </p>
      </section>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="bg-white border border-[#1B1917]/10 p-5 space-y-3">
      <figcaption>
        <h2 className="font-serif text-xl">{title}</h2>
        <p className="text-xs text-[#5f6b63]">{subtitle}</p>
      </figcaption>
      {children}
    </figure>
  );
}
