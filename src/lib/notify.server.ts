/**
 * Avisos al equipo cuando llega una solicitud de reserva o una hoja de reclamación.
 * Se envía por cada canal configurado (todos son opcionales):
 *   - Telegram:  TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID
 *   - Correo:    RESEND_API_KEY + NOTIFY_EMAIL_TO (+ NOTIFY_EMAIL_FROM opcional)
 *   - Webhook:   NOTIFY_WEBHOOK_URL (recibe JSON; útil para Make, Zapier o n8n)
 * Un fallo en el aviso nunca bloquea la reserva del huésped.
 */
export async function notifyTeam(
  subject: string,
  lines: string[],
  payload: Record<string, unknown>,
) {
  const text = [subject, "", ...lines].join("\n");
  const tasks: Promise<unknown>[] = [];

  const tgToken = process.env.TELEGRAM_BOT_TOKEN;
  const tgChat = process.env.TELEGRAM_CHAT_ID;
  if (tgToken && tgChat) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: tgChat, text, disable_web_page_preview: true }),
      }),
    );
  }

  const resendKey = process.env.RESEND_API_KEY;
  const mailTo = process.env.NOTIFY_EMAIL_TO;
  if (resendKey && mailTo) {
    tasks.push(
      fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.NOTIFY_EMAIL_FROM || "QuinuaQ Casitas <onboarding@resend.dev>",
          to: mailTo.split(",").map((s) => s.trim()),
          subject,
          text,
        }),
      }),
    );
  }

  const webhook = process.env.NOTIFY_WEBHOOK_URL;
  if (webhook) {
    tasks.push(
      fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, ...payload }),
      }),
    );
  }

  const results = await Promise.allSettled(
    tasks.map((t) =>
      Promise.race([t, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))]),
    ),
  );
  results.forEach((r) => r.status === "rejected" && console.error("[notifyTeam]", r.reason));
}

/** Envía un correo con Resend (si RESEND_API_KEY está configurada). Devuelve true si se envió. */
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.NOTIFY_EMAIL_FROM || "QuinuaQ Casitas <onboarding@resend.dev>",
        to: [to],
        subject,
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch (err) {
    console.error("[sendEmail]", err);
    return false;
  }
}
