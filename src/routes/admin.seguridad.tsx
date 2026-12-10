import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import {
  listMfaFactors,
  startMfaEnrollment,
  confirmMfaEnrollment,
  removeMfaFactor,
  getAdminAccountStatus,
} from "@/lib/auth";
import { AdminLoadError } from "@/components/admin/AdminLoadError";

export const Route = createFileRoute("/admin/seguridad")({
  head: () => ({ meta: [{ title: "Seguridad de la cuenta — QuinuaQ Casitas" }] }),
  component: AdminSecurityPage,
});

type Factor = Awaited<ReturnType<typeof listMfaFactors>>[number];

function AdminSecurityPage() {
  const [factors, setFactors] = useState<Factor[]>([]);
  const [requireMfa, setRequireMfa] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [enrollment, setEnrollment] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const [list, status] = await Promise.all([listMfaFactors(), getAdminAccountStatus()]);
      setFactors(list.filter((f) => f.status === "verified"));
      setRequireMfa(status.requireMfa);
    } catch (err: any) {
      setLoadError(err?.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const start = async () => {
    setBusy(true);
    setMessage(null);
    try {
      setEnrollment(await startMfaEnrollment());
      setCode("");
    } catch (err: any) {
      setMessage({ kind: "error", text: err?.message || "No se pudo iniciar la activación." });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment) return;
    setBusy(true);
    setMessage(null);
    try {
      await confirmMfaEnrollment(enrollment.factorId, code);
      setEnrollment(null);
      setMessage({
        kind: "ok",
        text: "Verificación en dos pasos activada. Desde ahora te pediremos el código al entrar.",
      });
      await load();
    } catch (err: any) {
      setMessage({ kind: "error", text: err?.message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (factorId: string) => {
    if (requireMfa) {
      setMessage({
        kind: "error",
        text: "Tu cuenta exige la verificación en dos pasos: no se puede desactivar desde aquí.",
      });
      return;
    }
    if (
      !window.confirm(
        "¿Desactivar la verificación en dos pasos? Tu cuenta quedará protegida solo por la contraseña.",
      )
    )
      return;
    setBusy(true);
    try {
      await removeMfaFactor(factorId);
      await load();
    } catch (err: any) {
      setMessage({ kind: "error", text: err?.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-6 md:p-10 space-y-8 flex-1 max-w-3xl">
      <AdminLoadError message={loadError} onRetry={load} />
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#7a5d26] font-medium mb-1">
          <KeyRound className="w-4 h-4" /> Seguridad
        </div>
        <h1 className="font-serif text-3xl md:text-4xl font-light">Verificación en dos pasos</h1>
        <p className="text-sm text-[#5f6b63] mt-2 leading-relaxed">
          Además de la contraseña, al entrar se pedirá un código de 6 dígitos de una app en tu
          teléfono (Google Authenticator, Microsoft Authenticator u otra). Así, aunque alguien
          conozca tu contraseña, no podrá ver los datos de los huéspedes.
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

      {factors.length > 0 ? (
        <div className="bg-white border border-[#1B1917]/10 p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-800 font-medium">
            <ShieldCheck className="w-5 h-5" /> Activada
            {requireMfa && (
              <span className="text-xs text-[#5f6b63] font-normal">
                · obligatoria para tu cuenta
              </span>
            )}
          </div>
          <ul className="divide-y divide-[#1B1917]/10">
            {factors.map((f) => (
              <li key={f.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <span>{f.friendly_name || "App de autenticación"}</span>
                {!requireMfa && (
                  <button
                    type="button"
                    onClick={() => remove(f.id)}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 text-xs text-red-700 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Desactivar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : enrollment ? (
        <form
          onSubmit={handleConfirm}
          className="bg-white border border-[#1B1917]/10 p-6 space-y-5"
        >
          <ol className="list-decimal pl-5 space-y-2 text-sm text-[#3d4540]">
            <li>Abre tu app de autenticación y elige “Agregar cuenta” → “Escanear código QR”.</li>
            <li>Escanea este código (o escribe la clave manualmente).</li>
            <li>Escribe aquí el código de 6 dígitos que aparece en la app.</li>
          </ol>
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <img
              src={enrollment.qrCode}
              alt="Código QR para la app de autenticación"
              width={180}
              height={180}
              className="border border-[#1B1917]/10 bg-white p-2"
            />
            <div className="space-y-2 min-w-0">
              <span className="block text-xs text-[#5f6b63]">Clave manual</span>
              <code className="block font-mono text-sm break-all bg-[#F7F4EF] p-2">
                {enrollment.secret}
              </code>
            </div>
          </div>
          <label className="block text-sm max-w-xs">
            <span className="block text-xs text-[#5f6b63] mb-1">Código de 6 dígitos</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="w-full border border-[#1B1917]/15 p-3 text-lg tracking-[0.4em] font-mono text-center"
            />
          </label>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="px-5 py-2.5 bg-[#10271C] text-white text-xs uppercase tracking-wider disabled:opacity-50"
            >
              {busy ? "Verificando…" : "Activar"}
            </button>
            <button
              type="button"
              onClick={() => setEnrollment(null)}
              className="px-5 py-2.5 border border-[#1B1917]/20 text-xs uppercase tracking-wider"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white border border-[#1B1917]/10 p-6 space-y-4">
          <p className="text-sm text-[#3d4540]">Todavía no está activada en tu cuenta.</p>
          <button
            type="button"
            onClick={start}
            disabled={busy}
            className="px-5 py-2.5 bg-[#10271C] text-white text-xs uppercase tracking-wider disabled:opacity-50"
          >
            {busy ? "Preparando…" : "Activar verificación en dos pasos"}
          </button>
        </div>
      )}
    </div>
  );
}
