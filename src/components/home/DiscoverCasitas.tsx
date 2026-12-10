import { useState, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { getStartingNightlyPrice, WA_URL } from "@/lib/casitas";
import { useCasitas } from "@/lib/rates";
import { ArrowIcon } from "@/components/arrow";
import {
  getCasitaTag,
  getGuestsLabel,
  getKeyAmenities,
  COVER_IS_REFERENCE,
} from "@/lib/casita-display";
import { srcSetFor } from "@/lib/images";

type CategoryFilter = "all" | "couples" | "family" | "groups";

const categories: { id: CategoryFilter; label: string; count: number }[] = [
  { id: "all", label: "Todas las Estancias", count: 5 },
  { id: "couples", label: "En Pareja", count: 3 },
  { id: "family", label: "En Familia", count: 2 },
  { id: "groups", label: "En Grupo", count: 1 },
];

export function DiscoverCasitas() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>("all");
  const casitas = useCasitas();

  const filteredCasitas = useMemo(() => {
    return casitas.filter((c) => {
      if (selectedCategory === "couples") return c.maxGuests <= 2;
      if (selectedCategory === "family") return c.maxGuests >= 3 && c.maxGuests <= 4;
      if (selectedCategory === "groups") return c.maxGuests >= 5;
      return true;
    });
  }, [selectedCategory, casitas]);

  return (
    <section
      id="descubre-casitas"
      className="w-full bg-[#FCFCFA] text-[#1a1919] py-20 lg:py-28 px-6 sm:px-10 lg:px-12 scroll-mt-20"
      aria-labelledby="discover-heading"
    >
      <div className="max-w-7xl mx-auto space-y-12">
        {/* Header Block — Direct homage to MLP 'DISCOVER your Adventure' */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 pb-8 border-b border-[#E5E6DF]">
          <div className="max-w-2xl space-y-3">
            <span className="text-[11px] font-sans font-bold tracking-[0.25em] text-[#BB5A3E] uppercase">
              Alojamiento & Refugio en Quinua
            </span>
            <h2
              id="discover-heading"
              className="text-3xl sm:text-5xl lg:text-6xl font-sans font-extrabold uppercase tracking-tight text-[#1a1919] leading-[1.08]"
            >
              Descubre{" "}
              <span className="font-serif italic text-[#BB5A3E] lowercase tracking-normal font-light">
                tu Casita Ideal
              </span>
            </h2>
            <p className="text-base text-[#59635d] font-sans font-light leading-relaxed">
              Cada casita está construida con piedra local, madera andina y grandes ventanales
              orientados al atardecer sobre el valle de Ayacucho. Encuentra el refugio perfecto para
              tu estancia.
            </p>
          </div>

          {/* Category Filter Pills */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Filtrar por tipo de estancia"
          >
            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2.5 text-xs font-sans font-semibold tracking-wider uppercase transition-all duration-300 border ${
                    active
                      ? "bg-[#173e32] text-white border-[#173e32] shadow-sm"
                      : "bg-white text-[#59635d] border-[#D6DBD4] hover:border-[#173e32] hover:text-[#173e32]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Casitas Grid — Modeled on MLP .b3Item Architecture */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10">
          {filteredCasitas.map((casita) => {
            const tag = getCasitaTag(casita);
            const price = getStartingNightlyPrice(casita, casita.maxGuests > 2 ? 4 : 2);
            const isPair = casita.maxGuests <= 2;
            const guestsDisplay = getGuestsLabel(casita);

            return (
              <article
                key={casita.id}
                className="group relative flex flex-col bg-white border border-[#1a1919]/20 hover:border-[#173e32] transition-colors duration-400 overflow-visible"
              >
                {/* MLP-Style Protruding Ribbon Tag (.b3Tag) */}
                <div
                  className={`absolute top-3 left-3 z-20 px-3 py-1 text-xs font-sans font-bold uppercase tracking-wider text-white shadow-md ${
                    tag.color === "forest" ? "bg-[#173e32]" : "bg-[#0b625c]"
                  }`}
                >
                  {tag.text}
                </div>

                {/* Image Container with Zoom-on-Hover */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#08140E]">
                  <img
                    src={casita.cover}
                    srcSet={srcSetFor(casita.cover)}
                    sizes="(max-width: 768px) 100vw, 33vw"
                    alt={`Imagen referencial para ${casita.name}`}
                    loading="lazy"
                    className="w-full h-full object-cover object-center transform transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-300" />
                  {COVER_IS_REFERENCE && (
                    <span className="absolute bottom-2 right-2 z-10 bg-black/60 px-2 py-0.5 text-[11px] font-sans text-white">
                      Imagen referencial
                    </span>
                  )}
                </div>

                {/* Top Info Band (.b3InfoTop) */}
                <div className="p-6 pb-4 flex flex-col justify-between flex-grow-0">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <h3 className="min-w-0 text-lg sm:text-xl [overflow-wrap:anywhere] font-sans font-extrabold uppercase tracking-tight text-[#1a1919]">
                      <Link
                        to="/casitas/$id"
                        params={{ id: casita.id }}
                        className="hover:text-[#BB5A3E] transition-colors duration-200"
                      >
                        {casita.name}
                      </Link>
                    </h3>

                    {/* Capacity badge with Icon */}
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF9F5] border border-[#E5E6DF] text-xs font-sans font-semibold text-[#59635d]">
                      <svg
                        className="w-3.5 h-3.5 text-[#BB5A3E]"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      <span>{guestsDisplay}</span>
                    </div>
                  </div>

                  <p className="text-xs font-sans text-[#5f6b63] tracking-wider uppercase mt-1">
                    {casita.tagline}
                  </p>
                </div>

                {/* Clean 1px Divider */}
                <div className="w-full h-px bg-[#1a1919]/15" />

                {/* Specs & Description Band (.b3Data) */}
                <div className="p-6 pt-4 flex-grow space-y-4">
                  <p className="text-sm font-sans text-[#59635d] font-light line-clamp-3 leading-relaxed">
                    {casita.description}
                  </p>

                  {/* 3 Key Amenities with Icons */}
                  <ul className="pt-2 space-y-2 border-t border-[#E5E6DF]/60">
                    {getKeyAmenities(casita).map((amenity) => (
                      <li
                        key={amenity}
                        className="flex items-center gap-2.5 text-sm text-[#28352f] font-sans"
                      >
                        <span aria-hidden="true" className="w-1.5 h-1.5 bg-[#BB5A3E] shrink-0" />
                        <span>{amenity}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Split Dual-CTA Footer (.b3InfoBottom) */}
                <div className="grid grid-cols-2 border-t border-[#1a1919]/20 divide-x divide-[#1a1919]/20 mt-auto">
                  {/* Left: Discover More */}
                  <Link
                    to="/casitas/$id"
                    params={{ id: casita.id }}
                    className="flex items-center justify-center gap-2 py-3.5 px-4 bg-white hover:bg-[#FAF9F5] text-xs font-sans font-bold tracking-wider text-[#1a1919] uppercase transition-colors duration-200"
                  >
                    <span>Ver Detalles</span>
                    <ArrowIcon diagonal={false} />
                  </Link>

                  {/* Right: Book Now with Starting Price */}
                  <Link
                    to="/casitas/$id"
                    params={{ id: casita.id }}
                    className="flex flex-col items-center justify-center py-2.5 px-4 bg-[#BB5A3E] hover:bg-[#a64e34] text-white transition-colors duration-200"
                  >
                    <span className="text-xs font-sans font-extrabold uppercase tracking-widest leading-tight">
                      Reservar
                    </span>
                    <span className="text-xs font-sans opacity-95 leading-tight">
                      Desde S/ {price} / noche
                    </span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        {/* View All Casitas Center Action */}
        <div className="pt-6 text-center">
          <Link
            to="/casitas"
            className="inline-flex items-center justify-center gap-3 px-8 py-4 bg-[#173e32] hover:bg-[#0f2c23] text-white text-xs font-sans font-bold tracking-[0.2em] uppercase transition-all duration-300 shadow-md hover:-translate-y-0.5"
          >
            <span>Ver Tarifas & Comparar Todas</span>
            <ArrowIcon diagonal={false} />
          </Link>
        </div>
      </div>
    </section>
  );
}
