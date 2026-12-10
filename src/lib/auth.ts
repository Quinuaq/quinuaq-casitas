import { supabase } from "./supabase-pms";

export async function signInAdmin(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(
      error.message === "Invalid login credentials"
        ? "Credenciales incorrectas. Verifica tu correo y contraseña."
        : error.message,
    );
  }
  return data;
}

export async function signOutAdmin() {
  const { error } = await supabase.auth.signOut();
  if (error) console.error("[signOutAdmin] error", error);
}

export async function getAdminSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/** true solo si el usuario con sesión está registrado en la tabla admin_users. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) {
    console.error("[isCurrentUserAdmin]", error);
    return false;
  }
  return data === true;
}

// -----------------------------------------------------------------------------
// Verificación en dos pasos (TOTP: Google Authenticator, Microsoft Authenticator, 1Password…)
// -----------------------------------------------------------------------------

/** ¿La sesión actual necesita el código de 6 dígitos para llegar a aal2? */
export async function needsMfaCode(): Promise<boolean> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return false;
  return data.currentLevel === "aal1" && data.nextLevel === "aal2";
}

/** Verifica el código de la app de autenticación para la sesión actual. */
export async function verifyMfaCode(code: string): Promise<void> {
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error(error.message);
  const totp = factors.totp.find((f) => f.status === "verified");
  if (!totp) throw new Error("Esta cuenta no tiene la verificación en dos pasos activada.");
  const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
    factorId: totp.id,
    code: code.trim(),
  });
  if (verifyErr)
    throw new Error("Código incorrecto o vencido. Inténtalo con el código actual de tu app.");
}

export async function listMfaFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw new Error(error.message);
  return data.totp;
}

/** Paso 1 de la activación: devuelve el QR (SVG) y la clave para la app. */
export async function startMfaEnrollment() {
  // Quita intentos anteriores sin terminar para que no se acumulen.
  const { data: existing } = await supabase.auth.mfa.listFactors();
  for (const f of existing?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `Panel QuinuaQ ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error) throw new Error(error.message);
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

/** Paso 2 de la activación: confirma con el primer código de la app. */
export async function confirmMfaEnrollment(factorId: string, code: string): Promise<void> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  if (error)
    throw new Error("El código no coincide. Revisa la hora de tu teléfono e inténtalo otra vez.");
}

export async function removeMfaFactor(factorId: string): Promise<void> {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw new Error(error.message);
}

/** ¿El usuario está registrado como administrador y se le exige el código? */
export async function getAdminAccountStatus(): Promise<{
  isRegistered: boolean;
  requireMfa: boolean;
  role: "gerencia" | "recepcion";
}> {
  const { data, error } = await supabase.rpc("admin_account_status");
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) return { isRegistered: false, requireMfa: false, role: "recepcion" };
  return {
    isRegistered: Boolean(row.is_registered),
    requireMfa: Boolean(row.require_mfa),
    // Si la migración de roles aún no se aplicó, la columna no existe: se trata como gerencia.
    role: row.role === "recepcion" ? "recepcion" : "gerencia",
  };
}
