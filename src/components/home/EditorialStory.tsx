import { Link } from "@tanstack/react-router";
import { ArrowIcon } from "@/components/arrow";
import { RESTAURANT_URL, REVIEWS_URL } from "@/lib/public-site";
import { WA_URL } from "@/lib/casitas";
import { srcSetFor } from "@/lib/images";

export function EditorialStory() {
  return (
    <div className="w-full bg-[#FAF9F5] text-[#1a1919] space-y-24 lg:space-y-32 py-20 lg:py-28 overflow-hidden">
      {/* Story Block 1: La Cocina de QuinuaQ — MLP .b4 alternating style */}
      <section
        className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-12"
        aria-labelledby="kitchen-story-title"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Text Left */}
          <div className="lg:col-span-5 space-y-6">
            <span className="text-[11px] font-sans font-bold tracking-[0.25em] text-[#BB5A3E] uppercase">
              Gastronomía de Altura · 3 Tenedores
            </span>
            <h2
              id="kitchen-story-title"
              className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold uppercase tracking-tight text-[#1a1919] leading-[1.1]"
            >
              Fuego, Valle &{" "}
              <span className="font-serif italic text-[#BB5A3E] lowercase tracking-normal font-light">
                raíces andinas
              </span>
            </h2>
            <p className="text-base text-[#59635d] font-sans font-light leading-relaxed">
              El restaurante de QuinuaQ no es solo un complemento de tu estancia; es el corazón del
              refugio. Cocina de raíces ayacuchanas horneada a la leña, trucha de altura, papas
              nativas de comunidades vecinas y hierbas aromáticas de nuestra propia huerta.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-6">
              <a
                href={RESTAURANT_URL}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 bg-[#BB5A3E] hover:bg-[#a64e34] text-white text-xs font-sans font-bold tracking-[0.18em] uppercase transition-all duration-300 shadow-md"
              >
                <span>Conocer el Restaurante</span>
                <ArrowIcon diagonal={false} />
              </a>
              <span className="text-xs text-[#5f6b63] font-sans">
                * Desayuno andino incluido en todas las estancias
              </span>
            </div>
          </div>

          {/* Photo Right */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7 overflow-hidden border border-[#1a1919]/15 shadow-lg group">
              <img
                src="/images/mesa-quinuaq.jpg"
                srcSet={srcSetFor("/images/mesa-quinuaq.jpg")}
                sizes="(max-width: 640px) 100vw, 55vw"
                alt="Platos del restaurante QuinuaQ con vista al valle"
                loading="lazy"
                className="w-full h-[400px] sm:h-[480px] object-cover object-center group-hover:scale-105 transition-transform duration-700"
              />
            </div>
            <div className="sm:col-span-5 overflow-hidden border border-[#1a1919]/15 shadow-sm group">
              <img
                src="/images/detalles-quinuaq.jpg"
                alt="Detalles de mesa y vajilla artesanal en QuinuaQ"
                loading="lazy"
                className="w-full h-[260px] sm:h-[340px] object-cover object-center group-hover:scale-105 transition-transform duration-700"
              />
              <p className="p-3 text-[11px] font-sans text-[#5f6b63] bg-white border-t border-[#1a1919]/10">
                Vajilla de alfarería local de Quinua y flores del huerto.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Story Block 2: Impacto Social Mama Alice — Inverted Row */}
      <section
        className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-12"
        aria-labelledby="mama-alice-title"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Photo Left */}
          <div className="lg:col-span-7 order-2 lg:order-1 overflow-hidden border border-[#1a1919]/15 shadow-lg group">
            <img
              src="/images/escuela-quinuaq.jpg"
              srcSet={srcSetFor("/images/escuela-quinuaq.jpg")}
              sizes="(max-width: 1024px) 100vw, 58vw"
              alt="Estudiantes de la escuela formativa Mama Alice en QuinuaQ"
              loading="lazy"
              className="w-full h-[380px] sm:h-[460px] object-cover object-center group-hover:scale-105 transition-transform duration-700"
            />
            <div className="p-4 bg-white border-t border-[#1a1919]/10 flex items-center justify-between">
              <span className="text-xs font-sans font-bold text-[#173e32] tracking-wider uppercase">
                Alianza Formativa Mama Alice
              </span>
              <span className="text-xs font-serif italic text-[#59635d]">
                Jóvenes de comunidades rurales formándose en hotelería y gastronomía
              </span>
            </div>
          </div>

          {/* Text Right */}
          <div className="lg:col-span-5 order-1 lg:order-2 space-y-6">
            <span className="text-[11px] font-sans font-bold tracking-[0.25em] text-[#173e32] uppercase">
              Hospitalidad con Propósito Social
            </span>
            <h2
              id="mama-alice-title"
              className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold uppercase tracking-tight text-[#1a1919] leading-[1.1]"
            >
              QuinuaQ &{" "}
              <span className="font-serif italic text-[#173e32] lowercase tracking-normal font-light">
                Mama Alice
              </span>
            </h2>
            <p className="text-base text-[#59635d] font-sans font-light leading-relaxed">
              La calidez de nuestra atención tiene una historia detrás. En alianza con la fundación
              Mama Alice, QuinuaQ funciona como una escuela viva donde jóvenes de comunidades
              rurales de Ayacucho aprenden panadería, cocina, servicio al cliente y gestión de
              alojamientos, construyendo un futuro profesional sostenible.
            </p>
            <div className="pt-2">
              <a
                href={RESTAURANT_URL.replace(/\/$/, "") + "/historia"}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 border border-[#173e32] hover:bg-[#173e32] hover:text-white text-[#173e32] text-xs font-sans font-bold tracking-[0.18em] uppercase transition-all duration-300"
              >
                <span>Conocer la Historia</span>
                <ArrowIcon />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section — MLP .b5 'What our Travelers say' */}
      {/* Reseñas: se enlazan las reales en Google en lugar de mostrar testimonios escritos a mano */}
      <section
        className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 pt-8"
        aria-labelledby="testimonials-heading"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-y border-[#E5E6DF] py-10">
          <div className="max-w-2xl">
            <span className="text-xs font-sans font-bold tracking-[0.22em] text-[#8a4330] uppercase">
              Opiniones de huéspedes
            </span>
            <h2
              id="testimonials-heading"
              className="text-3xl sm:text-5xl font-sans font-extrabold uppercase tracking-tight text-[#1a1919] mt-2"
            >
              Lo que dicen{" "}
              <span className="font-serif italic text-[#173e32] lowercase tracking-normal font-light">
                quienes nos visitan
              </span>
            </h2>
            <p className="mt-4 text-base text-[#59635d] font-sans font-light leading-relaxed">
              Las reseñas de QuinuaQ están publicadas en Google por nuestros visitantes. Léelas sin
              filtros antes de elegir tu estancia.
            </p>
          </div>
          <a
            href={REVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-3 px-6 py-3.5 border border-[#173e32] hover:bg-[#173e32] hover:text-white text-[#173e32] text-xs font-sans font-bold tracking-[0.18em] uppercase transition-colors shrink-0"
          >
            Ver reseñas en Google <ArrowIcon diagonal />
          </a>
        </div>
      </section>

      {/* High-Impact Panorama Banner (MLP .b7 'Expertly Crafted') — Stacking & Contrast Fixed */}
      <section className="relative w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 pt-6">
        <div className="relative isolate overflow-hidden min-h-[460px] flex items-center justify-center p-8 sm:p-14 border border-[#1a1919]/20 shadow-2xl bg-[#08140E]">
          {/* Background image — Layer 0 */}
          <img
            src="/images/atardecer-quinuaq.jpg"
            srcSet={srcSetFor("/images/atardecer-quinuaq.jpg")}
            sizes="100vw"
            alt="Valle y montañas de Quinua al atardecer"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-center z-0"
          />
          {/* Dark Overlay — Layer 1 */}
          <div className="absolute inset-0 bg-[#08140E]/80 z-10" />

          {/* Text & CTAs — Layer 2 */}
          <div className="relative z-20 max-w-3xl text-center space-y-6 text-white">
            <span className="text-xs font-sans font-bold tracking-[0.25em] text-[#E2B94E] uppercase">
              Tu Refugio en los Andes te Espera
            </span>
            <h2 className="text-3xl sm:text-5xl font-sans font-extrabold uppercase tracking-tight text-white leading-tight drop-shadow-md">
              Vive el silencio andino con la calidez de un hogar
            </h2>
            <p className="text-base text-white/90 font-sans font-light max-w-xl mx-auto drop-shadow-sm">
              Reserva con anticipación tu casita preferida. Disponemos de atención directa para
              planificar traslados, celebraciones o requerimientos gastronómicos especiales.
            </p>
            <div className="pt-4 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
              <Link
                to="/casitas"
                className="inline-flex items-center justify-center gap-3 px-8 py-4 bg-[#BB5A3E] hover:bg-[#a64e34] text-white text-xs font-sans font-bold tracking-[0.18em] uppercase transition-all duration-300 shadow-xl"
              >
                <span>Ver Disponibilidad</span>
                <ArrowIcon diagonal={false} />
              </Link>
              <a
                href={WA_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 border border-white/50 hover:border-white text-white text-xs font-sans font-semibold tracking-[0.15em] uppercase hover:bg-white/10 backdrop-blur-sm transition-all duration-300"
              >
                <span>Consultar por WhatsApp</span>
                <ArrowIcon />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
