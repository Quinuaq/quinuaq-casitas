import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicPage } from "@/components/public-editorial";
import { BUSINESS } from "@/lib/public-site";
import { SITE_URL } from "@/lib/public-site";

export const Route = createFileRoute("/privacidad")({
  head: () => ({
    meta: [
      { title: "Aviso de privacidad | Casitas QuinuaQ" },
      {
        name: "description",
        content:
          "Cómo QuinuaQ Casitas trata los datos personales de quienes solicitan una estancia.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/privacidad` }],
  }),
  component: PrivacyPage,
});

/*
 * Texto base conforme a la Ley 29733 de Protección de Datos Personales.
 * Revísalo con tu asesor legal y completa razón social y RUC en src/lib/public-site.ts.
 */
function PrivacyPage() {
  const owner = BUSINESS.legalName || BUSINESS.tradeName;
  return (
    <PublicPage>
      <section className="qq-editorial-heading qq-wrap">
        <div>
          <h1>
            Aviso de
            <br />
            privacidad
          </h1>
        </div>
        <p>Qué datos pedimos, para qué los usamos y cómo puedes ejercer tus derechos.</p>
      </section>

      <article className="qq-wrap qq-legal qq-legal-text">
        <p className="qq-legal-updated">Última actualización: 4 de diciembre de 2026</p>

        <h2>1. Responsable</h2>
        <p>
          {owner}
          {BUSINESS.ruc ? `, con RUC ${BUSINESS.ruc}` : ""}, con domicilio en {BUSINESS.address}.
          Contacto: <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> · {BUSINESS.phone}.
        </p>

        <h2>2. Datos que tratamos</h2>
        <ul>
          <li>
            <strong>Solicitudes de estancia:</strong> nombre, teléfono o WhatsApp, correo
            (opcional), fechas, número de huéspedes y el mensaje que nos escribas.
          </li>
          <li>
            <strong>Pagos:</strong> monto, medio de pago y número de operación del adelanto o saldo.
            No guardamos números de tarjeta.
          </li>
          <li>
            <strong>Libro de Reclamaciones:</strong> además, tipo y número de documento y domicilio,
            que la norma exige.
          </li>
        </ul>

        <h2>3. Para qué los usamos</h2>
        <ul>
          <li>
            Responder tu solicitud, confirmar la disponibilidad y gestionar tu reserva y tus pagos.
          </li>
          <li>Comunicarnos contigo sobre tu estancia por WhatsApp, teléfono o correo.</li>
          <li>
            Atender reclamos y quejas y cumplir obligaciones legales, contables y tributarias.
          </li>
        </ul>
        <p>
          No usamos tus datos para publicidad ni los vendemos. Solo te enviaremos promociones si nos
          lo pides.
        </p>

        <h2>4. Con quién los compartimos</h2>
        <p>
          Con proveedores que nos prestan servicios tecnológicos para operar la web y el sistema de
          reservas (alojamiento web y base de datos en la nube), que pueden almacenar la información
          fuera del Perú y solo la tratan por encargo nuestro. Si eliges continuar por WhatsApp, esa
          conversación se rige además por las condiciones de WhatsApp. También podemos entregar
          datos a las autoridades cuando la ley lo exija.
        </p>

        <h2>5. Cuánto tiempo los conservamos</h2>
        <p>
          Mientras gestionamos tu solicitud o estancia y, después, durante los plazos que exigen las
          normas tributarias y de protección al consumidor. Las solicitudes que no llegan a
          confirmarse se cancelan automáticamente.
        </p>

        <h2>6. Tus derechos</h2>
        <p>
          Puedes pedir acceso, rectificación, cancelación u oposición al tratamiento de tus datos
          escribiendo a <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> con tu nombre y
          una copia de tu documento. Te responderemos dentro de los plazos legales. Si no estás
          conforme con la respuesta, puedes acudir a la Autoridad Nacional de Protección de Datos
          Personales del Ministerio de Justicia y Derechos Humanos.
        </p>

        <h2>7. Seguridad</h2>
        <p>
          Solo el personal autorizado accede al sistema de reservas, con cuentas personales y
          conexión cifrada.
        </p>

        <p>
          <Link to="/libro-de-reclamaciones">Libro de Reclamaciones</Link> ·{" "}
          <Link to="/contacto">Contacto</Link>
        </p>
      </article>
    </PublicPage>
  );
}
