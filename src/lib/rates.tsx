import { createContext, useContext, useMemo, type ReactNode } from "react";
import { casitas as staticCasitas, type Casita } from "./casitas";
import { supabase } from "./supabase-pms";

/**
 * Tarifas vivas: la base de datos (tabla `casitas`, editable en /admin/tarifas) es la
 * fuente de verdad de precios, capacidad y si la casita está publicada. Los textos y
 * fotos siguen en src/lib/casitas.ts. Si la base no responde, se usan los valores de ese archivo.
 */
export interface LiveRate {
  id: string;
  max_guests: number;
  price_weekday: number;
  price_weekend: number;
  price_holiday: number;
  extra_guest_fee: number;
  is_active: boolean;
}

// En el servidor se guardan 60 s en memoria para no consultar la base en cada página.
let serverCache: { at: number; data: LiveRate[] | null } | null = null;

export async function fetchLiveRates(): Promise<LiveRate[] | null> {
  const onServer = typeof window === "undefined";
  if (onServer && serverCache && Date.now() - serverCache.at < 60_000) return serverCache.data;
  const data = await loadRates();
  if (onServer && data) serverCache = { at: Date.now(), data };
  return data;
}

async function loadRates(): Promise<LiveRate[] | null> {
  try {
    const { data, error } = await supabase
      .from("casitas")
      .select(
        "id, max_guests, price_weekday, price_weekend, price_holiday, extra_guest_fee, is_active",
      );
    if (error || !data?.length) return null;
    return data.map((r: any) => ({
      id: r.id,
      max_guests: Number(r.max_guests),
      price_weekday: Number(r.price_weekday),
      price_weekend: Number(r.price_weekend),
      price_holiday: Number(r.price_holiday),
      extra_guest_fee: Number(r.extra_guest_fee),
      is_active: Boolean(r.is_active),
    }));
  } catch {
    return null;
  }
}

export function applyRates(
  list: Casita[],
  rates: LiveRate[] | null,
): (Casita & { isActive: boolean })[] {
  if (!rates) return list.map((c) => ({ ...c, isActive: true }));
  const byId = new Map(rates.map((r) => [r.id, r]));
  return list.map((c) => {
    const r = byId.get(c.id);
    // El visitante solo recibe casitas publicadas: si no llegó la fila, está despublicada.
    if (!r) return { ...c, isActive: false };
    return {
      ...c,
      maxGuests: r.max_guests,
      prices: { weekday: r.price_weekday, weekend: r.price_weekend, holiday: r.price_holiday },
      extraGuestFee: r.extra_guest_fee,
      isActive: r.is_active,
    };
  });
}

const RatesContext = createContext<LiveRate[] | null>(null);

export function RatesProvider({
  rates,
  children,
}: {
  rates: LiveRate[] | null;
  children: ReactNode;
}) {
  return <RatesContext.Provider value={rates}>{children}</RatesContext.Provider>;
}

/** Casitas con tarifas actualizadas. Por defecto solo las publicadas. */
export function useCasitas(options: { includeInactive?: boolean } = {}) {
  const rates = useContext(RatesContext);
  return useMemo(() => {
    const merged = applyRates(staticCasitas, rates);
    return options.includeInactive ? merged : merged.filter((c) => c.isActive);
  }, [rates, options.includeInactive]);
}

export function useCasita(id: string | undefined) {
  const all = useCasitas({ includeInactive: true });
  return all.find((c) => c.id === id);
}
