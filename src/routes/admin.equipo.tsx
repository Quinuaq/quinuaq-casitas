import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Users, ShieldCheck, ShieldAlert, Trash2 } from "lucide-react";
import { ManagerOnly } from "@/components/admin/AdminRole";
import { AdminLoadError } from "@/components/admin/AdminLoadError";
import {
  listStaff,
  addStaff,
  updateStaff,
  removeStaff,
  type StaffMember,
  type StaffRole,
} from "@/lib/supabase-pms";
import { getAdminSession } from "@/lib/auth";

export const Route = createFileRoute("/admin/equipo")({
  head: () => ({ meta: [{ title: "Equipo — QuinuaQ Casitas" }] }),
  component: () => (
    <ManagerOnly>
      <AdminTeamPage />
    </ManagerOnly>
  ),
});

const ROLE_LABEL: Record<StaffRole, string> = { gerencia: "Gerencia", recepcion: "Recepción" };

function AdminTeamPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [myId, setMyId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [newMember, setNewMember] = useState<{ email: string; role: StaffRole }>({
    email: "",
    role: "recepcion",
  });
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoadError(null);
    try {
      setStaff(await listStaff());
      setMyId((await getAdminSession())?.user.id ?? null);
    } catch (err: any) {
      setLoadError(err?.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const run = async (action: () => Promise<void>, ok: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ kind: "ok", text: ok });
      await load();
    } catch (err: any) {
      setMessage({ kind: "error", text: err?.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-6 md:p-10 space-y-8 flex-1 max-w-4xl">
      <AdminLoadError message={loadError} onRetry={load} />
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#7a5d26] font-medium mb-1">
          <Users className="w-4 h-4" /> Gerencia
        </div>
        <h1 className="font-serif text-3xl md:text-4xl font-light">Equipo</h1>
        <p className="text-sm text-[#5f6b63] mt-2 max-w-2xl leading-relaxed">
          <strong>Gerencia</strong> ve y configura todo. <strong>Recepción</strong> gestiona
          reservas, pagos, bloqueos, check-in/out y mensajes al huésped, pero no ve reportes,
          tarifas, canales ni reclamaciones, y no puede borrar reservas ni pagos.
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

      <div className="bg-white border border-[#1B1917]/10 overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-[#F7F4EF] text-xs uppercase tracking-wider text-[#5f6b63] text-left">
            <tr>
              <th className="p-3">Correo</th>
              <th className="p-3">Rol</th>
              <th className="p-3">Dos pasos</th>
              <th className="p-3">Exigir dos pasos</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {staff.map((m) => (
              <tr key={m.user_id} className="border-t border-[#1B1917]/5">
                <td className="p-3">
                  {m.email}
                  {m.user_id === myId && <span className="text-xs text-[#5f6b63]"> (tú)</span>}
                </td>
                <td className="p-3">
                  <select
                    aria-label={`Rol de ${m.email}`}
                    value={m.role}
                    disabled={busy}
                    onChange={(e) =>
                      run(
                        () => updateStaff(m.user_id, e.target.value as StaffRole, m.require_mfa),
                        `Rol de ${m.email} actualizado.`,
                      )
                    }
                    className="border border-[#1B1917]/15 px-2 py-1.5 text-sm bg-white"
                  >
                    <option value="gerencia">{ROLE_LABEL.gerencia}</option>
                    <option value="recepcion">{ROLE_LABEL.recepcion}</option>
                  </select>
                </td>
                <td className="p-3">
                  {m.has_mfa ? (
                    <span className="inline-flex items-center gap-1 text-emerald-800">
                      <ShieldCheck className="w-4 h-4" /> Activada
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#7a5d26]">
                      <ShieldAlert className="w-4 h-4" /> Sin activar
                    </span>
                  )}
                </td>
                <td className="p-3">
                  <input
                    type="checkbox"
                    aria-label={`Exigir verificación en dos pasos a ${m.email}`}
                    checked={m.require_mfa}
                    disabled={busy || (!m.has_mfa && !m.require_mfa)}
                    title={
                      !m.has_mfa
                        ? "Primero esa persona debe activarla en “Seguridad de la cuenta”."
                        : undefined
                    }
                    onChange={(e) =>
                      run(
                        () => updateStaff(m.user_id, m.role, e.target.checked),
                        e.target.checked
                          ? `Ahora ${m.email} entrará siempre con código.`
                          : `Ya no se exige el código a ${m.email}.`,
                      )
                    }
                    className="w-4 h-4"
                  />
                </td>
                <td className="p-3 text-right">
                  {m.user_id !== myId && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Quitar el acceso al panel de ${m.email}? Su cuenta seguirá existiendo, pero no podrá entrar.`,
                          )
                        )
                          run(
                            () => removeStaff(m.user_id),
                            `${m.email} ya no tiene acceso al panel.`,
                          );
                      }}
                      className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Quitar acceso
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addStaff(newMember.email, newMember.role),
            `${newMember.email} ya puede entrar al panel.`,
          ).then(() => setNewMember({ email: "", role: "recepcion" }));
        }}
        className="bg-white border border-[#1B1917]/10 p-5 space-y-4"
      >
        <h2 className="font-serif text-xl">Dar acceso a una persona</h2>
        <p className="text-sm text-[#5f6b63]">
          La persona necesita una cuenta: créala en Supabase → Authentication → Users → “Add user”
          (correo y contraseña). Luego escribe aquí su correo.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-[#5f6b63] flex-1 min-w-[220px]">
            <span className="block mb-1">Correo</span>
            <input
              type="email"
              required
              value={newMember.email}
              onChange={(e) => setNewMember((n) => ({ ...n, email: e.target.value }))}
              className="w-full border border-[#1B1917]/15 px-3 py-2 text-sm"
            />
          </label>
          <label className="text-xs text-[#5f6b63]">
            <span className="block mb-1">Rol</span>
            <select
              value={newMember.role}
              onChange={(e) => setNewMember((n) => ({ ...n, role: e.target.value as StaffRole }))}
              className="border border-[#1B1917]/15 px-2 py-2 text-sm bg-white"
            >
              <option value="recepcion">Recepción</option>
              <option value="gerencia">Gerencia</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2.5 bg-[#10271C] text-white text-xs uppercase tracking-wider disabled:opacity-50"
          >
            Dar acceso
          </button>
        </div>
      </form>
    </div>
  );
}
