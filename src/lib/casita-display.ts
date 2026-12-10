import type { Casita } from "./casitas";

/**
 * Etiqueta de la tarjeta basada solo en datos comprobables (capacidad).
 * Antes había etiquetas sin respaldo como "Más solicitada" o "Suite privada".
 */
export function getCasitaTag(casita: Casita): { text: string; color: "forest" | "teal" } {
  if (casita.maxGuests >= 5)
    return { text: `Grupos · hasta ${casita.maxGuests} personas`, color: "forest" };
  if (casita.maxGuests >= 3)
    return { text: `Familias · hasta ${casita.maxGuests} personas`, color: "forest" };
  return { text: "Para una o dos personas", color: "teal" };
}

/** Texto corto del cupo, con la nota de tarifa del dúplex. */
export function getGuestsLabel(casita: Casita): string {
  return casita.maxGuests <= 2 ? "Hasta 2 personas" : `Hasta ${casita.maxGuests} personas`;
}

/** Tres características reales de la casita (de su ficha), no una lista genérica igual para todas. */
export function getKeyAmenities(casita: Casita): string[] {
  return (casita.virtues.length ? casita.virtues : casita.amenities).slice(0, 3);
}

/**
 * Aún no hay fotografías verificadas de cada dormitorio (ver PRODUCT.md):
 * las portadas son imágenes de referencia y así se indica en pantalla.
 */
export const COVER_IS_REFERENCE = true;
