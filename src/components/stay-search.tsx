import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { todayISO, nextDateISO } from "@/lib/stay-dates";
import { ArrowIcon } from "./arrow";

export function StaySearch() {
  const navigate = useNavigate();
  const [arrival, setArrival] = useState("");
  const [departure, setDeparture] = useState("");
  const [guests, setGuests] = useState("2");
  const nights =
    arrival && departure > arrival
      ? Math.round(
          (Date.parse(`${departure}T12:00:00`) - Date.parse(`${arrival}T12:00:00`)) / 86400000,
        )
      : 0;
  function updateArrival(value: string) {
    setArrival(value);
    if (value && departure <= value) setDeparture(nextDateISO(value));
  }
  return (
    <section id="fechas" className="qq-search-wrap" aria-label="Fechas de tu estancia">
      <div className="qq-wrap">
        <form
          className="qq-stay-search"
          onSubmit={(event) => {
            event.preventDefault();
            if (!arrival || departure <= arrival) return;
            navigate({
              to: "/casitas",
              search: { checkIn: arrival, checkOut: departure, guests: Number(guests) },
            });
          }}
        >
          <div className="qq-search-intro">
            <p>Tu estancia</p>
            <span aria-live="polite">
              {nights
                ? `${nights} ${nights === 1 ? "noche" : "noches"} en Quinua`
                : "Reserva directa"}
            </span>
          </div>
          <label htmlFor="stay-arrival">
            Llegada
            <input
              id="stay-arrival"
              required
              type="date"
              min={todayISO()}
              value={arrival}
              onInput={(event) => updateArrival(event.currentTarget.value)}
              onChange={(event) => updateArrival(event.currentTarget.value)}
            />
          </label>
          <label htmlFor="stay-departure">
            Salida
            <input
              id="stay-departure"
              required
              type="date"
              min={arrival ? nextDateISO(arrival) : todayISO(1)}
              value={departure}
              onInput={(event) => setDeparture(event.currentTarget.value)}
              onChange={(event) => setDeparture(event.target.value)}
            />
          </label>
          <label htmlFor="stay-guests">
            Huéspedes
            <select
              id="stay-guests"
              value={guests}
              onChange={(event) => setGuests(event.target.value)}
            >
              {[1, 2, 3, 4, 5, 6].map((value) => (
                <option key={value} value={value}>
                  {value} {value === 1 ? "persona" : "personas"}
                </option>
              ))}
            </select>
          </label>
          <button className="qq-button" type="submit">
            Buscar estancia <ArrowIcon diagonal={false} />
          </button>
        </form>
        <p className="qq-search-note">
          Te mostraremos qué casitas están libres y el precio total de tu estancia.
        </p>
      </div>
    </section>
  );
}
