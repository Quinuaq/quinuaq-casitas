import { Link } from "@tanstack/react-router";
import { SiteNav, SiteFooter } from "./site-nav";
import type { ReactNode } from "react";
import { WA_URL } from "@/lib/casitas";
import { ArrowIcon } from "./arrow";

export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="qq-public">
      <SiteNav />
      <main id="contenido" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
export function StayInvitation() {
  return (
    <section className="qq-stay-contact">
      <div className="qq-wrap">
        <div>
          <h2>Planea tu estancia</h2>
          <p>
            Elige tu alojamiento y tus fechas. Si necesitas ayuda, nuestro equipo puede orientarte
            por WhatsApp.
          </p>
        </div>
        <div className="qq-actions">
          <Link to="/casitas" className="qq-button">
            Elegir alojamiento <ArrowIcon diagonal={false} />
          </Link>
          <a href={WA_URL} target="_blank" rel="noreferrer" className="qq-text-link">
            Consultar por WhatsApp <ArrowIcon />
          </a>
        </div>
      </div>
    </section>
  );
}
