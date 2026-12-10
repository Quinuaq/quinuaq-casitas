/**
 * Verificación anti-bots con Cloudflare Turnstile (gratuito).
 * Se activa al configurar TURNSTILE_SECRET_KEY en el servidor y
 * VITE_TURNSTILE_SITE_KEY en el build. Sin esas claves no se exige
 * (siguen activos los límites anti-spam de la base de datos).
 */
export async function verifyTurnstile(
  token: string | undefined,
  ip?: string | null,
): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return;
  if (!token) throw new Error("Confirma que no eres un robot antes de enviar.");

  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);

  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
    signal: AbortSignal.timeout(8000),
  });
  const data = (await res.json().catch(() => ({}))) as { success?: boolean };
  if (!data.success)
    throw new Error("No pudimos verificar el envío. Recarga la página e inténtalo de nuevo.");
}
