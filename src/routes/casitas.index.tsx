import { ArrowIcon } from "@/components/arrow";
import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { WA_URL, getStartingNightlyPrice } from "@/lib/casitas";
import { useCasitas } from "@/lib/rates";
import { searchAvailability, type CasitaAvailability } from "@/lib/supabase-pms";
import { nightsBetween } from "@/lib/stay-dates";
import { CasitaCard } from "@/components/casitas/CasitaCard";
import { CasitasFilterBar } from "@/components/casitas/CasitasFilterBar";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { z } from "zod";
import { SITE_URL } from "@/lib/public-site";

const casitasSearchSchema = z.object({
  checkIn: z.string().optional(),
  checkOut: z.string().optional(),
  guests: z.coerce.number().int().min(1).max(6).catch(2).optional(),
  category: z.enum(["all", "couples", "family", "groups"]).catch("all").optional(),
});

export const Route = createFileRoute("/casitas/")({
  validateSearch: (search) => casitasSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Las casitas — Encuentra tu estancia en QuinuaQ" },
      {
        name: "description",
        content:
          "Compara casitas y habitaciones de QuinuaQ en Quinua, Ayacucho. Consulta capacidades, tarifas y fechas para tu próxima estancia en el campo.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/casitas` }],
  }),
  component: CasitasCatalogPage,
});

function CasitasCatalogPage() {
  const searchParams = Route.useSearch();

  const [filters, setFilters] = useState({
    category: searchParams.category || "all",
    checkIn: searchParams.checkIn || "",
    checkOut: searchParams.checkOut || "",
    guests: searchParams.guests || 2,
    maxPrice: 700,
    selectedAmenities: [] as string[],
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      category: searchParams.category || "all",
      checkIn: searchParams.checkIn || "",
      checkOut: searchParams.checkOut || "",
      guests: searchParams.guests || 2,
    }));
    setCurrentPage(1);
  }, [searchParams.category, searchParams.checkIn, searchParams.checkOut, searchParams.guests]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;
  const casitas = useCasitas();

  // Disponibilidad real y precio total para las fechas elegidas (sin datos de huéspedes).
  const datesValid = Boolean(
    filters.checkIn && filters.checkOut && filters.checkOut > filters.checkIn,
  );
  const [availability, setAvailability] = useState<Map<string, CasitaAvailability> | null>(null);
  const [availabilityState, setAvailabilityState] = useState<"idle" | "loading" | "error">("idle");
  useEffect(() => {
    if (!datesValid) {
      setAvailability(null);
      setAvailabilityState("idle");
      return;
    }
    let cancelled = false;
    setAvailabilityState("loading");
    searchAvailability(filters.checkIn, filters.checkOut, filters.guests)
      .then((map) => {
        if (cancelled) return;
        setAvailability(map);
        setAvailabilityState("idle");
      })
      .catch(() => {
        if (cancelled) return;
        setAvailability(null);
        setAvailabilityState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [datesValid, filters.checkIn, filters.checkOut, filters.guests]);

  const allAmenities = useMemo(() => {
    const set = new Set<string>();
    casitas.forEach((c) => c.amenities.forEach((a) => set.add(a)));
    return Array.from(set).slice(0, 8);
  }, [casitas]);

  const filteredCasitas = useMemo(() => {
    return casitas
      .filter((casita) => {
        // Category filter
        if (filters.category === "couples" && casita.maxGuests > 2) return false;
        if (filters.category === "family" && (casita.maxGuests < 3 || casita.maxGuests > 4))
          return false;
        if (filters.category === "groups" && casita.maxGuests < 5) return false;

        // Guests count filter
        if (casita.maxGuests < filters.guests) return false;

        // Max price filter
        if (getStartingNightlyPrice(casita, filters.guests) > filters.maxPrice) return false;

        // Amenities filter
        if (filters.selectedAmenities.length > 0) {
          const hasAll = filters.selectedAmenities.every((req) =>
            casita.amenities.some((a) => a.toLowerCase().includes(req.toLowerCase())),
          );
          if (!hasAll) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Con fechas, primero las casitas libres.
        if (!availability) return 0;
        return (
          Number(Boolean(availability.get(b.id)?.available)) -
          Number(Boolean(availability.get(a.id)?.available))
        );
      });
  }, [filters, casitas, availability]);

  const freeCount = availability
    ? filteredCasitas.filter((c) => availability.get(c.id)?.available).length
    : null;

  const totalPages = Math.ceil(filteredCasitas.length / itemsPerPage);
  const paginatedCasitas = filteredCasitas.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  return (
    <div className="qq-public">
      <SiteNav variant="solid" />

      <main id="contenido" tabIndex={-1} className="qq-catalog">
        <div className="qq-wrap">
          {/* Header Banner */}
          <div className="qq-catalog-heading">
            <div>
              <h1>Elige tu estancia.</h1>
            </div>
            <p>
              Una escapada para dos, unos días en familia o tiempo entre amigos. Compara nuestras
              opciones y consulta tus fechas dentro de cada casita.
            </p>
          </div>

          {/* Value Badges */}

          {/* Interactive Filter Bar */}
          <div className="qq-catalog-filter">
            <CasitasFilterBar
              filters={filters}
              onChange={(newFilters) => {
                setFilters(newFilters);
                setCurrentPage(1);
              }}
              availableAmenities={allAmenities}
            />
          </div>

          {/* Results Summary */}
          {filters.checkIn && filters.checkOut && (
            <div className="qq-trip-summary">
              <p>
                <span>Tu estancia</span> {filters.checkIn.split("-").reverse().join("/")} —{" "}
                {filters.checkOut.split("-").reverse().join("/")}
              </p>
              <p aria-live="polite">
                {availabilityState === "loading"
                  ? "Consultando disponibilidad…"
                  : availabilityState === "error"
                    ? "No pudimos consultar la disponibilidad ahora. El equipo la confirmará contigo."
                    : freeCount !== null
                      ? freeCount > 0
                        ? `${freeCount} ${freeCount === 1 ? "casita libre" : "casitas libres"} para ${nightsBetween(filters.checkIn, filters.checkOut)} ${nightsBetween(filters.checkIn, filters.checkOut) === 1 ? "noche" : "noches"}. Total calculado con las tarifas de cada noche.`
                        : "No hay casitas libres para esas fechas. Prueba otras o escríbenos por WhatsApp."
                      : "La disponibilidad se confirma con el equipo."}
              </p>
            </div>
          )}
          <div className="qq-results" aria-live="polite">
            <p>
              <strong>{filteredCasitas.length}</strong>{" "}
              {filteredCasitas.length === 1 ? "opción que coincide" : "opciones que coinciden"} con
              tus preferencias
            </p>
            <p>
              {availability
                ? "Precio total de tu estancia"
                : "Tarifas base por noche · Sujetas a fecha"}
            </p>
          </div>

          {/* Casitas Grid */}
          {paginatedCasitas.length > 0 ? (
            <div className="qq-catalog-grid">
              {paginatedCasitas.map((casita) => (
                <CasitaCard
                  key={casita.id}
                  casita={casita}
                  checkIn={filters.checkIn}
                  checkOut={filters.checkOut}
                  guests={filters.guests}
                  availability={availability?.get(casita.id)}
                />
              ))}
            </div>
          ) : (
            <div className="qq-empty">
              <h2 data-reveal="title">No encontramos una estancia con esas preferencias.</h2>
              <p>Prueba otro número de huéspedes o amplía tu presupuesto.</p>
              <button
                onClick={() =>
                  setFilters({
                    category: "all",
                    checkIn: "",
                    checkOut: "",
                    guests: 2,
                    maxPrice: 700,
                    selectedAmenities: [],
                  })
                }
                className="qq-button"
              >
                Restablecer preferencias
              </button>
            </div>
          )}

          <aside className="qq-catalog-help">
            <p>¿No sabes cuál elegir? Conversemos sobre tu visita.</p>
            <a href={WA_URL} className="qq-text-link" target="_blank" rel="noreferrer">
              Te ayudamos por WhatsApp <ArrowIcon />
            </a>
          </aside>
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-16 flex justify-center items-center gap-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`w-10 h-10 flex items-center justify-center text-xs transition-colors rounded ${
                    currentPage === pageNum
                      ? "bg-[#E2B94E] text-[#08140E] font-bold shadow-md"
                      : "bg-[#10271C] border border-white/10 text-[#A2B3A8] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {pageNum}
                </button>
              ))}
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
