import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";

interface HeroVideoProps {
  onDiscoverClick?: () => void;
}

/**
 * Hero con video:
 * - Escritorio: toma horizontal del valle (1600×900, ~2,9 MB).
 * - Móvil: toma vertical de la casita (720×1280, ~2,3 MB).
 * - Imagen de portada inmediata mientras carga, y nada de video si el
 *   visitante pidió "reducir movimiento" o activó el ahorro de datos.
 * - Botón de pausa (WCAG 2.2.2: contenido en movimiento de más de 5 s).
 */
const SOURCES = {
  desktop: {
    video: "/videos/hero-casitas-desktop.mp4",
    poster: "/videos/hero-casitas-desktop.jpg",
  },
  mobile: { video: "/videos/hero-casitas-mobile.mp4", poster: "/videos/hero-casitas-mobile.jpg" },
};

export function HeroVideo(_props: HeroVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [variant, setVariant] = useState<"desktop" | "mobile">("desktop");
  const [videoAllowed, setVideoAllowed] = useState(false);
  const [paused, setPaused] = useState(false);

  // Elegir la versión según la orientación de la pantalla y las preferencias del visitante.
  useEffect(() => {
    const portrait = window.matchMedia("(max-aspect-ratio: 4/5)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;

    const update = () => {
      setVariant(portrait.matches ? "mobile" : "desktop");
      setVideoAllowed(!reduced.matches && !saveData);
    };
    update();
    portrait.addEventListener("change", update);
    reduced.addEventListener("change", update);
    return () => {
      portrait.removeEventListener("change", update);
      reduced.removeEventListener("change", update);
    };
  }, []);

  // Pausar cuando el hero sale de la pantalla o la pestaña queda oculta (ahorra batería y datos).
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoAllowed || paused) return;
    video.muted = true;
    const tryPlay = () => video.play().catch(() => {});
    tryPlay();

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) tryPlay();
      else video.pause();
    });
    observer.observe(video);
    const onVisibility = () => (document.hidden ? video.pause() : tryPlay());
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [variant, videoAllowed, paused]);

  const togglePause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (paused) {
      setPaused(false);
      video.play().catch(() => {});
    } else {
      setPaused(true);
      video.pause();
    }
  };

  const source = SOURCES[variant];

  return (
    <section
      className="relative w-full h-[100svh] min-h-[560px] overflow-hidden flex items-end justify-center pb-20 md:pb-24 bg-[#0f1d16]"
      aria-labelledby="hero-main-title"
    >
      <div className="absolute inset-0 z-0">
        {videoAllowed ? (
          <video
            key={variant}
            ref={videoRef}
            src={source.video}
            poster={source.poster}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            tabIndex={-1}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <img
            src={source.poster}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            className="w-full h-full object-cover object-center"
          />
        )}
      </div>

      <div
        className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/25 to-black/20 z-10 pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-20 w-full max-w-5xl mx-auto px-5 sm:px-6 text-center flex flex-col items-center gap-7 md:gap-10">
        <h1
          id="hero-main-title"
          className="text-white uppercase tracking-tight leading-[1.04] drop-shadow-2xl max-w-4xl text-balance [overflow-wrap:break-word]"
          style={{
            fontFamily: '"Manrope", system-ui, sans-serif',
            fontWeight: 900,
            fontSize: "clamp(1.7rem, 7.4vw, 4.75rem)",
          }}
        >
          Vive lo extraordinario en los Andes
        </h1>

        <Link to="/casitas" className="mlp-hero-btn">
          Descubrir casitas
        </Link>
      </div>

      {videoAllowed && (
        <button
          type="button"
          onClick={togglePause}
          aria-pressed={paused}
          className="absolute z-30 bottom-5 right-5 inline-flex items-center gap-2 px-3 py-2 bg-black/45 hover:bg-black/65 text-white text-xs font-sans font-semibold tracking-wider uppercase backdrop-blur-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          {paused ? (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4v16l13-8z" />
            </svg>
          ) : (
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
            </svg>
          )}
          {paused ? "Reproducir video" : "Pausar video"}
        </button>
      )}
    </section>
  );
}
