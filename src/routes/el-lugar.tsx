import { ArrowIcon } from "@/components/arrow";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicPage, StayInvitation } from "@/components/public-editorial";
import { RESTAURANT_URL } from "@/lib/public-site";
import { srcSetFor } from "@/lib/images";
import { SITE_URL } from "@/lib/public-site";

export const Route = createFileRoute("/el-lugar")({
  head: () => ({
    meta: [
      { title: "El lugar · Campo y paisaje | Casitas QuinuaQ" },
      {
        name: "description",
        content:
          "El paisaje de Quinua, la cocina de QuinuaQ y tiempo para desconectar en Ayacucho. Conoce el entorno de tu estancia.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/el-lugar` }],
  }),
  component: PlacePage,
});
function PlacePage() {
  return (
    <PublicPage>
      <section className="qq-editorial-heading qq-wrap">
        <div>
          <h1>
            El campo
            <br />
            de Quinua.
          </h1>
        </div>
        <p>
          En Lorenzayocc, Quinua, nuestras casitas comparten el paisaje de Ayacucho
          con las terrazas y la cocina del restaurante QuinuaQ.
        </p>
      </section>
      <figure className="qq-wide-photo qq-wrap">
        <img
          src="/images/atardecer-quinuaq.jpg"
          srcSet={srcSetFor("/images/atardecer-quinuaq.jpg")}
          sizes="100vw"
          alt="El atardecer y las montañas desde el mirador de QuinuaQ"
          fetchPriority="high"
        />
        <figcaption>El paisaje de QuinuaQ, al final del día.</figcaption>
      </figure>
      <section className="qq-place-notes qq-wrap">
        <div>
          <h2 data-reveal="title">
            El paisaje
            <br />
            de tu estancia
          </h2>
        </div>
        <div>
          <article>
            <div>
              <h3>El paisaje, sin más.</h3>
              <p>
                Un momento junto al mirador, el aire del campo y tiempo para mirar cómo cae la
                tarde.
              </p>
            </div>
          </article>
          <article>
            <div>
              <h3>La mesa que nos reúne.</h3>
              <p>
                Acércate a la cocina de Ayacucho en nuestro restaurante. Coordina tu visita y
                consulta sus horarios con el equipo.
              </p>
            </div>
          </article>
          <article>
            <div>
              <h3>Quinua, por descubrir.</h3>
              <p>
                Haz espacio para conocer el pueblo y su tradición artesanal. Pregúntanos cómo
                organizar tu recorrido.
              </p>
            </div>
          </article>
        </div>
      </section>
      <section className="qq-restaurant-story">
        <figure>
          <img
            src="/images/mesa-quinuaq.jpg"
            srcSet={srcSetFor("/images/mesa-quinuaq.jpg")}
            sizes="(max-width: 768px) 100vw, 50vw"
            alt="La mesa del restaurante QuinuaQ con platos de la región y el valle de fondo"
            loading="lazy"
          />
        </figure>
        <div>
          <h2 data-reveal="title">
            El viaje también
            <br />
            se sirve a la mesa.
          </h2>
          <p>
            Productos de nuestra tierra, recetas queridas y una cocina con propósito social.
            Restaurante y Casitas comparten una misma forma de recibir.
          </p>
          <a href={RESTAURANT_URL} className="qq-text-link">
            Conoce nuestra cocina <ArrowIcon />
          </a>
        </div>
      </section>
      <section className="qq-purpose-link qq-wrap">
        <h2 data-reveal="title">
          Nuestra gente.
          <br />
          Nuestra razón.
        </h2>
        <p>
          Conoce el proyecto de formación de QuinuaQ junto a Mama Alice y la historia que nos une a
          Ayacucho.
        </p>
        <a href={RESTAURANT_URL.replace(/\/$/, "") + "/historia"} className="qq-text-link">
          Nuestro propósito <ArrowIcon />
        </a>
        <Link to="/contacto" className="qq-text-link">
          Cómo llegar <ArrowIcon />
        </Link>
      </section>
      <StayInvitation />
    </PublicPage>
  );
}
