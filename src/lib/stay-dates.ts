/** Date-only values must not shift a day when converted to UTC. */
export function localDateISO(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function todayISO(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return localDateISO(date);
}

export function nextDateISO(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return todayISO(1);
  date.setDate(date.getDate() + 1);
  return localDateISO(date);
}

/** Suma (o resta) días a una fecha 'YYYY-MM-DD' sin depender de la zona horaria. */
export function addDaysISO(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Noches entre dos fechas 'YYYY-MM-DD' (salida exclusiva). */
export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = Date.parse(`${checkIn}T00:00:00Z`);
  const b = Date.parse(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}

/** Fecha de hoy en Quinua (America/Lima), sin importar la zona del navegador o del servidor. */
export function limaTodayISO(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return offsetDays ? addDaysISO(parts, offsetDays) : parts;
}

/** Primer día del mes actual en Lima, 'YYYY-MM-01'. */
export function limaMonthStartISO(): string {
  return `${limaTodayISO().slice(0, 7)}-01`;
}
