import { createFileRoute } from "@tanstack/react-router";
import { SiteNav, SiteFooter } from "@/components/site-nav";
import { HeroVideo } from "@/components/home/HeroVideo";
import { AwardsTicker } from "@/components/home/AwardsTicker";
import { DiscoverCasitas } from "@/components/home/DiscoverCasitas";
import { EditorialStory } from "@/components/home/EditorialStory";
import { StaySearch } from "@/components/stay-search";
import { BUSINESS, MAPS_URL, SITE_URL } from "@/lib/public-site";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Casitas QuinuaQ | Refugio de Montaña & Alojamiento en Quinua, Ayacucho" },
      {
        name: "description",
        content:
          "Casitas de campo y habitaciones independientes en Lorenzayocc, Quinua, Ayacucho. Chimeneas a leña, vistas al valle, alta cocina ayacuchana y el proyecto social de Mama Alice.",
      },
      { property: "og:title", content: "Casitas QuinuaQ | Refugio de Montaña en Quinua, Ayacucho" },
      {
        property: "og:description",
        content:
          "Alojamiento boutique de campo, chimenea a leña, cocina de tres tenedores y vistas panorámicas a los Andes.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "LodgingBusiness",
          name: "QuinuaQ Casitas",
          url: SITE_URL,
          image: `${SITE_URL}/images/og-casitas.jpg`,
          telephone: BUSINESS.phone,
          email: BUSINESS.email,
          priceRange: "S/ 270 - S/ 650",
          checkinTime: "14:00",
          checkoutTime: "12:00",
          address: {
            "@type": "PostalAddress",
            streetAddress: "Jr. 9 de Diciembre s/n, Lorenzayocc",
            addressLocality: "Quinua",
            addressRegion: "Ayacucho",
            addressCountry: "PE",
          },
          geo: { "@type": "GeoCoordinates", latitude: -13.0439825, longitude: -74.1452178 },
          hasMap: MAPS_URL,
        }),
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const scrollToDiscover = () => {
    const el = document.getElementById("descubre-casitas");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="qq-public bg-[#FCFCFA] text-[#1a1919]">
      {/* Floating transparent navigation over hero, transitions to solid on scroll */}
      <SiteNav variant="overlay" />

      <main id="contenido" tabIndex={-1}>
        {/* 1. Hero Video Section — Mountain Lodges of Peru Style */}
        <HeroVideo onDiscoverClick={scrollToDiscover} />

        {/* 2. Awards & Recognitions Marquee Ticker (.b2) */}
        <AwardsTicker />

        {/* 3. Date & Availability Planner Bar */}
        <StaySearch />

        {/* 4. 'Descubre tu Casita Ideal' (Adaptation of MLP 'Discover Your Adventure' .b3) */}
        <DiscoverCasitas />

        {/* 5. Editorial Stories, Testimonials & Panorama Banner (.b4, .b5, .b7) */}
        <EditorialStory />
      </main>

      <SiteFooter />
    </div>
  );
}
