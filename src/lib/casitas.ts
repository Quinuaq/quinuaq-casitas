import heroValley from "@/assets/hero-valley.jpg";
import roomImg from "@/assets/room.jpg";
import fogataImg from "@/assets/fogata.jpg";
import alpacasImg from "@/assets/alpacas.jpg";
import cocinaImg from "@/assets/cocina.jpg";
import quinuaImg from "@/assets/quinua.jpg";
import samayExteriorImg from "@/assets/habitaciones/suite-samay-wasi/exterior-terraza.jpg";
import samayBanoImg from "@/assets/habitaciones/suite-samay-wasi/bano-tina.jpg";
import matCamaAtardecerImg from "@/assets/habitaciones/habitacion-matrimonial/cama-terraza-atardecer.jpg";
import matTerrazaMesaImg from "@/assets/habitaciones/habitacion-matrimonial/terraza-mesa.jpg";
import matInteriorDiaImg from "@/assets/habitaciones/habitacion-matrimonial/interior-dia.jpg";
import matVistaValleImg from "@/assets/habitaciones/habitacion-matrimonial/vista-valle.jpg";
import matInteriorNocheImg from "@/assets/habitaciones/habitacion-matrimonial/interior-noche.jpg";
import matBalconImg from "@/assets/habitaciones/habitacion-matrimonial/balcon-exterior.jpg";
import matBanoImg from "@/assets/habitaciones/habitacion-matrimonial/bano.jpg";
import munayExteriorNocheImg from "@/assets/habitaciones/suite-munay-wasi/exterior-noche.jpg";
import munayDormitorioImg from "@/assets/habitaciones/suite-munay-wasi/dormitorio.jpg";
import munayBanoTinaImg from "@/assets/habitaciones/suite-munay-wasi/bano-tina.jpg";
import munayCamaDetalleImg from "@/assets/habitaciones/suite-munay-wasi/cama-detalle.jpg";
import munayTinaDetalleImg from "@/assets/habitaciones/suite-munay-wasi/tina-detalle.jpg";

export type Casita = {
  id: string;
  name: string;
  tagline: string;
  capacity: string;
  maxGuests: number;
  description: string;
  virtues: string[];
  amenities: string[];
  prices: { weekday: number; weekend: number; holiday: number };
  /** Recargo por persona y noche a partir de la tercera (dúplex: S/50). */
  extraGuestFee: number;
  extraNote?: string;
  cover: string;
  gallery: string[];
};

export const casitas: Casita[] = [
  {
    id: "betsy",
    name: "Suite Munay Wasi",
    tagline: "Suite para una o dos personas",
    capacity: "1 a 2 personas",
    maxGuests: 2,
    description:
      "Nuestra suite más íntima, pensada para parejas y viajeros solitarios que buscan silencio absoluto. Grandes ventanas enmarcan el valle y una chimenea eléctrica acompaña las noches frías de Quinua.",
    virtues: [
      "Cama queen con ropa de cama de algodón peruano",
      "Ventanales panorámicos hacia el valle",
      "Terraza privada con dos sillones de madera",
      "Chimenea eléctrica y calefacción",
    ],
    amenities: [
      "Wi-Fi",
      "Baño privado con ducha caliente",
      "Desayuno andino incluido",
      "Amenities naturales",
      "Estacionamiento",
    ],
    prices: { weekday: 375, weekend: 390, holiday: 420 },
    extraGuestFee: 0,
    cover: munayExteriorNocheImg,
    gallery: [
      munayExteriorNocheImg,
      munayDormitorioImg,
      munayBanoTinaImg,
      munayCamaDetalleImg,
      munayTinaDetalleImg,
    ],
  },
  {
    id: "kallen-4",
    name: "Suite Samay Wasi · 4 personas",
    tagline: "Casita completa familiar entre queuñas",
    capacity: "hasta 4 personas",
    maxGuests: 4,
    description:
      "Espaciosa suite familiar de casita completa, ideal para familias o grupos de amigos. Acogedora sala de estar con vista al valle, dos dormitorios independientes (principal con cama king), baño con ducha lluvia XL y tina de baño de lujo, y terraza privada.",
    virtues: [
      "Uso de la casita completa (2 dormitorios, principal con cama king)",
      "Acogedora sala de estar con vista al valle",
      "Baño con ducha lluvia XL y tina de baño de lujo",
      "Terraza privada al valle",
    ],
    amenities: [
      "Wi-Fi",
      "2 baños privados",
      "Desayuno andino incluido",
      "Chimenea",
      "Estacionamiento",
    ],
    prices: { weekday: 570, weekend: 600, holiday: 650 },
    extraGuestFee: 0,
    cover: samayExteriorImg,
    gallery: [samayExteriorImg, samayBanoImg, roomImg, heroValley, cocinaImg],
  },
  {
    id: "kallen-2",
    name: "Suite Samay Wasi · 2 personas",
    tagline: "Dormitorio principal con cama king para dos personas",
    capacity: "1 a 2 personas",
    maxGuests: 2,
    description:
      "Configuración para dos huéspedes de la Suite Samay Wasi: dormitorio principal con cama king, baño con ducha lluvia XL y tina de baño de lujo, acogedora sala de estar y terraza privada frente al valle.",
    virtues: [
      "Dormitorio principal con cama king",
      "Baño con ducha lluvia XL y tina de baño de lujo",
      "Acogedora sala de estar",
      "Terraza privada al valle",
    ],
    amenities: ["Wi-Fi", "Baño privado", "Desayuno andino incluido", "Chimenea", "Estacionamiento"],
    prices: { weekday: 400, weekend: 430, holiday: 520 },
    extraGuestFee: 0,
    cover: samayExteriorImg,
    gallery: [samayExteriorImg, samayBanoImg, quinuaImg, roomImg, heroValley],
  },
  {
    id: "matrimonial",
    name: "Habitación Matrimonial",
    tagline: "Habitación para dos con vista al valle",
    capacity: "2 personas",
    maxGuests: 2,
    description:
      "Habitación matrimonial dentro del lodge, con vista privilegiada al valle. Ideal para escapadas cortas de fin de semana.",
    virtues: [
      "Cama matrimonial con textiles andinos",
      "Vista al valle desde la ventana",
      "Diseño boutique cálido",
      "Cerca del área común",
    ],
    amenities: ["Wi-Fi", "Baño privado", "Desayuno andino incluido", "Calefacción"],
    prices: { weekday: 270, weekend: 300, holiday: 320 },
    extraGuestFee: 0,
    cover: matCamaAtardecerImg,
    gallery: [
      matCamaAtardecerImg,
      matTerrazaMesaImg,
      matVistaValleImg,
      matInteriorDiaImg,
      matInteriorNocheImg,
      matBalconImg,
      matBanoImg,
    ],
  },
  {
    id: "duplex",
    name: "Habitación Dúplex",
    tagline: "Dormitorio y sala distribuidos en dos niveles",
    capacity: "Hasta 6 personas · tarifa base para 2",
    maxGuests: 6,
    description:
      "Habitación dúplex en dos niveles, con dormitorio principal en el nivel superior y sala con sofá cama abajo. Perfecta para grupos pequeños que quieren compartir sin sacrificar comodidad.",
    virtues: [
      "Espacio en dos niveles",
      "Escalera interior de madera local",
      "Sofá cama adicional",
      "Ventanales dobles",
    ],
    amenities: [
      "Wi-Fi",
      "Baño privado",
      "Desayuno andino incluido",
      "Calefacción",
      "Estacionamiento",
    ],
    prices: { weekday: 300, weekend: 330, holiday: 360 },
    extraGuestFee: 50,
    extraNote: "Si son más de 2 personas, S/50 adicional por persona.",
    cover: alpacasImg,
    gallery: [alpacasImg, roomImg, cocinaImg, heroValley],
  },
];

export function getStartingNightlyPrice(casita: Casita, guests: number): number {
  return casita.prices.weekday + Math.max(0, guests - 2) * casita.extraGuestFee;
}

export function getCasita(id: string): Casita | undefined {
  return casitas.find((c) => c.id === id);
}

import type { QuoteCalculation } from "@/types/pms";
import { addDaysISO, nightsBetween } from "./stay-dates";

/**
 * Cotización de una estancia. Debe coincidir con la función SQL `quote_stay`,
 * que es la que fija el precio real de las reservas web.
 * - Noches de viernes y sábado: tarifa de fin de semana.
 * - Noches que caen en un feriado (tabla `holidays`): tarifa de feriado.
 * - Recargo por persona adicional a partir de la tercera, por noche (dúplex: S/50).
 */
export function calculateQuote(
  casita: Casita,
  checkIn: string,
  checkOut: string,
  guests: number,
  holidays: ReadonlySet<string> = new Set(),
): QuoteCalculation {
  const nights = nightsBetween(checkIn, checkOut);

  let weekdayNights = 0;
  let weekendNights = 0;
  let holidayNights = 0;
  let basePrice = 0;

  for (let i = 0; i < nights; i++) {
    const date = addDaysISO(checkIn, i);
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (holidays.has(date)) {
      holidayNights++;
      basePrice += casita.prices.holiday;
    } else if (day === 5 || day === 6) {
      weekendNights++;
      basePrice += casita.prices.weekend;
    } else {
      weekdayNights++;
      basePrice += casita.prices.weekday;
    }
  }

  const extraGuests = Math.max(0, guests - 2);
  const extraGuestFee = extraGuests * casita.extraGuestFee * nights;
  const total = basePrice + extraGuestFee;
  const suggestedDeposit = Math.round(total * 0.5);
  const balanceDue = total - suggestedDeposit;

  return {
    nights,
    weekdayNights,
    weekendNights,
    holidayNights,
    basePrice,
    extraGuestFee,
    total,
    suggestedDeposit,
    balanceDue,
  };
}

export const WA_PHONE = "51946393256";
export const WA_URL = `https://wa.me/${WA_PHONE}`;

export function buildWhatsAppLink(params: {
  reservationCode?: string;
  casitaName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  estimatedTotal?: number;
  suggestedDeposit?: number;
  message?: string;
}) {
  const lines = [
    `¡Hola! Quisiera confirmar mi solicitud de reserva en QuinuaQ Casitas.`,
    params.reservationCode ? `*Código de reserva:* ${params.reservationCode}` : "",
    ``,
    `*Alojamiento:* ${params.casitaName}`,
    `*Llegada:* ${params.checkIn}`,
    `*Salida:* ${params.checkOut} (${params.nights} noche${params.nights !== 1 ? "s" : ""})`,
    `*Huéspedes:* ${params.guests}`,
    ``,
    `*Nombre:* ${params.guestName}`,
    `*Teléfono:* ${params.guestPhone}`,
    params.guestEmail ? `*Correo:* ${params.guestEmail}` : "",
    params.estimatedTotal ? `*Total de la estancia:* S/ ${params.estimatedTotal}` : "",
    params.suggestedDeposit ? `*Adelanto sugerido (50%):* S/ ${params.suggestedDeposit}` : "",
    params.message ? `\n*Mensaje:* ${params.message}` : "",
    ``,
    `Quedo atento a los datos para realizar la transferencia/Yape. ¡Muchas gracias!`,
  ].filter(Boolean);
  return `${WA_URL}?text=${encodeURIComponent(lines.join("\n"))}`;
}
