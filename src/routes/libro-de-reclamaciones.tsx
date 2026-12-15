import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useState } from "react";
import { PublicPage } from "@/components/public-editorial";
import { BUSINESS } from "@/lib/public-site";
import { submitComplaint, complaintText, type ComplaintReceipt } from "@/lib/complaints.functions";
import { Turnstile, TURNSTILE_SITE_KEY } from "@/components/Turnstile";
import { SITE_URL } from "@/lib/public-site";

export const Route = createFileRoute("/libro-de-reclamaciones")({
  head: () => ({
    meta: [
      { title: "Libro de Reclamaciones | Casitas QuinuaQ" },
      {
        name: "description",
        content:
          "Libro de Reclamaciones virtual de QuinuaQ Casitas, conforme al Código de Protección y Defensa del Consumidor.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/libro-de-reclamaciones` }],
  }),
  component: ComplaintsBookPage,
});

const EMPTY = {
  type: "reclamo" as "reclamo" | "queja",
  name: "",
  docType: "DNI" as "DNI" | "CE" | "Pasaporte" | "RUC" | "Otro",
  docNumber: "",
  address: "",
  phone: "",
  email: "",
  isMinor: false,
  guardian: "",
  itemType: "servicio" as "producto" | "servicio",
  itemDescription: "",
  amount: "",
  reservationCode: "",
  detail: "",
  request: "",
};

function ComplaintsBookPage() {
  const send = useServerFn(submitComplaint);
  const [form, setForm] = useState(EMPTY);
  const [privacy, setPrivacy] = useState(false);
  const [token, setToken] = useState<string | undefined>();
  const onToken = useCallback((t: string | undefined) => setToken(t), []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ComplaintReceipt | null>(null);

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const amount = form.amount.trim() ? Number(form.amount.replace(",", ".")) : undefined;
      const result = await send({
        data: {
          ...form,
          amount: amount !== undefined && !Number.isNaN(amount) ? amount : undefined,
          privacyAccepted: true,
          turnstileToken: token,
        },
      });
      setReceipt(result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setError(
        err?.message?.includes("[")
          ? "Revisa los campos obligatorios."
          : err?.message || "No se pudo enviar.",
      );
    } finally {
      setSaving(false);
    }
  };

  const canSubmit = privacy && (!TURNSTILE_SITE_KEY || Boolean(token)) && !saving;

  return (
    <PublicPage>
      <section className="qq-editorial-heading qq-wrap">
        <div>
          <h1>
            Libro de
            <br />
            Reclamaciones
          </h1>
        </div>
        <p>
          Conforme a lo establecido en el Código de Protección y Defensa del Consumidor, contamos
          con un Libro de Reclamaciones a tu disposición. Registra aquí tu reclamo o queja.
        </p>
      </section>

      <section className="qq-wrap qq-legal">
        <dl className="qq-legal-provider">
          <div>
            <dt>Proveedor</dt>
            <dd>{BUSINESS.legalName || BUSINESS.tradeName}</dd>
          </div>
          {BUSINESS.ruc && (
            <div>
              <dt>RUC</dt>
              <dd>{BUSINESS.ruc}</dd>
            </div>
          )}
          <div>
            <dt>Domicilio</dt>
            <dd>{BUSINESS.address}</dd>
          </div>
        </dl>

        {receipt ? (
          <div className="qq-legal-receipt" role="status">
            <h2>Hoja registrada: {receipt.code}</h2>
            <p>
              Responderemos a <strong>{receipt.email}</strong> en un plazo máximo de 15 días
              hábiles, a más tardar el{" "}
              <strong>
                {new Date(`${receipt.dueDate}T12:00:00`).toLocaleDateString("es-PE", {
                  dateStyle: "long",
                })}
              </strong>
              .
              {receipt.emailSent
                ? " Te enviamos una copia de esta hoja a tu correo."
                : " Guarda o imprime esta constancia como copia de tu hoja."}
            </p>
            <pre className="qq-legal-copy">{complaintText(receipt)}</pre>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="qq-button" onClick={() => window.print()}>
                Imprimir o guardar en PDF
              </button>
              <Link to="/" className="qq-button qq-button-secondary">
                Volver al inicio
              </Link>
            </div>
          </div>
        ) : (
          <form
            className="qq-booking-form qq-legal-form"
            onSubmit={handleSubmit}
            noValidate={false}
          >
            <fieldset>
              <legend>1. Identificación del consumidor</legend>
              <label>
                <span>Nombre completo *</span>
                <input
                  required
                  minLength={3}
                  maxLength={160}
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  autoComplete="name"
                />
              </label>
              <div className="qq-legal-row">
                <label>
                  <span>Tipo de documento *</span>
                  <select
                    value={form.docType}
                    onChange={(e) => set("docType", e.target.value as typeof form.docType)}
                  >
                    <option>DNI</option>
                    <option value="CE">Carné de extranjería</option>
                    <option>Pasaporte</option>
                    <option>RUC</option>
                    <option>Otro</option>
                  </select>
                </label>
                <label>
                  <span>Número de documento *</span>
                  <input
                    required
                    minLength={5}
                    maxLength={20}
                    value={form.docNumber}
                    onChange={(e) => set("docNumber", e.target.value)}
                  />
                </label>
              </div>
              <label>
                <span>Domicilio *</span>
                <input
                  required
                  minLength={5}
                  maxLength={250}
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                  autoComplete="street-address"
                />
              </label>
              <div className="qq-legal-row">
                <label>
                  <span>Teléfono</span>
                  <input
                    type="tel"
                    maxLength={40}
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    autoComplete="tel"
                  />
                </label>
                <label>
                  <span>Correo electrónico * (aquí recibirás la respuesta)</span>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    autoComplete="email"
                  />
                </label>
              </div>
              <label className="qq-consent">
                <input
                  type="checkbox"
                  checked={form.isMinor}
                  onChange={(e) => set("isMinor", e.target.checked)}
                />
                <span>Soy menor de edad</span>
              </label>
              {form.isMinor && (
                <label>
                  <span>Nombre del padre, madre o apoderado *</span>
                  <input
                    required
                    minLength={3}
                    maxLength={160}
                    value={form.guardian}
                    onChange={(e) => set("guardian", e.target.value)}
                  />
                </label>
              )}
            </fieldset>

            <fieldset>
              <legend>2. Identificación del bien contratado</legend>
              <div className="qq-legal-row">
                <label>
                  <span>Tipo *</span>
                  <select
                    value={form.itemType}
                    onChange={(e) => set("itemType", e.target.value as typeof form.itemType)}
                  >
                    <option value="servicio">Servicio</option>
                    <option value="producto">Producto</option>
                  </select>
                </label>
                <label>
                  <span>Monto reclamado (S/)</span>
                  <input
                    inputMode="decimal"
                    value={form.amount}
                    onChange={(e) => set("amount", e.target.value)}
                  />
                </label>
              </div>
              <label>
                <span>Descripción *</span>
                <input
                  required
                  minLength={3}
                  maxLength={500}
                  placeholder="Ej. Estancia en Suite Munay Wasi, 12 al 14 de diciembre"
                  value={form.itemDescription}
                  onChange={(e) => set("itemDescription", e.target.value)}
                />
              </label>
              <label>
                <span>Código de reserva (si lo tienes)</span>
                <input
                  maxLength={40}
                  placeholder="QQ-2026-XXXXX"
                  value={form.reservationCode}
                  onChange={(e) => set("reservationCode", e.target.value)}
                />
              </label>
            </fieldset>

            <fieldset>
              <legend>3. Detalle de la reclamación</legend>
              <div className="qq-legal-types" role="radiogroup" aria-label="Tipo de reclamación">
                <label className="qq-consent">
                  <input
                    type="radio"
                    name="type"
                    checked={form.type === "reclamo"}
                    onChange={() => set("type", "reclamo")}
                  />
                  <span>
                    <strong>Reclamo:</strong> disconformidad relacionada con los productos o
                    servicios.
                  </span>
                </label>
                <label className="qq-consent">
                  <input
                    type="radio"
                    name="type"
                    checked={form.type === "queja"}
                    onChange={() => set("type", "queja")}
                  />
                  <span>
                    <strong>Queja:</strong> disconformidad no relacionada con los productos o
                    servicios, o malestar respecto a la atención al público.
                  </span>
                </label>
              </div>
              <label>
                <span>Detalle *</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={3000}
                  rows={5}
                  value={form.detail}
                  onChange={(e) => set("detail", e.target.value)}
                />
              </label>
              <label>
                <span>Pedido *</span>
                <textarea
                  required
                  minLength={3}
                  maxLength={2000}
                  rows={3}
                  value={form.request}
                  onChange={(e) => set("request", e.target.value)}
                />
              </label>
            </fieldset>

            <label className="qq-consent">
              <input
                type="checkbox"
                checked={privacy}
                onChange={(e) => setPrivacy(e.target.checked)}
                required
              />
              <span>
                Acepto el tratamiento de mis datos para atender esta reclamación, según el{" "}
                <Link to="/privacidad" target="_blank">
                  aviso de privacidad
                </Link>
                .
              </span>
            </label>
            <Turnstile onToken={onToken} />
            {error && (
              <p role="alert" className="qq-form-warning">
                {error}
              </p>
            )}
            <button type="submit" className="qq-button" disabled={!canSubmit}>
              {saving ? "Enviando…" : "Enviar hoja de reclamación"}
            </button>
            <p className="qq-form-disclaimer">
              Responderemos en un plazo máximo de 15 días hábiles. La formulación del reclamo no
              impide acudir a otras vías de solución de controversias ni es requisito previo para
              interponer una denuncia ante el INDECOPI.
            </p>
          </form>
        )}
      </section>
    </PublicPage>
  );
}
