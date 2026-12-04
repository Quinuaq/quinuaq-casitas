export const RESTAURANT_URL =
  import.meta.env.VITE_RESTAURANT_URL ??
  (import.meta.env.DEV ? "http://localhost:3000" : "https://www.quinuaq.com");

export const MAPS_URL =
  "https://www.google.com/maps/place/QUINUAQ/@-13.0439825,-74.1452178,17z/data=!3m1!4b1!4m6!3m5!1s0x910d7f3044eba9bb:0x5931bb2f0d546d2c!8m2!3d-13.0439825!4d-74.1452178!16s%2Fg%2F11h9158_xm?entry=ttu";

/** Dominio público, para enlaces absolutos (redes sociales, sitemap, datos estructurados). */
export const SITE_URL = "https://casitas.quinuaq.com";

/**
 * Datos legales del negocio. COMPLETAR con los datos reales de SUNAT:
 * mientras `ruc` o `legalName` estén vacíos, la web no los muestra
 * (antes aparecía un RUC de ejemplo, 20601234567).
 */
export const BUSINESS = {
  tradeName: "QuinuaQ Casitas",
  legalName: "", // Razón social, p. ej. "Asociación ... S.A.C."
  ruc: "", // 11 dígitos
  address: "Lorenzayocc s/n, Distrito de Quinua, Huamanga, Ayacucho, Perú",
  email: "info.quinuaq@gmail.com",
  phone: "+51 946 393 256",
};

/** Reconocimientos con fuente pública verificable. Añade solo los que tengan enlace. */
export const RECOGNITIONS: { source: string; title: string; detail: string; url: string }[] = [
  {
    source: "Fodor's Travel",
    title: "Fodor's Choice",
    detail: "Restaurante QuinuaQ, Quinua",
    url: "https://www.fodors.com/world/south-america/peru/the-central-highlands/places/quinua/restaurants",
  },
  {
    source: "PROMPERÚ · Perú, Mucho Gusto Tacna 2026",
    title: "Reconocimiento a QuinuaQ Restobar",
    detail: "Gastronomía regenerativa y formación social",
    url: "https://www.gob.pe/institucion/promperu/noticias/1423229-promperu-inaugura-la-feria-peru-mucho-gusto-tacna-2026-la-gran-fiesta-de-la-gastronomia-peruana",
  },
];

/** Dónde leer las reseñas reales (en lugar de testimonios escritos a mano). */
export const REVIEWS_URL =
  "https://www.google.com/maps/place/QUINUAQ/@-13.0439825,-74.1452178,17z/data=!4m8!3m7!1s0x910d7f3044eba9bb:0x5931bb2f0d546d2c!8m2!3d-13.0439825!4d-74.1452178!9m1!1b1";
