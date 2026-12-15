import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { WA_URL } from "@/lib/casitas";
import { PublicMotion } from "./public-motion";
import { ArrowIcon } from "./arrow";
import { RESTAURANT_URL, EVENTS_URL, BUSINESS } from "@/lib/public-site";

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      to="/"
      className={`qq-brand${light ? " qq-brand-light" : ""}`}
      aria-label="QuinuaQ, inicio"
    >
      <span className="qq-brand-image">
        <img
          src="/logo-casitas.png"
          alt="QuinuaQ"
          style={{
            filter: light ? "brightness(0) invert(1)" : "none",
            transition: "filter 0.35s ease",
          }}
        />
      </span>
    </Link>
  );
}

export function SiteNav({ variant = "solid" }: { variant?: "overlay" | "solid" }) {
  const [open, setOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    if (variant !== "overlay") return;
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [variant]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const menuElement = dialog.current;
    const triggerElement = trigger.current;
    document.body.style.overflow = "hidden";
    menuElement?.showModal();
    return () => {
      document.body.style.overflow = previousOverflow;
      menuElement?.close();
      triggerElement?.focus();
    };
  }, [open]);

  const links = (
    <>
      <Link
        to="/casitas"
        className={pathname.startsWith("/casitas") ? "is-active" : ""}
        aria-current={pathname.startsWith("/casitas") ? "page" : undefined}
        onClick={() => setOpen(false)}
      >
        Las casitas
      </Link>
      <Link
        to="/el-lugar"
        aria-current={pathname === "/el-lugar" ? "page" : undefined}
        className={pathname === "/el-lugar" ? "is-active" : ""}
        onClick={() => setOpen(false)}
      >
        El lugar
      </Link>
      <Link
        to="/contacto"
        aria-current={pathname === "/contacto" ? "page" : undefined}
        className={pathname === "/contacto" ? "is-active" : ""}
        onClick={() => setOpen(false)}
      >
        Planea tu visita
      </Link>
      <a href={EVENTS_URL} onClick={() => setOpen(false)}>
        Eventos
      </a>
    </>
  );

  const isOverlay = variant === "overlay";
  const showLightBrand = isOverlay && !isScrolled;

  return (
    <>
      <PublicMotion />
      <a className="qq-skip" href="#contenido">
        Saltar al contenido
      </a>
      <header
        className={`qq-header ${
          isOverlay ? `qq-header-overlay ${isScrolled ? "qq-header-scrolled" : ""}` : ""
        }`}
      >
        <div className="qq-header-inner">
          <button
            ref={trigger}
            className="qq-menu-trigger"
            type="button"
            aria-label="Abrir menú"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls="casitas-menu"
            onClick={() => setOpen(true)}
          >
            <span />
            <span />
          </button>
          <nav className="qq-nav" aria-label="Navegación principal">
            {links}
          </nav>
          <Brand light={showLightBrand} />
          <div className="qq-header-actions">
            <a className="qq-property-switch" href={RESTAURANT_URL}>
              Restaurante <ArrowIcon />
            </a>
            <Link to="/casitas" className="qq-button qq-header-book">
              Reservar <ArrowIcon diagonal={false} />
            </Link>
          </div>
        </div>
      </header>
      {open && (
        <dialog
          ref={dialog}
          id="casitas-menu"
          className="qq-menu"
          aria-label="Menú de Casitas QuinuaQ"
          onCancel={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === dialog.current) setOpen(false);
          }}
        >
          <div className="qq-menu-top">
            <Brand light={false} />
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar menú">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none">
                <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </button>
          </div>
          <nav aria-label="Navegación móvil">
            {links}
            <a href={RESTAURANT_URL}>
              Restaurante <ArrowIcon />
            </a>
          </nav>
          <Link to="/casitas" className="qq-button" onClick={() => setOpen(false)}>
            Elegir una casita <ArrowIcon />
          </Link>
          <p>
            Lorenzayocc, Quinua.
            <br />
            Ayacucho, Perú.
          </p>
        </dialog>
      )}
    </>
  );
}

export function SiteFooter() {
  return (
    <footer
      className="qq-luxury-footer bg-[#08140E] text-[#FBF8F1] border-t border-white/10"
      aria-label="Pie de página"
    >
      {/* Main Multi-Column Footer Grid */}
      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-16 sm:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 sm:gap-12 lg:gap-12 items-start">
          {/* Col 1: Brand & Direct Booking Anchor (4 cols) */}
          <div className="lg:col-span-4 space-y-5">
            <Brand light={true} />
            <p className="text-sm font-sans font-light text-white/70 leading-relaxed max-w-sm">
              Refugio de montaña & cocina ayacuchana en Lorenzayocc, Quinua. Espacios de silencio,
              chimeneas a leña y hospitalidad formativa con propósito social.
            </p>

            <div className="pt-2">
              <Link
                to="/casitas"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#c8361a] hover:bg-[#a82c14] text-white text-xs font-sans font-bold tracking-[0.16em] uppercase transition-colors duration-200"
              >
                <span>Planifica tu Estancia</span>
                <ArrowIcon diagonal={false} />
              </Link>
            </div>
          </div>

          {/* Col 2: Las Casitas (3 cols) */}
          <div className="lg:col-span-3 space-y-4">
            <h2 className="qq-footer-title text-xs font-sans font-bold tracking-[0.2em] text-[#E2B94E] uppercase">
              Las Estancias
            </h2>
            <ul className="space-y-3 text-sm font-sans text-white/70">
              <li>
                <Link to="/casitas" className="hover:text-white transition-colors">
                  Todas las casitas & tarifas
                </Link>
              </li>
              <li>
                <Link
                  to="/casitas/$id"
                  params={{ id: "betsy" }}
                  className="hover:text-white transition-colors"
                >
                  Suite Munay Wasi · Parejas
                </Link>
              </li>
              <li>
                <Link
                  to="/casitas/$id"
                  params={{ id: "kallen-4" }}
                  className="hover:text-white transition-colors"
                >
                  Suite Samay Wasi · Familiar
                </Link>
              </li>
              <li>
                <Link
                  to="/casitas/$id"
                  params={{ id: "duplex" }}
                  className="hover:text-white transition-colors"
                >
                  Habitación Dúplex · Grupos
                </Link>
              </li>
              <li>
                <Link
                  to="/casitas/$id"
                  params={{ id: "matrimonial" }}
                  className="hover:text-white transition-colors"
                >
                  Habitación Matrimonial
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: El Lugar & Experiencias (2 cols) */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="qq-footer-title text-xs font-sans font-bold tracking-[0.2em] text-[#E2B94E] uppercase">
              Experiencias
            </h2>
            <ul className="space-y-3 text-sm font-sans text-white/70">
              <li>
                <Link to="/el-lugar" className="hover:text-white transition-colors">
                  El mirador & queuñas
                </Link>
              </li>
              <li>
                <a
                  href={RESTAURANT_URL}
                  className="hover:text-white transition-colors inline-flex items-center gap-1.5"
                >
                  <span>Cocina 3 Tenedores</span>
                  <ArrowIcon />
                </a>
              </li>
              <li>
                <a
                  href="https://mamaalice.org/"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-1.5 text-[#E2B94E]/90 hover:text-[#E2B94E]"
                >
                  <span>Mama Alice</span>
                  <ArrowIcon />
                </a>
              </li>
              <li>
                <Link to="/contacto" className="hover:text-white transition-colors">
                  Cómo llegar a Quinua
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Contacto Directo (3 cols) */}
          <div className="lg:col-span-3 space-y-4">
            <h2 className="qq-footer-title text-xs font-sans font-bold tracking-[0.2em] text-[#E2B94E] uppercase">
              Contacto & Llegada
            </h2>
            <div className="space-y-3 text-sm font-sans text-white/70">
              <p className="leading-relaxed">
                Jr. 9 de Diciembre s/n, Lorenzayocc, Quinua, Huamanga, Ayacucho · Perú.
              </p>
              <p>
                <a
                  href={WA_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-white hover:text-[#E2B94E] transition-colors font-medium"
                >
                  WhatsApp: +51 946 393 256
                </a>
              </p>
              <p>
                <a
                  href="mailto:info.quinuaq@gmail.com"
                  className="text-white/80 hover:text-white transition-colors"
                >
                  info.quinuaq@gmail.com
                </a>
              </p>
              <div className="pt-3 border-t border-white/10 text-xs text-white/50">
                <span>Check-in: 14:00 hrs · Check-out: 12:00 hrs</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar & Certifications */}
      <div className="border-t border-white/10 py-7 px-6 sm:px-10 lg:px-12 bg-black/30">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-sans text-white/55">
          <div>
            <p>
              © {new Date().getFullYear()} {BUSINESS.legalName || BUSINESS.tradeName} · Todos los
              derechos reservados
              {BUSINESS.ruc ? ` · RUC ${BUSINESS.ruc}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <span>
              Alianza con{" "}
              <a
                href="https://mamaalice.org/"
                target="_blank"
                rel="noreferrer"
                className="text-[#E2B94E] hover:underline underline-offset-4"
              >
                Mama Alice
              </a>
            </span>
            <span className="text-white/20">|</span>
            <Link
              to="/libro-de-reclamaciones"
              className="hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M4 4h12l4 4v12H4z M8 11h8 M8 15h6" />
              </svg>
              <span>Libro de Reclamaciones</span>
            </Link>
            <span className="text-white/20">|</span>
            <Link to="/privacidad" className="hover:text-white transition-colors">
              Privacidad
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
