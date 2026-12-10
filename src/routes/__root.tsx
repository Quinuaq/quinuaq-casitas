import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SITE_URL } from "../lib/public-site";
import { fetchLiveRates, RatesProvider } from "../lib/rates";

function ErrorShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="qq-public min-h-screen flex items-center justify-center bg-[#FAF9F5] px-6 text-[#1a1919]">
      <div className="max-w-md text-center space-y-5">
        <img
          src="/logo-casitas.png"
          alt="QuinuaQ Casitas"
          width={120}
          height={60}
          className="mx-auto h-auto w-28"
        />
        <h1 className="font-serif text-4xl">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function NotFoundComponent() {
  return (
    <ErrorShell title="Esta página no existe">
      <p className="text-base text-[#59635d]">
        Es posible que el enlace haya cambiado. Puedes volver al inicio o ver todas las casitas.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/" className="qq-button">
          Ir al inicio
        </Link>
        <Link to="/casitas" className="qq-button qq-button-secondary">
          Ver las casitas
        </Link>
      </div>
    </ErrorShell>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <ErrorShell title="No pudimos cargar esta página">
      <p className="text-base text-[#59635d]">
        Algo falló de nuestro lado. Intenta de nuevo; si el problema sigue, escríbenos por WhatsApp
        al +51 946 393 256.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className="qq-button"
          onClick={() => {
            router.invalidate();
            reset();
          }}
        >
          Intentar de nuevo
        </button>
        <a href="/" className="qq-button qq-button-secondary">
          Ir al inicio
        </a>
      </div>
    </ErrorShell>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#173e32" },
      { property: "og:site_name", content: "QuinuaQ Casitas" },
      { property: "og:locale", content: "es_PE" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: `${SITE_URL}/images/og-casitas.jpg` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "512x512" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
    ],
  }),
  // Tarifas vivas para toda la web (se refrescan como máximo cada 5 minutos).
  loader: async () => ({ rates: await fetchLiveRates() }),
  staleTime: 5 * 60 * 1000,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { rates } = Route.useLoaderData();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <RatesProvider rates={rates}>
        <Outlet />
      </RatesProvider>
    </QueryClientProvider>
  );
}
