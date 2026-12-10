import { createFileRoute } from "@tanstack/react-router";
import { ManagerOnly } from "@/components/admin/AdminRole";
import { useEffect, useState } from "react";
import { BookOpenCheck, Mail } from "lucide-react";
import { getComplaints, updateComplaint, type Complaint } from "@/lib/supabase-pms";
import { AdminLoadError } from "@/components/admin/AdminLoadError";
import { limaTodayISO } from "@/lib/stay-dates";

export const Route = createFileRoute("/admin/reclamaciones")({
  head: () => ({ meta: [{ title: "Libro de Reclamaciones — QuinuaQ Casitas" }] }),
  component: () => (
    <ManagerOnly>
      <AdminComplaintsPage />
    </ManagerOnly>
  ),
});

const STATUS_LABEL: Record<Complaint["status"], string> = {
  recibido: "Recibido",
  en_proceso: "En proceso",
  respondido: "Respondido",
};

function AdminComplaintsPage() {
  const [items, setItems] = useState<Complaint[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [response, setResponse] = useState("");
  const [status, setStatus] = useState<Complaint["status"]>("en_proceso");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const today = limaTodayISO();

  const load = async () => {
    setLoadError(null);
    try {
      setItems(await getComplaints());
    } catch (err: any) {
      setLoadError(err?.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const open = (c: Complaint) => {
    setSelected(c);
    setResponse(c.provider_response ?? "");
    setStatus(c.status === "recibido" ? "en_proceso" : c.status);
    setSaveError(null);
  };

  const save = async () => {
    if (!selected) return;
    if (status === "respondido" && response.trim().length < 10) {
      setSaveError("Escribe la respuesta enviada al consumidor antes de marcarla como respondida.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await updateComplaint(selected.id, { status, provider_response: response.trim() || null });
      setSelected(null);
      await load();
    } catch (err: any) {
      setSaveError(err?.message);
    } finally {
      setSaving(false);
    }
  };

  const mailto = selected
    ? `mailto:${selected.consumer_email}?subject=${encodeURIComponent(`Respuesta a su hoja ${selected.code} · QuinuaQ Casitas`)}&body=${encodeURIComponent(response)}`
    : "#";

  return (
    <div className="p-6 md:p-10 space-y-8 flex-1">
      <AdminLoadError message={loadError} onRetry={load} />
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#7a5d26] font-medium mb-1">
          <BookOpenCheck className="w-4 h-4" /> Atención al consumidor
        </div>
        <h1 className="font-serif text-3xl md:text-4xl font-light">Libro de Reclamaciones</h1>
        <p className="text-sm text-[#5f6b63] mt-1">
          Plazo legal de respuesta: 15 días hábiles. Responde por el medio que indicó el consumidor
          (correo) y registra aquí la respuesta.
        </p>
      </div>

      <div className="bg-white border border-[#1B1917]/10 overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[720px]">
          <thead className="bg-[#F7F4EF] text-xs uppercase tracking-wider text-[#5f6b63]">
            <tr>
              <th className="p-3">Hoja</th>
              <th className="p-3">Tipo</th>
              <th className="p-3">Consumidor</th>
              <th className="p-3">Responder antes del</th>
              <th className="p-3">Estado</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[#5f6b63]">
                  No hay hojas registradas.
                </td>
              </tr>
            )}
            {items.map((c) => {
              const overdue = c.status !== "respondido" && c.due_date < today;
              return (
                <tr
                  key={c.id}
                  className="border-t border-[#1B1917]/5 hover:bg-[#F7F4EF]/60 cursor-pointer"
                  onClick={() => open(c)}
                >
                  <td className="p-3 font-mono">
                    <button
                      type="button"
                      className="underline underline-offset-2"
                      onClick={() => open(c)}
                    >
                      {c.code}
                    </button>
                  </td>
                  <td className="p-3 capitalize">{c.complaint_type}</td>
                  <td className="p-3">{c.consumer_name}</td>
                  <td className={`p-3 ${overdue ? "text-red-700 font-semibold" : ""}`}>
                    {c.due_date}
                    {overdue && " · vencida"}
                  </td>
                  <td className="p-3">{STATUS_LABEL[c.status]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-start md:items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complaint-title"
        >
          <div className="bg-white w-full max-w-2xl p-6 md:p-8 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="complaint-title" className="font-serif text-2xl">
                  {selected.code}
                </h2>
                <p className="text-xs text-[#5f6b63]">
                  {new Date(selected.created_at).toLocaleString("es-PE", {
                    timeZone: "America/Lima",
                  })}{" "}
                  · <span className="capitalize">{selected.complaint_type}</span>
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-sm underline">
                Cerrar
              </button>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-[#5f6b63]">Consumidor</dt>
                <dd>{selected.consumer_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5f6b63]">Documento</dt>
                <dd>
                  {selected.consumer_doc_type} {selected.consumer_doc_number}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5f6b63]">Correo</dt>
                <dd>{selected.consumer_email}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5f6b63]">Teléfono</dt>
                <dd>{selected.consumer_phone || "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#5f6b63]">Domicilio</dt>
                <dd>{selected.consumer_address}</dd>
              </div>
              {selected.is_minor && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#5f6b63]">Apoderado</dt>
                  <dd>{selected.guardian_name}</dd>
                </div>
              )}
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#5f6b63]">Bien contratado</dt>
                <dd>
                  {selected.item_type}: {selected.item_description}
                  {selected.amount_claimed != null && ` · S/ ${selected.amount_claimed}`}
                  {selected.reservation_code && ` · ${selected.reservation_code}`}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#5f6b63]">Detalle</dt>
                <dd className="whitespace-pre-wrap">{selected.detail}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#5f6b63]">Pedido</dt>
                <dd className="whitespace-pre-wrap">{selected.consumer_request}</dd>
              </div>
            </dl>
            <label className="block text-sm">
              <span className="block text-xs text-[#5f6b63] mb-1">Respuesta del proveedor</span>
              <textarea
                rows={5}
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                className="w-full border border-[#1B1917]/15 p-3 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="block text-xs text-[#5f6b63] mb-1">Estado</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Complaint["status"])}
                className="border border-[#1B1917]/15 p-2 text-sm"
              >
                <option value="en_proceso">En proceso</option>
                <option value="respondido">Respondido</option>
              </select>
            </label>
            {saveError && (
              <p role="alert" className="text-sm text-red-700">
                {saveError}
              </p>
            )}
            <div className="flex flex-wrap gap-3 justify-end">
              <a
                href={mailto}
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#10271C] text-[#10271C] text-xs uppercase tracking-wider"
              >
                <Mail className="w-4 h-4" /> Responder por correo
              </a>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="px-4 py-2 bg-[#10271C] text-white text-xs uppercase tracking-wider disabled:opacity-50"
              >
                {saving ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
