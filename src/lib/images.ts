/**
 * Versiones WebP más livianas de las fotos (generadas a 640 y 1280 px) para usar en srcSet.
 * El navegador elige la más pequeña que cubra el ancho en pantalla.
 */
import alpacas from "@/assets/alpacas.jpg";
import alpacas_640 from "@/assets/opt/alpacas-640.webp";
import cocina from "@/assets/cocina.jpg";
import cocina_640 from "@/assets/opt/cocina-640.webp";
import fogata from "@/assets/fogata.jpg";
import fogata_640 from "@/assets/opt/fogata-640.webp";
import hero_valley from "@/assets/hero-valley.jpg";
import hero_valley_640 from "@/assets/opt/hero-valley-640.webp";
import hero_valley_1280 from "@/assets/opt/hero-valley-1280.webp";
import quinua from "@/assets/quinua.jpg";
import quinua_640 from "@/assets/opt/quinua-640.webp";
import quinua_1280 from "@/assets/opt/quinua-1280.webp";
import room from "@/assets/room.jpg";
import room_640 from "@/assets/opt/room-640.webp";
import room_1280 from "@/assets/opt/room-1280.webp";

const SETS: Record<string, string> = {
  [alpacas]: `${alpacas_640} 640w, ${alpacas} 1200w`,
  [cocina]: `${cocina_640} 640w, ${cocina} 1200w`,
  [fogata]: `${fogata_640} 640w, ${fogata} 1200w`,
  [hero_valley]: `${hero_valley_640} 640w, ${hero_valley_1280} 1280w, ${hero_valley} 1920w`,
  [quinua]: `${quinua_640} 640w, ${quinua_1280} 1280w, ${quinua} 1600w`,
  [room]: `${room_640} 640w, ${room_1280} 1280w, ${room} 1400w`,
  "/images/mesa-quinuaq.jpg":
    "/images/opt/mesa-quinuaq-640.webp 640w, /images/mesa-quinuaq.jpg 1066w",
  "/images/terraza-quinuaq.jpg":
    "/images/opt/terraza-quinuaq-640.webp 640w, /images/terraza-quinuaq.jpg 1200w",
  "/images/escuela-quinuaq.jpg":
    "/images/opt/escuela-quinuaq-640.webp 640w, /images/opt/escuela-quinuaq-1280.webp 1280w, /images/escuela-quinuaq.jpg 1600w",
  "/images/paisaje-quinuaq.jpg":
    "/images/opt/paisaje-quinuaq-640.webp 640w, /images/paisaje-quinuaq.jpg 1080w",
  "/images/atardecer-quinuaq.jpg":
    "/images/opt/atardecer-quinuaq-640.webp 640w, /images/opt/atardecer-quinuaq-1280.webp 1280w, /images/atardecer-quinuaq.jpg 2048w",
};

/** srcSet para una foto conocida (o undefined si no hay versiones reducidas). */
export function srcSetFor(src: string | undefined): string | undefined {
  return src ? SETS[src] : undefined;
}
