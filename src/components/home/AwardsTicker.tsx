import { RECOGNITIONS } from "@/lib/public-site";

/**
 * Reconocimientos con fuente pública. Antes había premios sin respaldo
 * (Tripadvisor "Best of the Best", Dircetur, Canatur…); ahora solo se muestran
 * los que están en RECOGNITIONS (src/lib/public-site.ts), cada uno con su enlace.
 */
export function AwardsTicker() {
  if (RECOGNITIONS.length === 0) return null;

  return (
    <section
      className="relative w-full bg-[#FAF9F5] border-y border-[#E5E6DF] py-8 z-10"
      aria-labelledby="reconocimientos-heading"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-12">
        <p
          id="reconocimientos-heading"
          className="text-xs font-sans font-bold tracking-[0.22em] text-[#59635d] uppercase shrink-0"
        >
          Reconocimientos
        </p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 flex-1 min-w-0">
          {RECOGNITIONS.map((item) => (
            <li key={item.url} className="min-w-0">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col gap-0.5 border-l-2 border-[#173e32] pl-4 hover:border-[#BB5A3E] transition-colors"
              >
                <span className="text-xs font-sans font-bold tracking-[0.14em] text-[#59635d] uppercase">
                  {item.source}
                </span>
                <span className="text-base font-sans font-extrabold text-[#1a1919] group-hover:text-[#BB5A3E] transition-colors">
                  {item.title}
                </span>
                <span className="text-sm font-serif italic text-[#8a4330]">
                  {item.detail}
                  <span className="sr-only"> (abre la fuente en otra pestaña)</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
