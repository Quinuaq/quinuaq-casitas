# PMS Casitas QuinuaQ: correcciones del 3 de diciembre de 2026

Este documento resume qué se cambió en el panel de administración y qué pasos
manuales hacen falta para activarlo en producción.

## Pasos para activarlo (en este orden)

1. **Aplicar la migración** `supabase/migrations/20261203000000_pms_hardening.sql`
   en Supabase (SQL Editor → pegar el archivo → Run, o `supabase db push`).
   - Si la tabla `reservations` tenía el formato antiguo de Lovable, se renombra a
     `reservations_legacy` y sus filas se copian al nuevo esquema con códigos `QQ-LEG-…`.
   - Si aparece el aviso `No se pudo crear reservations_no_overlap`, hay reservas que se
     cruzan: corrígelas o cancélalas y vuelve a ejecutar ese bloque `DO $$ … $$`.
2. **Registrar a los administradores.** Crea cada usuario en Authentication → Users y luego:
   ```sql
   INSERT INTO public.admin_users (user_id, email)
   SELECT id, email FROM auth.users WHERE lower(email) = 'correo@quinuaq.com'
   ON CONFLICT (user_id) DO NOTHING;
   ```
   Sin este paso nadie puede entrar al panel (es intencional).
3. **Desactivar el registro público** en Authentication → Providers → Email →
   "Allow new users to sign up" (ya no da acceso, pero evita cuentas basura).
4. **Variables del servidor** (Cloudflare → Workers → Settings → Variables and Secrets),
   solo para la sincronización automática:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (secreta, Supabase → Settings → API)
   - `CRON_SECRET` (una cadena larga aleatoria inventada por ti)
5. **Sincronización automática con Airbnb/Booking.** Programa un cron externo
   (cron-job.org, GitHub Actions o similar) cada 30 minutos:
   ```
   POST https://casitas.quinuaq.com/api/sync-channels
   Authorization: Bearer <CRON_SECRET>
   ```
   El botón "Guardar & Sincronizar" del panel funciona sin este paso.
6. **Volver a pegar los enlaces de exportación en Airbnb y Booking.** Ahora hay uno por
   canal (`…/api/ical/<casita>.ics?canal=airbnb` y `?canal=booking`). Los anteriores daban 404.
7. Borrar la carpeta `server/` del proyecto (código antiguo que no entraba en el build).

## Qué cambió

### Base de datos (migración)

- Solo los usuarios de `admin_users` leen o modifican reservas, pagos, bloqueos, logs y
  las URLs privadas de iCal. El público ya no puede leer datos de huéspedes.
- La web pública usa tres funciones: `get_occupied_dates` (solo fechas),
  `create_web_reservation` (valida, comprueba disponibilidad y **calcula el precio**) y
  `get_ical_events` (feed sin nombres).
- Disponibilidad garantizada en la base: un trigger rechaza reservas que se crucen con otra
  reserva o con un bloqueo, y una restricción `EXCLUDE` lo asegura incluso con peticiones
  simultáneas.
- Código de reserva único generado por la base (`QQ-2026-XXXXX`).
- `paid_amount` se recalcula con cada pago; los reembolsos restan; una reserva solo pasa de
  "pendiente" a "confirmada" y nunca retrocede de "en estadía".
- `audit_logs` registra cada cambio con el correo de quien lo hizo.
- Tabla `holidays` con los feriados nacionales 2026-2027 (edítala para añadir otros).
- Se quitó el BOM invisible que hacía fallar `20260821_pms_schema.sql`.

### Convención de fechas

- `reservations.check_out`: día de salida (exclusivo).
- `date_blocks.end_date`: última noche bloqueada (inclusivo). El panel lo muestra como
  "Hasta (noche incluida)" y la web pública ahora respeta esa última noche.

### Panel

- `/admin` exige sesión de un administrador; si no, redirige al login.
- Las reservas web, manuales y walk-in muestran el error real si fallan (antes se perdían
  en silencio).
- "Hoy" se calcula en hora de Lima (antes cambiaba de día a las 19:00).
- Los modales se precargan con la casita y fecha de la celda elegida.
- Los ingresos del mes se suman por fecha de pago.
- Canales: sincronización real en el servidor, historial de sincronizaciones y aviso de
  posible overbooking.

## Pendiente (no cubierto aquí)

- Los precios siguen escritos en `src/lib/casitas.ts` para mostrarlos en la web; el precio
  que se cobra sale de la tabla `casitas`. Si cambias una tarifa, cámbiala en ambos sitios.
- Las solicitudes web "pendientes" bloquean las fechas hasta que alguien las cancele.
  Conviene revisarlas a diario o añadir una caducidad automática.
- El formulario web no tiene límite de envíos por IP (anti-spam).
