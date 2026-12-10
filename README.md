# Casitas QuinuaQ — Portal de Reservas y Sistema PMS

Plataforma web de alojamiento rural y **Sistema de Gestión Hotelera (PMS)** para **Casitas QuinuaQ** (Lorenzayocc, Quinua, Ayacucho), integrada al ecosistema social de la **ONG Mama Alice** y **QuinuaQ Restaurante**.

Desarrollada como parte de las prácticas preprofesionales para la **Universidad Nacional de San Cristóbal de Huamanga (UNSCH)**.

## Tecnologías principales

- **Frontend y SSR:** TanStack Start + TanStack Router + React 19 + TypeScript + Tailwind CSS 4 (empaquetado con Vite 8 y Nitro para Cloudflare Workers).
- **Base de datos y seguridad:** Supabase (PostgreSQL 17, Row-Level Security con 40 políticas, funciones RPC `SECURITY DEFINER`, triggers de integridad, restricción `EXCLUDE` anti-overbooking y autenticación con MFA TOTP).
- **Reportes y exportación:** Recharts y generador nativo de libros Excel `.xlsx` de 5 hojas (`src/lib/xlsx-lite.ts`).
- **Pruebas automatizadas:** Playwright E2E en escritorio y móvil (`tests/smoke.spec.ts`).

## Comandos principales

```bash
npm install
npm run dev        # Servidor de desarrollo en http://localhost:5173
npm run build      # Compila cliente y servidor Nitro en .output/
npm run format     # Formatea el código con Prettier
npm run lint       # Análisis estático con ESLint
npm run test:e2e   # Pruebas E2E de páginas públicas y cabeceras HTTP
```

> Nota: Debido a que Nitro genera una salida para Cloudflare Workers (`.output/server/wrangler.json`), para previsualizar el compilado de producción localmente utiliza `npx wrangler dev -c .output/server/wrangler.json` en lugar de `vite preview`.

## Estructura del sistema

### 1. Portal público

- `/` (`src/routes/index.tsx`): Video hero adaptable, buscador de disponibilidad real por fechas, colección de casitas, reconocimientos verificables y datos estructurados `LodgingBusiness`.
- `/casitas` y `/casitas/$id`: Catálogo filtrable, calendario de ocupación en tiempo real, cotizador exacto (semana, fin de semana, feriados y huéspedes adicionales) y solicitud de reserva directa con código `QQ-YYYY-XXXXX`.
- `/el-lugar` y `/contacto`: Entorno en Quinua, vínculo con el centro de formación gastronómica y planificación de llegada.
- `/libro-de-reclamaciones` y `/privacidad`: Libro de Reclamaciones Virtual conforme al Código de Protección y Defensa del Consumidor (plazo de 15 días hábiles, numeración correlativa y constancia imprimible) y política de privacidad.

### 2. Panel de Gestión Hotelera — PMS (`/admin`)

- **Roles diferenciados en base de datos (RLS):** `gerencia` (acceso total, tarifas, reportes, canales, equipo y reclamaciones) y `recepcion` (operación diaria de reservas, pagos, bloqueos y check-in/out).
- **Módulos operativos:** Resumen diario (`/admin`), Calendario maestro (`/admin/calendario`), Recepción y walk-in (`/admin/recepcion`), Reservas y pagos/reembolsos (`/admin/reservas`), Tarifas dinámicas y feriados (`/admin/tarifas`), Sincronización iCal bidireccional con Airbnb/Booking (`/admin/canales`), Reportes de Ocupación, ADR y RevPAR con exportación `.xlsx` (`/admin/reportes`), Libro de Reclamaciones (`/admin/reclamaciones`), Gestión de equipo (`/admin/equipo`) y Seguridad MFA en dos pasos (`/admin/seguridad`).
- **Automatización:** Endpoint `/api/cron` protegido por `CRON_SECRET` para caducar solicitudes sin adelanto (48 h), sincronizar calendarios OTA y despachar recordatorios/reseñas al huésped.

## Migraciones de base de datos (`supabase/migrations/`)

Aplicar en orden cronológico sobre un proyecto activo de Supabase:

1. `20260724182130_5389fb8a-a03d-4381-90c7-2e5a87b5183b.sql`
2. `20260821_pms_schema.sql`
3. `20260822000000_recepcion_walkin.sql`
4. `20260822000001_sync_logs.sql`
5. `20261203000000_pms_hardening.sql`
6. `20261204000000_reservas_reclamos_mfa.sql`
7. `20261205000000_tarifas_disponibilidad_mensajes.sql`
8. `20261206000000_roles_reportes.sql`
