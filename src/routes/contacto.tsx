import { ArrowIcon } from "@/components/arrow";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicPage } from "@/components/public-editorial";
import { WA_URL } from "@/lib/casitas";
import { MAPS_URL } from "@/lib/public-site";
import { srcSetFor } from "@/lib/images";
import { SITE_URL } from "@/lib/public-site";
export const Route = createFileRoute("/contacto")({
  head: () => ({
    meta: [
      { title: "Planea tu visita | Casitas QuinuaQ" },
      {
        name: "description",
        content:
          "Ubicación, contacto y preguntas para preparar tu estancia en Casitas QuinuaQ, Lorenzayocc, Quinua, Ayacucho.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/contacto` }],
  }),
  component: ContactPage,
});
function ContactPage() {
  return (
    <PublicPage>
      <section className="qq-editorial-heading qq-wrap">
        <div>
          <h1>
            Ubicación
            <br />y contacto
          </h1>
        </div>
        <p>
          Encuéntranos en Lorenzayocc, Quinua. Consulta tus fechas, disponibilidad y detalles de tu
          alojamiento con nuestro equipo.
        </p>
      </section>
      <section className="qq-contact-layout qq-wrap">
        <div className="qq-contact-card">
          <h2 data-reveal="title">
            Será un gusto
            <br />
            recibirte.
          </h2>
          <a className="qq-contact-phone" href="tel:+51946393256">
            +51 946 393 256
          </a>
          <a href="mailto:info.quinuaq@gmail.com">info.quinuaq@gmail.com</a>
          <p>
            Jr. 9 de Diciembre s/n
            <br />
            Lorenzayocc · Quinua, Ayacucho
          </p>
          <a href={WA_URL} target="_blank" rel="noreferrer" className="qq-button">
            Escríbenos por WhatsApp <ArrowIcon />
          </a>
        </div>
        <a
          className="qq-location-photo"
          href={MAPS_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Abrir la ubicación de QuinuaQ en Google Maps"
        >
          <img
            src="/images/atardecer-quinuaq.jpg"
            srcSet={srcSetFor("/images/atardecer-quinuaq.jpg")}
            sizes="(max-width: 768px) 100vw, 50vw"
            alt="El paisaje de QuinuaQ al atardecer"
          />
          <span>
            Ver ubicación en Google Maps <ArrowIcon />
          </span>
        </a>
      </section>
      <section className="qq-contact-faq qq-wrap">
        <div>
          <h2 data-reveal="title">
            Antes
            <br />
            de tu visita
          </h2>
        </div>
        <div>
          <details>
            <summary>
              ¿Cómo se confirma mi reserva?<span>+</span>
            </summary>
            <p>
              Elige una casita y envía tu solicitud con tus fechas. El equipo confirmará
              disponibilidad, tarifa y condiciones de pago antes de formalizar la reserva.
            </p>
            <Link to="/casitas">
              Ver las casitas <ArrowIcon />
            </Link>
          </details>
          <details>
            <summary>
              ¿Dónde consulto el ingreso y la salida?<span>+</span>
            </summary>
            <p>
              Coordina los horarios con nuestro equipo al reservar. Cuéntanos si necesitas llegar
              temprano o salir más tarde para revisar las opciones.
            </p>
          </details>
          <details>
            <summary>
              ¿Puedo combinar mi estancia con el restaurante?<span>+</span>
            </summary>
            <p>
              Sí, puedes coordinar ambas experiencias con el equipo. Consulta horarios,
              disponibilidad y qué incluye tu tarifa de alojamiento.
            </p>
          </details>
          <details>
            <summary>
              ¿Qué pasa si tengo una necesidad especial?<span>+</span>
            </summary>
            <p>
              Antes de reservar, consúltanos sobre accesibilidad, restricciones alimentarias o
              requerimientos de tu grupo. Te ayudaremos a elegir una opción adecuada.
            </p>
          </details>
        </div>
      </section>
    </PublicPage>
  );
}
