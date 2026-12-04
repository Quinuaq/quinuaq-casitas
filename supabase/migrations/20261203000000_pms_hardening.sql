-- =============================================================================
-- QuinuaQ Casitas · PMS hardening (2026-12-03)
--
-- Qué corrige esta migración:
--   1. Esquema: si la tabla `reservations` todavía tiene el formato antiguo de
--      Lovable (id UUID, casita_name, guests...), se renombra a
--      `reservations_legacy`, se crea la tabla del PMS y se copian los datos.
--   2. Seguridad: solo los usuarios registrados en `admin_users` pueden leer o
--      modificar reservas, pagos, bloqueos y logs. El público ya no puede leer
--      datos de huéspedes ni las URLs privadas de iCal.
--   3. La web pública usa funciones RPC que exponen únicamente fechas
--      ocupadas y crean la reserva calculando el precio en el servidor.
--   4. Integridad: no se permiten reservas que se crucen con otras reservas o
--      con bloqueos; el código de reserva es único; `nights` y `updated_at`
--      se calculan solos.
--   5. Pagos: `paid_amount` se recalcula con un trigger (los reembolsos restan)
--      y una reserva solo pasa de `pending` a `confirmed`, nunca retrocede.
--   6. Auditoría: cada cambio en reservas, pagos y bloqueos manuales queda en
--      `audit_logs` con el correo del usuario.
--   7. Feriados: tabla `holidays` para aplicar la tarifa de feriado.
--
-- CONVENCIÓN DE FECHAS
--   reservations.check_out  → EXCLUSIVO (día de salida, esa noche no se ocupa)
--   date_blocks.end_date    → INCLUSIVO (última noche bloqueada)
--
-- DESPUÉS DE APLICARLA: registra a tus administradores (ver el final del archivo).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- 1. Tabla de reservas antigua de Lovable → reservations_legacy
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'reservations' AND column_name = 'casita_name')
     AND NOT EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'reservations' AND column_name = 'nights')
  THEN
    ALTER TABLE public.reservations RENAME TO reservations_legacy;
    REVOKE ALL ON public.reservations_legacy FROM anon, authenticated;
    RAISE NOTICE 'Tabla reservations antigua renombrada a reservations_legacy';
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Esquema del PMS (idempotente: no rompe si la migración 20260821 ya corrió)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.casitas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  capacity TEXT NOT NULL,
  max_guests INTEGER NOT NULL DEFAULT 2,
  price_weekday NUMERIC(10, 2) NOT NULL,
  price_weekend NUMERIC(10, 2) NOT NULL,
  price_holiday NUMERIC(10, 2) NOT NULL,
  extra_guest_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  airbnb_ical_url TEXT,
  booking_ical_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.casitas (id, name, tagline, capacity, max_guests, price_weekday, price_weekend, price_holiday, extra_guest_fee)
VALUES
  ('betsy', 'Casita Betsy', 'Refugio íntimo con vista al valle', '1 a 2 personas', 2, 375.00, 390.00, 420.00, 0.00),
  ('kallen-4', 'Casita Kallen · 4 personas', 'Casita familiar entre queuñas', 'hasta 4 personas', 4, 570.00, 600.00, 650.00, 0.00),
  ('kallen-2', 'Casita Kallen · 2 personas', 'La misma casa Kallen en modalidad pareja', '1 a 2 personas', 2, 400.00, 430.00, 520.00, 0.00),
  ('matrimonial', 'Habitación Matrimonial', 'Confort andino para dos', '2 personas', 2, 270.00, 300.00, 320.00, 0.00),
  ('duplex', 'Habitación Dúplex · 2 personas', 'Dos niveles, mucha luz', '2 personas · S/50 por persona extra', 6, 300.00, 330.00, 360.00, 50.00)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.reservations (
  id TEXT PRIMARY KEY,
  casita_id TEXT NOT NULL REFERENCES public.casitas(id) ON DELETE RESTRICT,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  nights INTEGER NOT NULL DEFAULT 1,
  guests_count INTEGER NOT NULL DEFAULT 1,
  total_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  source TEXT NOT NULL DEFAULT 'web',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS arrival_time TEXT;

ALTER TABLE public.reservations DROP CONSTRAINT IF EXISTS reservations_status_check;
ALTER TABLE public.reservations ADD CONSTRAINT reservations_status_check
  CHECK (status IN ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled'));
ALTER TABLE public.reservations DROP CONSTRAINT IF EXISTS reservations_source_check;
ALTER TABLE public.reservations ADD CONSTRAINT reservations_source_check
  CHECK (source IN ('web', 'whatsapp_direct', 'admin_manual', 'airbnb', 'booking', 'walkin'));
ALTER TABLE public.reservations DROP CONSTRAINT IF EXISTS reservations_dates_check;
ALTER TABLE public.reservations ADD CONSTRAINT reservations_dates_check
  CHECK (check_out > check_in) NOT VALID;

CREATE TABLE IF NOT EXISTS public.date_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  casita_id TEXT NOT NULL REFERENCES public.casitas(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL DEFAULT 'Bloqueo manual',
  source TEXT NOT NULL DEFAULT 'admin' CHECK (source IN ('admin', 'airbnb_ical', 'booking_ical')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id TEXT NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  payment_type TEXT NOT NULL DEFAULT 'adelanto_50' CHECK (payment_type IN ('adelanto_50', 'saldo_checkin', 'pago_total', 'consumo_extra', 'reembolso')),
  payment_method TEXT NOT NULL DEFAULT 'yape' CHECK (payment_method IN ('yape', 'plin', 'transferencia_bcp', 'transferencia_bbva', 'efectivo', 'tarjeta', 'otro')),
  transaction_ref TEXT,
  received_by TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_amount_positive;
ALTER TABLE public.payments ADD CONSTRAINT payments_amount_positive CHECK (amount > 0) NOT VALID;

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('reservation', 'payment', 'block', 'casita')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  changed_by TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  casita_id TEXT NOT NULL REFERENCES public.casitas(id),
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  events_count INTEGER DEFAULT 0,
  error_message TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.holidays (
  holiday_date DATE PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reservations_casita_dates ON public.reservations (casita_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON public.reservations (status);
CREATE INDEX IF NOT EXISTS idx_date_blocks_casita_dates ON public.date_blocks (casita_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_payments_reservation ON public.payments (reservation_id);
CREATE INDEX IF NOT EXISTS idx_payments_created ON public.payments (created_at);
CREATE INDEX IF NOT EXISTS idx_sync_logs_casita ON public.sync_logs (casita_id, synced_at DESC);

-- Bloqueos importados de OTAs: antes se guardaba el DTEND de iCal (exclusivo).
-- Se pasan a la convención inclusiva. Se vuelven a generar en cada sincronización.
UPDATE public.date_blocks
   SET end_date = end_date - 1
 WHERE source IN ('airbnb_ical', 'booking_ical') AND end_date > start_date;
ALTER TABLE public.date_blocks DROP CONSTRAINT IF EXISTS date_blocks_dates_check;
ALTER TABLE public.date_blocks ADD CONSTRAINT date_blocks_dates_check CHECK (end_date >= start_date) NOT VALID;

-- -----------------------------------------------------------------------------
-- 3. Feriados nacionales del Perú (2026-2027). Edítalos o añade fechas
--    (p. ej. Semana Santa ayacuchana) desde el editor SQL de Supabase.
-- -----------------------------------------------------------------------------
INSERT INTO public.holidays (holiday_date, name) VALUES
  ('2026-01-01', 'Año Nuevo'), ('2026-04-02', 'Jueves Santo'), ('2026-04-03', 'Viernes Santo'),
  ('2026-05-01', 'Día del Trabajo'), ('2026-06-07', 'Batalla de Arica y Día de la Bandera'),
  ('2026-06-29', 'San Pedro y San Pablo'), ('2026-07-23', 'Día de la Fuerza Aérea'),
  ('2026-07-28', 'Fiestas Patrias'), ('2026-07-29', 'Fiestas Patrias'),
  ('2026-08-06', 'Batalla de Junín'), ('2026-08-30', 'Santa Rosa de Lima'),
  ('2026-10-08', 'Combate de Angamos'), ('2026-11-01', 'Todos los Santos'),
  ('2026-12-08', 'Inmaculada Concepción'), ('2026-12-09', 'Batalla de Ayacucho'),
  ('2026-12-25', 'Navidad'),
  ('2027-01-01', 'Año Nuevo'), ('2027-03-25', 'Jueves Santo'), ('2027-03-26', 'Viernes Santo'),
  ('2027-05-01', 'Día del Trabajo'), ('2027-06-07', 'Batalla de Arica y Día de la Bandera'),
  ('2027-06-29', 'San Pedro y San Pablo'), ('2027-07-23', 'Día de la Fuerza Aérea'),
  ('2027-07-28', 'Fiestas Patrias'), ('2027-07-29', 'Fiestas Patrias'),
  ('2027-08-06', 'Batalla de Junín'), ('2027-08-30', 'Santa Rosa de Lima'),
  ('2027-10-08', 'Combate de Angamos'), ('2027-11-01', 'Todos los Santos'),
  ('2027-12-08', 'Inmaculada Concepción'), ('2027-12-09', 'Batalla de Ayacucho'),
  ('2027-12-25', 'Navidad')
ON CONFLICT (holiday_date) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. Funciones auxiliares
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.lima_today()
RETURNS date
LANGUAGE sql STABLE
AS $$ SELECT (now() AT TIME ZONE 'America/Lima')::date; $$;

CREATE OR REPLACE FUNCTION public.generate_reservation_code()
RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  LOOP
    v_code := 'QQ-' || to_char(now() AT TIME ZONE 'America/Lima', 'YYYY') || '-'
              || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.reservations WHERE id = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;

ALTER TABLE public.reservations ALTER COLUMN id SET DEFAULT public.generate_reservation_code();

-- Precio de una estancia según la tabla casitas (fuente de verdad).
-- Noches de viernes y sábado = tarifa fin de semana; feriado = tarifa feriado.
CREATE OR REPLACE FUNCTION public.quote_stay(p_casita_id text, p_check_in date, p_check_out date, p_guests int)
RETURNS numeric
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  c public.casitas%ROWTYPE;
  d date;
  total numeric := 0;
BEGIN
  SELECT * INTO c FROM public.casitas WHERE id = p_casita_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Casita no encontrada: %', p_casita_id;
  END IF;
  d := p_check_in;
  WHILE d < p_check_out LOOP
    IF EXISTS (SELECT 1 FROM public.holidays h WHERE h.holiday_date = d) THEN
      total := total + c.price_holiday;
    ELSIF extract(dow FROM d) IN (5, 6) THEN
      total := total + c.price_weekend;
    ELSE
      total := total + c.price_weekday;
    END IF;
    total := total + c.extra_guest_fee * greatest(0, coalesce(p_guests, 1) - 2);
    d := d + 1;
  END LOOP;
  RETURN total;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. Copia de reservas antiguas (si existían) al nuevo esquema
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.reservations_legacy') IS NOT NULL THEN
    INSERT INTO public.reservations
      (id, casita_id, guest_name, guest_phone, guest_email, check_in, check_out, nights,
       guests_count, total_price, paid_amount, status, source, notes, created_at, updated_at)
    SELECT
      'QQ-LEG-' || upper(substr(l.id::text, 1, 8)),
      l.casita_id, l.guest_name, l.guest_phone, l.guest_email, l.check_in, l.check_out,
      greatest(1, l.check_out - l.check_in),
      l.guests, coalesce(l.estimated_total, 0), 0,
      CASE WHEN l.status IN ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled') THEN l.status ELSE 'pending' END,
      'web', l.message, l.created_at, l.created_at
    FROM public.reservations_legacy l
    WHERE l.casita_id IN (SELECT id FROM public.casitas) AND l.check_out > l.check_in
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Triggers de reservas: noches, updated_at, disponibilidad
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reservations_before_write()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_conflict text;
  v_must_check boolean;
BEGIN
  IF NEW.check_out <= NEW.check_in THEN
    RAISE EXCEPTION 'La fecha de salida debe ser posterior a la de llegada.' USING ERRCODE = 'check_violation';
  END IF;

  NEW.nights := NEW.check_out - NEW.check_in;
  NEW.updated_at := now();

  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_must_check := true;
  ELSE
    v_must_check := NEW.casita_id IS DISTINCT FROM OLD.casita_id
      OR NEW.check_in IS DISTINCT FROM OLD.check_in
      OR NEW.check_out IS DISTINCT FROM OLD.check_out
      OR OLD.status = 'cancelled';
  END IF;

  IF v_must_check THEN
    SELECT r.id INTO v_conflict
      FROM public.reservations r
     WHERE r.casita_id = NEW.casita_id
       AND r.id <> NEW.id
       AND r.status <> 'cancelled'
       AND r.check_in < NEW.check_out
       AND r.check_out > NEW.check_in
     LIMIT 1;
    IF v_conflict IS NOT NULL THEN
      RAISE EXCEPTION 'Fechas no disponibles: se cruzan con la reserva %.', v_conflict USING ERRCODE = 'exclusion_violation';
    END IF;

    SELECT b.reason INTO v_conflict
      FROM public.date_blocks b
     WHERE b.casita_id = NEW.casita_id
       AND b.start_date < NEW.check_out
       AND b.end_date >= NEW.check_in
     LIMIT 1;
    IF v_conflict IS NOT NULL THEN
      RAISE EXCEPTION 'Fechas no disponibles: hay un bloqueo (%).', v_conflict USING ERRCODE = 'exclusion_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reservations_before_write ON public.reservations;
CREATE TRIGGER trg_reservations_before_write
  BEFORE INSERT OR UPDATE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.reservations_before_write();

-- Garantía a nivel de base contra dos reservas activas que se crucen,
-- incluso con peticiones simultáneas. Si ya hay cruces en los datos, no se
-- puede crear: revisa el aviso, corrige las reservas y vuelve a ejecutar este bloque.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reservations_no_overlap') THEN
    ALTER TABLE public.reservations ADD CONSTRAINT reservations_no_overlap
      EXCLUDE USING gist (casita_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
      WHERE (status <> 'cancelled');
  END IF;
EXCEPTION WHEN others THEN
  RAISE WARNING 'No se pudo crear reservations_no_overlap (hay reservas que se cruzan): %', SQLERRM;
END $$;

-- -----------------------------------------------------------------------------
-- 7. Pagos: received_by automático y paid_amount recalculado
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.payments_before_insert()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  NEW.received_by := coalesce(auth.jwt() ->> 'email', NEW.received_by);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_before_insert ON public.payments;
CREATE TRIGGER trg_payments_before_insert
  BEFORE INSERT ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.payments_before_insert();

CREATE OR REPLACE FUNCTION public.payments_recalculate()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_res_id text := coalesce(NEW.reservation_id, OLD.reservation_id);
  v_paid numeric;
BEGIN
  SELECT coalesce(sum(CASE WHEN payment_type = 'reembolso' THEN -abs(amount) ELSE amount END), 0)
    INTO v_paid
    FROM public.payments
   WHERE reservation_id = v_res_id;

  UPDATE public.reservations
     SET paid_amount = v_paid,
         status = CASE WHEN status = 'pending' AND v_paid > 0 THEN 'confirmed' ELSE status END
   WHERE id = v_res_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_recalculate ON public.payments;
CREATE TRIGGER trg_payments_recalculate
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.payments_recalculate();

-- -----------------------------------------------------------------------------
-- 8. Auditoría
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.write_audit_log()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_row jsonb := to_jsonb(coalesce(NEW, OLD));
  v_action text := lower(TG_OP);
BEGIN
  -- Los bloqueos importados de Airbnb/Booking se regeneran en cada sync: no se auditan.
  IF TG_ARGV[0] = 'block' AND v_row ->> 'source' <> 'admin' THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'UPDATE' AND TG_ARGV[0] = 'reservation' THEN
    IF (to_jsonb(OLD) ->> 'status') IS DISTINCT FROM (to_jsonb(NEW) ->> 'status') THEN
      v_action := 'status:' || (to_jsonb(OLD) ->> 'status') || '->' || (to_jsonb(NEW) ->> 'status');
    END IF;
  END IF;

  INSERT INTO public.audit_logs (entity_type, entity_id, action, changed_by, details)
  VALUES (
    TG_ARGV[0],
    v_row ->> 'id',
    v_action,
    coalesce(auth.jwt() ->> 'email', 'sistema'),
    jsonb_build_object(
      'old', CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
      'new', CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END
    )
  );
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_reservations ON public.reservations;
CREATE TRIGGER trg_audit_reservations
  AFTER INSERT OR UPDATE OR DELETE ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log('reservation');

DROP TRIGGER IF EXISTS trg_audit_payments ON public.payments;
CREATE TRIGGER trg_audit_payments
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log('payment');

DROP TRIGGER IF EXISTS trg_audit_blocks ON public.date_blocks;
CREATE TRIGGER trg_audit_blocks
  AFTER INSERT OR UPDATE OR DELETE ON public.date_blocks
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log('block');

-- -----------------------------------------------------------------------------
-- 9. RPC públicas (lo único que puede usar un visitante anónimo)
-- -----------------------------------------------------------------------------

-- Noches ocupadas de una casita (reservas activas + bloqueos), sin datos personales.
CREATE OR REPLACE FUNCTION public.get_occupied_dates(p_casita_id text)
RETURNS SETOF date
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT DISTINCT d::date FROM (
    SELECT generate_series(greatest(r.check_in, public.lima_today()), r.check_out - 1, interval '1 day') AS d
      FROM public.reservations r
     WHERE r.casita_id = p_casita_id AND r.status <> 'cancelled' AND r.check_out > public.lima_today()
    UNION ALL
    SELECT generate_series(greatest(b.start_date, public.lima_today()), b.end_date, interval '1 day')
      FROM public.date_blocks b
     WHERE b.casita_id = p_casita_id AND b.end_date >= public.lima_today()
  ) s
  ORDER BY 1;
$$;

-- Crea una solicitud de reserva web. El precio lo calcula la base de datos.
CREATE OR REPLACE FUNCTION public.create_web_reservation(
  p_casita_id text,
  p_guest_name text,
  p_guest_phone text,
  p_guest_email text,
  p_check_in date,
  p_check_out date,
  p_guests int,
  p_notes text
)
RETURNS TABLE (reservation_code text, total_price numeric, nights int)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  c public.casitas%ROWTYPE;
  v_total numeric;
  v_code text;
BEGIN
  SELECT * INTO c FROM public.casitas WHERE id = p_casita_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Casita no disponible.'; END IF;

  IF length(trim(coalesce(p_guest_name, ''))) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Nombre inválido.'; END IF;
  IF length(trim(coalesce(p_guest_phone, ''))) NOT BETWEEN 6 AND 40 THEN RAISE EXCEPTION 'Teléfono inválido.'; END IF;
  IF p_guest_email IS NOT NULL AND length(p_guest_email) > 160 THEN RAISE EXCEPTION 'Correo inválido.'; END IF;
  IF p_notes IS NOT NULL AND length(p_notes) > 1000 THEN RAISE EXCEPTION 'Mensaje demasiado largo.'; END IF;
  IF p_check_in < public.lima_today() THEN RAISE EXCEPTION 'La llegada debe ser a partir de hoy.'; END IF;
  IF p_check_out <= p_check_in THEN RAISE EXCEPTION 'La salida debe ser posterior a la llegada.'; END IF;
  IF p_check_out - p_check_in > 30 THEN RAISE EXCEPTION 'Para estancias de más de 30 noches escríbenos por WhatsApp.'; END IF;
  IF p_guests < 1 OR p_guests > c.max_guests THEN RAISE EXCEPTION 'Número de huéspedes no permitido para esta casita.'; END IF;

  v_total := public.quote_stay(p_casita_id, p_check_in, p_check_out, p_guests);

  INSERT INTO public.reservations
    (casita_id, guest_name, guest_phone, guest_email, check_in, check_out,
     guests_count, total_price, paid_amount, status, source, notes)
  VALUES
    (p_casita_id, trim(p_guest_name), trim(p_guest_phone), nullif(trim(coalesce(p_guest_email, '')), ''),
     p_check_in, p_check_out, p_guests, v_total, 0, 'pending', 'web', nullif(trim(coalesce(p_notes, '')), ''))
  RETURNING id INTO v_code;

  RETURN QUERY SELECT v_code, v_total, (p_check_out - p_check_in)::int;
END;
$$;

-- Eventos para el feed iCal de exportación (sin nombres de huéspedes).
-- p_exclude_source: 'airbnb_ical' o 'booking_ical' para no devolverle a un
-- canal sus propios bloqueos.
CREATE OR REPLACE FUNCTION public.get_ical_events(p_casita_id text, p_exclude_source text DEFAULT NULL)
RETURNS TABLE (uid text, start_date date, end_date_exclusive date, kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT 'QQ-RES-' || r.id, r.check_in, r.check_out, 'reservation'
    FROM public.reservations r
   WHERE r.casita_id = p_casita_id
     AND r.status IN ('confirmed', 'checked_in')
     AND r.check_out >= public.lima_today() - 30
  UNION ALL
  SELECT 'QQ-BLOCK-' || b.id::text, b.start_date, b.end_date + 1, 'block'
    FROM public.date_blocks b
   WHERE b.casita_id = p_casita_id
     AND b.end_date >= public.lima_today() - 30
     AND (p_exclude_source IS NULL OR b.source <> p_exclude_source);
$$;

REVOKE ALL ON FUNCTION public.get_occupied_dates(text) FROM public;
REVOKE ALL ON FUNCTION public.create_web_reservation(text, text, text, text, date, date, int, text) FROM public;
REVOKE ALL ON FUNCTION public.get_ical_events(text, text) FROM public;
REVOKE ALL ON FUNCTION public.quote_stay(text, date, date, int) FROM public;
REVOKE ALL ON FUNCTION public.generate_reservation_code() FROM public;
GRANT EXECUTE ON FUNCTION public.get_occupied_dates(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_web_reservation(text, text, text, text, date, date, int, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_ical_events(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.quote_stay(text, date, date, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_reservation_code() TO authenticated;

-- -----------------------------------------------------------------------------
-- 10. Permisos y políticas RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.casitas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.date_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Políticas antiguas (demasiado abiertas)
DROP POLICY IF EXISTS "Public can view active casitas" ON public.casitas;
DROP POLICY IF EXISTS "Admin full access casitas" ON public.casitas;
DROP POLICY IF EXISTS "Public can view reservations for calendar dates" ON public.reservations;
DROP POLICY IF EXISTS "Public can insert pending reservations" ON public.reservations;
DROP POLICY IF EXISTS "Anyone can create a reservation request" ON public.reservations;
DROP POLICY IF EXISTS "Admin full access reservations" ON public.reservations;
DROP POLICY IF EXISTS "Public can view date blocks" ON public.date_blocks;
DROP POLICY IF EXISTS "Admin full access date_blocks" ON public.date_blocks;
DROP POLICY IF EXISTS "Admin full access payments" ON public.payments;
DROP POLICY IF EXISTS "Admin full access audit_logs" ON public.audit_logs;
-- Por si esta migración se ejecuta dos veces
DROP POLICY IF EXISTS "casitas_public_read" ON public.casitas;
DROP POLICY IF EXISTS "casitas_admin_all" ON public.casitas;
DROP POLICY IF EXISTS "reservations_admin_all" ON public.reservations;
DROP POLICY IF EXISTS "date_blocks_admin_all" ON public.date_blocks;
DROP POLICY IF EXISTS "payments_admin_all" ON public.payments;
DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
DROP POLICY IF EXISTS "sync_logs_admin_all" ON public.sync_logs;
DROP POLICY IF EXISTS "holidays_public_read" ON public.holidays;
DROP POLICY IF EXISTS "holidays_admin_all" ON public.holidays;
DROP POLICY IF EXISTS "admin_users_self_read" ON public.admin_users;

-- Permisos de tabla: el visitante anónimo solo lee columnas públicas de casitas y los feriados.
REVOKE ALL ON public.casitas, public.reservations, public.date_blocks, public.payments,
              public.audit_logs, public.sync_logs, public.holidays, public.admin_users FROM anon;
GRANT SELECT (id, name, tagline, capacity, max_guests, price_weekday, price_weekend,
              price_holiday, extra_guest_fee, is_active) ON public.casitas TO anon;
GRANT SELECT ON public.holidays TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.casitas, public.reservations, public.date_blocks,
              public.payments, public.sync_logs, public.holidays TO authenticated;
GRANT SELECT ON public.audit_logs, public.admin_users TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs, public.admin_users FROM authenticated;

CREATE POLICY "casitas_public_read" ON public.casitas FOR SELECT TO anon USING (is_active);
CREATE POLICY "casitas_admin_all" ON public.casitas FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "reservations_admin_all" ON public.reservations FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "date_blocks_admin_all" ON public.date_blocks FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "payments_admin_all" ON public.payments FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY "sync_logs_admin_all" ON public.sync_logs FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "holidays_public_read" ON public.holidays FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "holidays_admin_all" ON public.holidays FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "admin_users_self_read" ON public.admin_users FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- -----------------------------------------------------------------------------
-- 11. ADMINISTRADORES
--   Crea el usuario en Supabase → Authentication → Users y luego regístralo aquí.
--   Repite la línea con cada correo autorizado. Sin esto nadie podrá entrar al panel.
-- -----------------------------------------------------------------------------
INSERT INTO public.admin_users (user_id, email)
SELECT id, email FROM auth.users WHERE lower(email) = 'administracion@quinuaq.com'
ON CONFLICT (user_id) DO NOTHING;
