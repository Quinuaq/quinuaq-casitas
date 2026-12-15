import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { casitas, getStartingNightlyPrice } from "@/lib/casitas";
import { ArrowIcon } from "./arrow";
import { srcSetFor } from "@/lib/images";

const trips = [
  {
    id: "couples" as const,
    label: "Para dos",
    guests: 2,
    description: "Casitas y habitación matrimonial para una estancia de dos personas.",
  },
  {
    id: "family" as const,
    label: "En familia",
    guests: 4,
    description: "Suite Samay Wasi en su modalidad para cuatro personas.",
  },
  {
    id: "groups" as const,
    label: "En grupo",
    guests: 5,
    description: "Habitación dúplex para compartir, con capacidad de hasta seis personas.",
  },
];
export function StayCollection() {
  const [selected, setSelected] = useState<(typeof trips)[number]["id"]>("couples");
  const [groupGuests, setGroupGuests] = useState(5);
  const trip = trips.find((item) => item.id === selected)!;
  const guests = selected === "groups" ? groupGuests : trip.guests;
  const matches = casitas.filter((casita) =>
    selected === "couples"
      ? casita.maxGuests <= 2
      : selected === "family"
        ? casita.maxGuests > 2 && casita.maxGuests <= 4
        : casita.maxGuests > 4,
  );
  return (
    <section className="qq-collection qq-wrap" aria-labelledby="collection-title">
      <div className="qq-collection-heading">
        <h2 id="collection-title">Casitas y habitaciones</h2>
        <p>
          Encuentra tu alojamiento en Lorenzayocc, Quinua. Compara la capacidad y las tarifas de
          cada estancia.
        </p>
      </div>
      <div className="qq-collection-layout">
        <div className="qq-collection-options">
          <div className="qq-trip-choices" role="group" aria-label="Huéspedes de la estancia">
            {trips.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                aria-pressed={item.id === selected}
                aria-controls="stay-options"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="qq-pick-list" id="stay-options" aria-live="polite" key={selected}>
            <p>{trip.description}</p>
            {selected === "groups" && (
              <label className="qq-group-guests" htmlFor="group-guests">
                Personas en el grupo
                <select
                  id="group-guests"
                  value={groupGuests}
                  onChange={(event) => setGroupGuests(Number(event.target.value))}
                >
                  {[3, 4, 5, 6].map((value) => (
                    <option key={value} value={value}>
                      {value} personas
                    </option>
                  ))}
                </select>
              </label>
            )}
            {matches.map((casita) => {
              const price = getStartingNightlyPrice(casita, guests);
              const name = casita.name.replace(" · 2 personas", "").replace(" · 4 personas", "");
              return (
                <Link
                  key={casita.id}
                  to="/casitas/$id"
                  params={{ id: casita.id }}
                  search={{ checkIn: "", checkOut: "", guests }}
                  className="qq-pick-row"
                >
                  <div className="qq-pick-name">
                    <h3>{name}</h3>
                    <p>
                      {casita.id === "duplex"
                        ? `Tarifa para ${guests} personas`
                        : casita.id.startsWith("kallen")
                          ? `Modalidad para ${guests} personas`
                          : casita.capacity}
                    </p>
                  </div>
                  <div className="qq-pick-price">
                    <span>Desde S/ {price}</span>
                    <small>por noche</small>
                  </div>
                  <span className="qq-pick-action">
                    <span>Ver estancia</span>
                    <ArrowIcon diagonal={false} />
                  </span>
                </Link>
              );
            })}
            {selected === "groups" && (
              <p className="qq-extra-price-note">
                Dúplex: S/ 300 para dos personas y S/ 50 por cada persona adicional. El precio
                mostrado incluye a tu grupo.
              </p>
            )}
          </div>
          <p className="qq-collection-note">
            Tarifas de domingo a jueves. Los fines de semana y feriados tienen tarifas distintas.
          </p>
          <Link to="/casitas" search={{ category: selected, guests }} className="qq-text-link">
            Ver tarifas y detalles <ArrowIcon diagonal={false} />
          </Link>
        </div>
        <figure className="qq-collection-image">
          <img
            src="/images/terraza-quinuaq.jpg"
            srcSet={srcSetFor("/images/terraza-quinuaq.jpg")}
            sizes="(max-width: 768px) 100vw, 50vw"
            alt="Mesas y sillones de madera en la terraza de QuinuaQ, rodeada de árboles"
            loading="lazy"
            width="1200"
            height="1600"
          />
          <figcaption>La terraza de QuinuaQ.</figcaption>
        </figure>
      </div>
    </section>
  );
}
