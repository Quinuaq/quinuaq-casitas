import { Link } from "@tanstack/react-router";
import { getStartingNightlyPrice, type Casita } from "@/lib/casitas";
import type { CasitaAvailability } from "@/lib/supabase-pms";
import { ArrowIcon } from "@/components/arrow";
import {
  getCasitaTag,
  getGuestsLabel,
  getKeyAmenities,
  COVER_IS_REFERENCE,
} from "@/lib/casita-display";
import { srcSetFor } from "@/lib/images";

interface CasitaCardProps {
  casita: Casita;
  /** Resultado de search_availability para las fechas elegidas (si hay fechas). */
  availability?: CasitaAvailability;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
}

export function CasitaCard({
  casita,
  checkIn = "",
  checkOut = "",
  guests = 2,
  availability,
}: CasitaCardProps) {
  const tag = getCasitaTag(casita);
  const price = getStartingNightlyPrice(casita, guests);
  const guestsDisplay = getGuestsLabel(casita);

  return (
    <article
      className={`group relative flex flex-col bg-white border border-[#1a1919]/20 hover:border-[#173e32] transition-colors duration-300 shadow-xs hover:shadow-md overflow-hidden min-w-0 ${availability && !availability.available ? "opacity-75" : ""}`}
    >
      {/* MLP-Style Protruding Ribbon Tag */}
      <div
        className={`absolute top-3 left-3 z-20 px-3 py-1 text-xs font-sans font-bold uppercase tracking-wider text-white shadow-md ${
          tag.color === "forest" ? "bg-[#173e32]" : "bg-[#0b625c]"
        }`}
      >
        {tag.text}
      </div>

      {/* Image with Zoom on Hover */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#08140E]">
        <img
          src={casita.cover}
          srcSet={srcSetFor(casita.cover)}
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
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

      {/* Top Info Band */}
      <div className="p-6 pb-4 flex flex-col justify-between flex-grow-0">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h2 className="min-w-0 text-lg sm:text-xl [overflow-wrap:anywhere] font-sans font-extrabold uppercase tracking-tight text-[#1a1919] m-0">
            <Link
              to="/casitas/$id"
              params={{ id: casita.id }}
              search={{ checkIn, checkOut, guests }}
              className="hover:text-[#BB5A3E] transition-colors duration-200"
            >
              {casita.name}
            </Link>
          </h2>

          {/* Capacity badge */}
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

      {/* 1px Divider */}
      <div className="w-full h-px bg-[#1a1919]/15" />

      {/* Description & Amenities */}
      <div className="p-6 pt-4 flex-grow space-y-4">
        <p className="text-sm font-sans text-[#59635d] font-light line-clamp-3 leading-relaxed">
          {casita.description}
        </p>

        {/* 3 Key Amenities */}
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

      {availability && (
        <p
          className={`mx-6 mb-4 px-3 py-2 text-sm font-sans border ${
            availability.available
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-[#F7F4EF] border-[#E5E6DF] text-[#59635d]"
          }`}
        >
          {availability.available
            ? `Libre · S/ ${availability.total_price} por ${availability.nights} ${availability.nights === 1 ? "noche" : "noches"}`
            : availability.reason === "capacidad"
              ? `Admite hasta ${casita.maxGuests} personas`
              : availability.reason === "fecha_pasada"
                ? "Elige una llegada a partir de hoy"
                : "No disponible en esas fechas"}
        </p>
      )}

      {/* Split Dual-CTA Footer */}
      <div className="grid grid-cols-2 border-t border-[#1a1919]/20 divide-x divide-[#1a1919]/20 mt-auto">
        <Link
          to="/casitas/$id"
          params={{ id: casita.id }}
          search={{ checkIn, checkOut, guests }}
          className="flex items-center justify-center gap-2 py-3.5 px-4 bg-white hover:bg-[#FAF9F5] text-xs font-sans font-bold tracking-wider text-[#1a1919] uppercase transition-colors duration-200"
        >
          <span>Ver Detalles</span>
          <ArrowIcon diagonal={false} />
        </Link>

        <Link
          to="/casitas/$id"
          params={{ id: casita.id }}
          search={{ checkIn, checkOut, guests }}
          className="flex flex-col items-center justify-center py-2.5 px-4 bg-[#BB5A3E] hover:bg-[#a64e34] text-white transition-colors duration-200"
        >
          <span className="text-xs font-sans font-extrabold uppercase tracking-widest leading-tight">
            {availability && !availability.available ? "Ver otras fechas" : "Reservar"}
          </span>
          <span className="text-xs font-sans opacity-95 leading-tight">
            {availability?.available && availability.total_price != null
              ? `Total S/ ${availability.total_price}`
              : `Desde S/ ${price} / noche`}
          </span>
        </Link>
      </div>
    </article>
  );
}
