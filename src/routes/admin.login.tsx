import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  signInAdmin,
  signOutAdmin,
  isCurrentUserAdmin,
  needsMfaCode,
  verifyMfaCode,
} from "@/lib/auth";
import { ShieldCheck, Lock, Mail, ArrowRight, Sparkles } from "lucide-react";

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [{ title: "Acceso Administrativo — QuinuaQ Casitas" }],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    motivo: typeof search.motivo === "string" ? search.motivo : undefined,
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const search = Route.useSearch() as { motivo?: string };
  const [error, setError] = useState<string | null>(
    search.motivo === "sin-permiso"
      ? "Tu cuenta no tiene acceso al panel. Pide a un administrador que la autorice."
      : null,
  );

  // Paso 2: código de la app de autenticación (si la cuenta tiene verificación en dos pasos).
  const [codeStep, setCodeStep] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    // Volver de /admin con sesión iniciada pero sin el código.
    if (search.motivo === "codigo") needsMfaCode().then((needs) => needs && setCodeStep(true));
  }, [search.motivo]);

  const finishLogin = async () => {
    if (!(await isCurrentUserAdmin())) {
      await signOutAdmin();
      setCodeStep(false);
      throw new Error(
        "Tu cuenta no tiene acceso al panel. Pide a un administrador que la autorice.",
      );
    }
    navigate({ to: "/admin" as any, replace: true });
  };

  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await verifyMfaCode(code);
      await finishLogin();
    } catch (err: any) {
      setError(err?.message || "Código incorrecto.");
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await signInAdmin(email.trim(), password);
      if (await needsMfaCode()) {
        setCodeStep(true);
        setLoading(false);
        return;
      }
      if (!(await isCurrentUserAdmin())) {
        await signOutAdmin();
        throw new Error(
          "Tu cuenta no tiene acceso al panel. Pide a un administrador que la autorice.",
        );
      }
      navigate({ to: "/admin" as any, replace: true });
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Credenciales incorrectas. Verifica tu correo y contraseña.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F4EF] flex flex-col justify-center items-center p-6 text-[#1B1917] font-sans">
      <div className="w-full max-w-md bg-white border border-[#1B1917]/10 p-8 md:p-10 shadow-xl space-y-8">
        {/* Header Branding */}
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#10271C] text-[#d1ae6a] flex items-center justify-center mx-auto shadow-md">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-serif text-3xl text-[#1B1917] font-light">QuinuaQ Casitas</h1>
            <span className="text-xs uppercase tracking-[0.25em] text-[#7a5d26] font-medium block mt-1">
              Acceso a Administración
            </span>
          </div>
          <p className="text-xs text-[#6B635A] max-w-xs mx-auto">
            Ingresa con tu cuenta autorizada para gestionar reservas, bloqueos y canales.
          </p>
        </div>

        {codeStep ? (
          <form onSubmit={handleCode} className="space-y-5">
            <div>
              <label
                htmlFor="mfa-code"
                className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1.5"
              >
                Código de verificación
              </label>
              <p className="text-xs text-[#5f6b63] mb-3">
                Abre tu app de autenticación y escribe el código de 6 dígitos de “Panel QuinuaQ”.
              </p>
              <input
                id="mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3.5 py-3 text-xl tracking-[0.5em] text-center font-mono focus:outline-none focus:border-[#9C7A3C]"
              />
            </div>
            {error && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded"
              >
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full py-3.5 bg-[#10271C] hover:bg-[#7a5d26] text-white text-xs uppercase tracking-wider transition-colors font-medium disabled:opacity-50"
            >
              {loading ? "Verificando..." : "Verificar y entrar"}
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOutAdmin();
                setCodeStep(false);
                setCode("");
              }}
              className="w-full text-xs underline text-[#5f6b63]"
            >
              Usar otra cuenta
            </button>
          </form>
        ) : (
          <>
            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1.5 flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-[#7a5d26]" />
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  required
                  placeholder="administracion@quinuaq.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3.5 py-2.5 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.25em] text-[#6b6358] mb-1.5 flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-[#7a5d26]" />
                  Contraseña
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#F7F4EF] border border-[#1B1917]/10 px-3.5 py-2.5 text-xs text-[#1B1917] focus:outline-none focus:border-[#9C7A3C]"
                />
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-[#10271C] hover:bg-[#9C7A3C] text-white text-xs uppercase tracking-wider transition-colors duration-300 font-medium flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                <span>{loading ? "Verificando..." : "Ingresar al Panel"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </>
        )}

        <div className="pt-4 border-t border-[#1B1917]/10 text-center text-[11px] text-[#6b6358]">
          <p>© {new Date().getFullYear()} QuinuaQ Hospitality OS</p>
        </div>
      </div>
    </div>
  );
}
