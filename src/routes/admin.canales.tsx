import { createFileRoute } from "@tanstack/react-router";
import { ManagerOnly } from "@/components/admin/AdminRole";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect, useCallback } from "react";
import { CalendarSync, Copy, Radio, Check, RefreshCw, AlertTriangle } from "lucide-react";
import { casitas } from "@/lib/casitas";
import { updateCasitaICalUrls, getDBCasitas, getRecentSyncLogs } from "@/lib/supabase-pms";
import { syncChannelsNow } from "@/lib/channels.functions";
import { AdminLoadError } from "@/components/admin/AdminLoadError";
import type { SyncLog } from "@/types/pms";

export const Route = createFileRoute("/admin/canales")({
  component: () => (
    <ManagerOnly>
      <AdminCanalesPage />
    </ManagerOnly>
  ),
});

type ChannelConfig = {
  airbnb_url: string;
  booking_url: string;
  statusMessage: string;
  statusKind: "ok" | "warning" | "error" | "";
};

const EMPTY_CONFIG: ChannelConfig = {
  airbnb_url: "",
  booking_url: "",
  statusMessage: "",
  statusKind: "",
};

function formatSyncTime(iso: string) {
  return new Date(iso).toLocaleString("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminCanalesPage() {
  const syncNow = useServerFn(syncChannelsNow);
  const [configs, setConfigs] = useState<Record<string, ChannelConfig>>({});
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const baseUrl =
    typeof window !== "undefined" ? window.location.origin : "https://casitas.quinuaq.com";

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [data, recentLogs] = await Promise.all([getDBCasitas(), getRecentSyncLogs()]);
      setConfigs((prev) => {
        const next: Record<string, ChannelConfig> = {};
        data.forEach((c) => {
          next[c.id] = {
            ...(prev[c.id] ?? EMPTY_CONFIG),
            airbnb_url: c.airbnb_ical_url || "",
            booking_url: c.booking_ical_url || "",
          };
        });
        return next;
      });
      setLogs(recentLogs);
    } catch (err: any) {
      setLoadError(err?.message || "No se pudo cargar la configuración de canales.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCopy = (key: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const setStatus = (
    casitaId: string,
    statusKind: ChannelConfig["statusKind"],
    statusMessage: string,
  ) =>
    setConfigs((prev) => ({
      ...prev,
      [casitaId]: { ...(prev[casitaId] ?? EMPTY_CONFIG), statusKind, statusMessage },
    }));

  const handleSaveAndSync = async (casitaId: string) => {
    setSyncingId(casitaId);
    try {
      const cfg = configs[casitaId] ?? EMPTY_CONFIG;
      await updateCasitaICalUrls(casitaId, cfg.airbnb_url, cfg.booking_url);

      if (!cfg.airbnb_url && !cfg.booking_url) {
        setStatus(casitaId, "ok", "Enlaces guardados. No hay calendarios externos que importar.");
        return;
      }

      // Sincronización real en el servidor (descarga los .ics de Airbnb/Booking)
      const results = await syncNow({ data: { casitaId } });
      const failed = results.filter((r) => !r.success);
      const conflicts = results.flatMap((r) => r.conflicts);
      const imported = results.reduce((n, r) => n + r.count, 0);

      if (failed.length) {
        setStatus(
          casitaId,
          "error",
          failed
            .map((r) => `${r.source === "airbnb_ical" ? "Airbnb" : "Booking"}: ${r.error}`)
            .join(" · "),
        );
      } else if (conflicts.length) {
        setStatus(
          casitaId,
          "warning",
          `Sincronizado (${imported} fechas externas), pero hay posible overbooking con: ${conflicts.join(", ")}. Revisa el calendario.`,
        );
      } else {
        setStatus(
          casitaId,
          "ok",
          `Sincronizado correctamente: ${imported} reservas o bloqueos externos importados.`,
        );
      }
      await load();
    } catch (e: any) {
      setStatus(casitaId, "error", "Error: " + (e?.message || "no se pudo sincronizar"));
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="p-6 md:p-10 space-y-8 flex-1 overflow-y-auto bg-[#F7F4EF]">
      <AdminLoadError message={loadError} onRetry={load} />
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#7a5d26] font-medium mb-1">
            <Radio className="w-4 h-4" />
            Canales de Venta & Overbooking
          </div>
          <h1 className="font-serif text-3xl md:text-4xl text-[#1B1917] font-light">
            Sincronización iCal (Airbnb & Booking.com)
          </h1>
          <p className="text-xs text-[#6B635A] mt-1">
            Conecta tus calendarios para bloquear fechas automáticamente y evitar reservas
            duplicadas sin pagar comisiones extras.
          </p>
        </div>
      </div>

      {/* Guide Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#1B1917]/10 p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-800">
            <CalendarSync className="w-5 h-5" />
            <h3 className="font-serif text-lg font-medium text-[#1B1917]">
              1. Exportar a Airbnb y Booking
            </h3>
          </div>
          <p className="text-xs text-[#6B635A] leading-relaxed">
            Cada casita tiene <strong>un enlace para Airbnb y otro para Booking</strong>. Pega cada
            uno en la sección <em>"Importar calendario"</em> del canal correspondiente. Las reservas
            confirmadas de tu web y tus bloqueos se cerrarán allí. Los enlaces no incluyen datos de
            huéspedes.
          </p>
        </div>

        <div className="bg-white border border-[#1B1917]/10 p-6 space-y-3 shadow-sm">
          <div className="flex items-center gap-2 text-blue-800">
            <Radio className="w-5 h-5" />
            <h3 className="font-serif text-lg font-medium text-[#1B1917]">
              2. Importar desde Airbnb y Booking
            </h3>
          </div>
          <p className="text-xs text-[#6B635A] leading-relaxed">
            Copia el enlace de <em>"Exportar calendario (.ics)"</em> de Airbnb o Booking, pégalo
            abajo y pulsa <strong>Guardar & Sincronizar</strong>. Esas fechas quedarán bloqueadas en
            tu web. Para que se actualice sola, configura la sincronización automática (ver guía en
            el README).
          </p>
        </div>
      </div>

      {/* Casitas Channel Cards */}
      <div className="space-y-6">
        {casitas.map((casita) => {
          const exportBase = `${baseUrl}/api/ical/${casita.id}.ics`;
          const exportLinks = [
            { key: `${casita.id}-airbnb`, label: "Para Airbnb", url: `${exportBase}?canal=airbnb` },
            {
              key: `${casita.id}-booking`,
              label: "Para Booking.com",
              url: `${exportBase}?canal=booking`,
            },
          ];
          const cfg = configs[casita.id] ?? EMPTY_CONFIG;
          const isSyncing = syncingId === casita.id;
          const casitaLogs = logs.filter((l) => l.casita_id === casita.id).slice(0, 4);

          return (
            <div
              key={casita.id}
              className="bg-white border border-[#1B1917]/10 p-6 md:p-8 shadow-sm space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1B1917]/10 pb-4">
                <div>
                  <h3 className="font-serif text-2xl text-[#1B1917]">{casita.name}</h3>
                  <span className="text-xs text-[#6b6358]">{casita.capacity}</span>
                </div>
                {casitaLogs[0] && (
                  <span className="text-xs text-[#6B635A]">
                    Última sincronización:{" "}
                    <strong>{formatSyncTime(casitaLogs[0].synced_at)}</strong>
                  </span>
                )}
              </div>

              {/* 1. Export Links */}
              <div className="space-y-3">
                <span className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] font-medium">
                  → Enlaces de Exportación QuinuaQ (pegar en cada canal)
                </span>
                {exportLinks.map((link) => (
                  <div key={link.key} className="flex gap-2 items-center">
                    <span className="w-32 shrink-0 text-[11px] text-[#6B635A]">{link.label}</span>
                    <input
                      type="text"
                      readOnly
                      value={link.url}
                      aria-label={`Enlace de exportación ${link.label}`}
                      className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3.5 py-2.5 text-xs text-[#1B1917] font-mono select-all focus:outline-none"
                    />
                    <button
                      onClick={() => handleCopy(link.key, link.url)}
                      className="px-4 py-2.5 bg-[#10271C] hover:bg-[#9C7A3C] text-white text-xs uppercase tracking-wider rounded font-medium flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      {copiedKey === link.key ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedKey === link.key ? "¡Copiado!" : "Copiar"}</span>
                    </button>
                  </div>
                ))}
              </div>

              {/* 2. Import Links */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1.5 font-medium flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-500" />← Enlace de Calendario
                    Airbnb (.ics)
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.airbnb.com/calendar/ical/..."
                    value={cfg.airbnb_url}
                    onChange={(e) =>
                      setConfigs((prev) => ({
                        ...prev,
                        [casita.id]: { ...cfg, airbnb_url: e.target.value },
                      }))
                    }
                    className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3.5 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1.5 font-medium flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" />← Enlace de Calendario
                    Booking.com (.ics)
                  </label>
                  <input
                    type="url"
                    placeholder="https://admin.booking.com/hotel/hoteladmin/ical.html?..."
                    value={cfg.booking_url}
                    onChange={(e) =>
                      setConfigs((prev) => ({
                        ...prev,
                        [casita.id]: { ...cfg, booking_url: e.target.value },
                      }))
                    }
                    className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3.5 py-2 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
                  />
                </div>
              </div>

              {/* Status Message */}
              {cfg.statusMessage && (
                <div
                  role="status"
                  className={`p-3 border text-xs flex items-start gap-2 ${
                    cfg.statusKind === "error"
                      ? "bg-red-50 border-red-200 text-red-800"
                      : cfg.statusKind === "warning"
                        ? "bg-amber-50 border-amber-200 text-amber-900"
                        : "bg-emerald-50 border-emerald-200 text-emerald-900"
                  }`}
                >
                  {cfg.statusKind !== "ok" && <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>{cfg.statusMessage}</span>
                </div>
              )}

              {/* Recent sync history */}
              {casitaLogs.length > 0 && (
                <ul className="text-[11px] text-[#6B635A] space-y-1">
                  {casitaLogs.map((log) => (
                    <li key={log.id} className="flex flex-wrap gap-x-2">
                      <span className="text-[#6b6358]">{formatSyncTime(log.synced_at)}</span>
                      <span>
                        {log.source === "airbnb_ical"
                          ? "Airbnb"
                          : log.source === "booking_ical"
                            ? "Booking"
                            : log.source}
                      </span>
                      <span
                        className={
                          log.status === "error"
                            ? "text-red-700"
                            : log.status === "warning"
                              ? "text-amber-700"
                              : "text-emerald-700"
                        }
                      >
                        {log.status === "error"
                          ? "Error"
                          : log.status === "warning"
                            ? "Aviso"
                            : "OK"}
                        {log.status !== "error" ? ` · ${log.events_count ?? 0} eventos` : ""}
                      </span>
                      {log.error_message && <span>— {log.error_message}</span>}
                    </li>
                  ))}
                </ul>
              )}

              {/* Action */}
              <div className="flex justify-end pt-2">
                <button
                  onClick={() => handleSaveAndSync(casita.id)}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#10271C] hover:bg-[#9C7A3C] text-white text-xs uppercase tracking-wider rounded font-medium transition-colors shadow-sm disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                  <span>{isSyncing ? "Sincronizando..." : "Guardar & Sincronizar Canales"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
