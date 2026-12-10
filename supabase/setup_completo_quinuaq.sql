-- =============================================================================
-- QuinuaQ Casitas · Instalación Completa del Esquema PMS (8 migraciones unidas)
-- Generado automáticamente desde supabase/migrations/ en orden cronológico.
-- Pégalo y ejecútalo en Supabase → SQL Editor en tu proyecto nuevo de QuinuaQ.
-- =============================================================================
-- >>> MIGRACIÓN: 20260724182130_5389fb8a-a03d-4381-90c7-2e5a87b5183b.sql <<<

CREATE TABLE public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  casita_id TEXT NOT NULL,
  casita_name TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INTEGER NOT NULL DEFAULT 2,
  message TEXT,
  estimated_total NUMERIC,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT INSERT ON public.reservations TO anon;
GRANT INSERT ON public.reservations TO authenticated;
GRANT ALL ON public.reservations TO service_role;

ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can create a reservation request"
  ON public.reservations
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(guest_name) BETWEEN 2 AND 120
    AND length(guest_phone) BETWEEN 6 AND 40
    AND check_out > check_in
    AND guests BETWEEN 1 AND 20
  );


-- >>> MIGRACIÓN: 20260821_pms_schema.sql <<<
-- Migration: QuinuaQ Casitas Property Management System (PMS) Schema
-- Created: 2026-08-21

-- Si existe la tabla `reservations` antigua de Lovable (id UUID), se aparta
-- para que el esquema del PMS pueda crearse. 20261203000000 copia sus datos.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'reservations' AND column_name = 'casita_name')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'reservations' AND column_name = 'nights')
  THEN
    ALTER TABLE public.reservations RENAME TO reservations_legacy;
    REVOKE ALL ON public.reservations_legacy FROM anon, authenticated;
  END IF;
END $$;

-- 1. Casitas properties table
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Reservations table
CREATE TABLE IF NOT EXISTS public.reservations (
  id TEXT PRIMARY KEY, -- e.g. 'QQ-2026-8491'
  casita_id TEXT NOT NULL REFERENCES public.casitas(id) ON DELETE RESTRICT,
  guest_name TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  guest_email TEXT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  nights INTEGER NOT NULL,
  guests_count INTEGER NOT NULL DEFAULT 1,
  total_price NUMERIC(10, 2) NOT NULL,
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled')),
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'whatsapp_direct', 'admin_manual', 'airbnb', 'booking')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Date blocks table (maintenance, private events, OTA calendar blocks)
CREATE TABLE IF NOT EXISTS public.date_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  casita_id TEXT NOT NULL REFERENCES public.casitas(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT NOT NULL DEFAULT 'Bloqueo manual',
  source TEXT NOT NULL DEFAULT 'admin' CHECK (source IN ('admin', 'airbnb_ical', 'booking_ical')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 4. Payments ledger table (accounting & audit)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id TEXT NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  payment_type TEXT NOT NULL DEFAULT 'adelanto_50' CHECK (payment_type IN ('adelanto_50', 'saldo_checkin', 'pago_total', 'consumo_extra', 'reembolso')),
  payment_method TEXT NOT NULL DEFAULT 'yape' CHECK (payment_method IN ('yape', 'plin', 'transferencia_bcp', 'transferencia_bbva', 'efectivo', 'tarjeta', 'otro')),
  transaction_ref TEXT,
  received_by TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Audit logs table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('reservation', 'payment', 'block', 'casita')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  changed_by TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for lightning fast lookups
CREATE INDEX IF NOT EXISTS idx_reservations_casita_dates ON public.reservations (casita_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON public.reservations (status);
CREATE INDEX IF NOT EXISTS idx_date_blocks_casita_dates ON public.date_blocks (casita_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_payments_reservation ON public.payments (reservation_id);

-- Enable RLS
ALTER TABLE public.casitas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.date_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read policies for casitas and availability
CREATE POLICY "Public can view active casitas" ON public.casitas FOR SELECT USING (is_active = true);
CREATE POLICY "Public can view reservations for calendar dates" ON public.reservations FOR SELECT USING (status != 'cancelled');
CREATE POLICY "Public can insert pending reservations" ON public.reservations FOR INSERT WITH CHECK (status = 'pending');
CREATE POLICY "Public can view date blocks" ON public.date_blocks FOR SELECT USING (true);

-- Authenticated Admin full access policies
CREATE POLICY "Admin full access casitas" ON public.casitas FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admin full access reservations" ON public.reservations FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admin full access date_blocks" ON public.date_blocks FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admin full access payments" ON public.payments FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admin full access audit_logs" ON public.audit_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Seed initial Casitas metadata
INSERT INTO public.casitas (id, name, tagline, capacity, max_guests, price_weekday, price_weekend, price_holiday, extra_guest_fee)
VALUES
  ('betsy', 'Casita Betsy', 'Refugio íntimo con vista al valle', '1 a 2 personas', 2, 375.00, 390.00, 420.00, 0.00),
  ('kallen-4', 'Casita Kallen · 4 personas', 'Casita familiar entre queuñas', 'hasta 4 personas', 4, 570.00, 600.00, 650.00, 0.00),
  ('kallen-2', 'Casita Kallen · 2 personas', 'La misma casa Kallen en modalidad pareja', '1 a 2 personas', 2, 400.00, 430.00, 520.00, 0.00),
  ('matrimonial', 'Habitación Matrimonial', 'Confort andino para dos', '2 personas', 2, 270.00, 300.00, 320.00, 0.00),
  ('duplex', 'Habitación Dúplex · 2 personas', 'Dos niveles, mucha luz', '2 personas · S/50 por persona extra', 6, 300.00, 330.00, 360.00, 50.00)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  capacity = EXCLUDED.capacity,
  max_guests = EXCLUDED.max_guests,
  price_weekday = EXCLUDED.price_weekday,
  price_weekend = EXCLUDED.price_weekend,
  price_holiday = EXCLUDED.price_holiday,
  extra_guest_fee = EXCLUDED.extra_guest_fee;


-- >>> MIGRACIÓN: 20260822000000_recepcion_walkin.sql <<<

-- Migration: Add walkin support
-- 1. Add arrival_time to reservations
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS arrival_time TEXT;

-- 2. Drop and recreate check constraint for source to include walkin
ALTER TABLE public.reservations DROP CONSTRAINT IF EXISTS reservations_source_check;
ALTER TABLE public.reservations ADD CONSTRAINT reservations_source_check CHECK (source IN ('web', 'whatsapp_direct', 'admin_manual', 'airbnb', 'booking', 'walkin'));


-- >>> MIGRACIÓN: 20260822000001_sync_logs.sql <<<

CREATE TABLE IF NOT EXISTS public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  casita_id TEXT NOT NULL REFERENCES public.casitas(id),
  source TEXT NOT NULL, -- 'airbnb_ical' | 'booking_ical'
  status TEXT NOT NULL, -- 'success' | 'error'
  events_count INTEGER DEFAULT 0,
  error_message TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- >>> MIGRACIÓN: 20261203000000_pms_hardening.sql <<<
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


-- >>> MIGRACIÓN: 20261204000000_reservas_reclamos_mfa.sql <<<
-- =============================================================================
-- QuinuaQ Casitas · Reservas, Libro de Reclamaciones y verificación en dos pasos
-- (2026-12-04). Requiere 20261203000000_pms_hardening.sql.
--
--   1. Las solicitudes web sin adelanto caducan solas a las 48 h y liberan fechas.
--   2. Límites anti-spam en las solicitudes web (por teléfono y en total por hora).
--   3. Libro de Reclamaciones virtual: tabla, numeración correlativa por año,
--      función pública para registrar y gestión desde el panel.
--   4. Verificación en dos pasos (TOTP) obligatoria por administrador:
--      admin_users.require_mfa = true exige iniciar sesión con código (aal2).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Caducidad de solicitudes web pendientes
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.expire_stale_web_requests(p_hours int DEFAULT 48)
RETURNS int
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  UPDATE public.reservations
     SET status = 'cancelled',
         notes = trim(coalesce(notes, '') || E'\n[Sistema] Cancelada automáticamente: sin adelanto en '
                      || p_hours || ' h.')
   WHERE status = 'pending'
     AND source = 'web'
     AND paid_amount = 0
     AND created_at < now() - make_interval(hours => p_hours);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_stale_web_requests(int) FROM public;
GRANT EXECUTE ON FUNCTION public.expire_stale_web_requests(int) TO authenticated;

-- Si pg_cron está activo (Supabase → Database → Extensions), se ejecuta cada hora.
-- Si no lo está, igual se ejecuta cada vez que alguien envía una solicitud web.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('quinuaq-expirar-solicitudes', '15 * * * *',
                          'SELECT public.expire_stale_web_requests(48)');
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'pg_cron no disponible: la caducidad se aplicará al recibir nuevas solicitudes (%).', SQLERRM;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Solicitud web con caducidad y límites anti-spam
-- -----------------------------------------------------------------------------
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
  v_phone_digits text := regexp_replace(coalesce(p_guest_phone, ''), '\D', '', 'g');
BEGIN
  -- Libera fechas de solicitudes abandonadas antes de comprobar disponibilidad.
  PERFORM public.expire_stale_web_requests(48);

  SELECT * INTO c FROM public.casitas WHERE id = p_casita_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Casita no disponible.'; END IF;

  IF length(trim(coalesce(p_guest_name, ''))) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Nombre inválido.'; END IF;
  IF length(v_phone_digits) NOT BETWEEN 6 AND 15 THEN RAISE EXCEPTION 'Teléfono inválido.'; END IF;
  IF p_guest_email IS NOT NULL AND length(p_guest_email) > 160 THEN RAISE EXCEPTION 'Correo inválido.'; END IF;
  IF p_notes IS NOT NULL AND length(p_notes) > 1000 THEN RAISE EXCEPTION 'Mensaje demasiado largo.'; END IF;
  IF p_check_in < public.lima_today() THEN RAISE EXCEPTION 'La llegada debe ser a partir de hoy.'; END IF;
  IF p_check_in > public.lima_today() + 540 THEN RAISE EXCEPTION 'Solo aceptamos solicitudes hasta 18 meses por adelantado.'; END IF;
  IF p_check_out <= p_check_in THEN RAISE EXCEPTION 'La salida debe ser posterior a la llegada.'; END IF;
  IF p_check_out - p_check_in > 30 THEN RAISE EXCEPTION 'Para estancias de más de 30 noches escríbenos por WhatsApp.'; END IF;
  IF p_guests < 1 OR p_guests > c.max_guests THEN RAISE EXCEPTION 'Número de huéspedes no permitido para esta casita.'; END IF;

  -- Anti-spam: máximo 3 solicitudes pendientes por teléfono en 24 h y 30 en total por hora.
  IF (SELECT count(*) FROM public.reservations r
       WHERE r.source = 'web' AND r.created_at > now() - interval '24 hours'
         AND regexp_replace(r.guest_phone, '\D', '', 'g') = v_phone_digits) >= 3 THEN
    RAISE EXCEPTION 'Ya recibimos varias solicitudes con este teléfono. Escríbenos por WhatsApp y te ayudamos.';
  END IF;
  IF (SELECT count(*) FROM public.reservations r
       WHERE r.source = 'web' AND r.created_at > now() - interval '1 hour') >= 30 THEN
    RAISE EXCEPTION 'Estamos recibiendo muchas solicitudes. Inténtalo en unos minutos o escríbenos por WhatsApp.';
  END IF;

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

REVOKE ALL ON FUNCTION public.create_web_reservation(text, text, text, text, date, date, int, text) FROM public;
GRANT EXECUTE ON FUNCTION public.create_web_reservation(text, text, text, text, date, date, int, text) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Libro de Reclamaciones virtual
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,                       -- p. ej. LR-2026-00001
  complaint_type TEXT NOT NULL CHECK (complaint_type IN ('reclamo', 'queja')),
  consumer_name TEXT NOT NULL,
  consumer_doc_type TEXT NOT NULL CHECK (consumer_doc_type IN ('DNI', 'CE', 'Pasaporte', 'RUC', 'Otro')),
  consumer_doc_number TEXT NOT NULL,
  consumer_address TEXT NOT NULL,
  consumer_phone TEXT,
  consumer_email TEXT NOT NULL,
  is_minor BOOLEAN NOT NULL DEFAULT false,
  guardian_name TEXT,
  item_type TEXT NOT NULL CHECK (item_type IN ('producto', 'servicio')),
  item_description TEXT NOT NULL,
  amount_claimed NUMERIC(10, 2),
  reservation_code TEXT,
  detail TEXT NOT NULL,
  consumer_request TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'recibido' CHECK (status IN ('recibido', 'en_proceso', 'respondido')),
  provider_response TEXT,
  responded_at TIMESTAMPTZ,
  responded_by TEXT,
  due_date DATE NOT NULL,                          -- plazo de respuesta
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_complaints_created ON public.complaints (created_at DESC);

CREATE SEQUENCE IF NOT EXISTS public.complaints_seq;

-- Fecha límite de respuesta: cuenta solo días hábiles (lunes a viernes) y salta los
-- feriados registrados en `holidays`.
CREATE OR REPLACE FUNCTION public.add_business_days(p_from date, p_days int)
RETURNS date
LANGUAGE plpgsql STABLE SET search_path = public
AS $$
DECLARE
  d date := p_from;
  n int := 0;
BEGIN
  WHILE n < p_days LOOP
    d := d + 1;
    IF extract(isodow FROM d) < 6 AND NOT EXISTS (SELECT 1 FROM public.holidays h WHERE h.holiday_date = d) THEN
      n := n + 1;
    END IF;
  END LOOP;
  RETURN d;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_complaint(
  p_type text,
  p_name text,
  p_doc_type text,
  p_doc_number text,
  p_address text,
  p_phone text,
  p_email text,
  p_is_minor boolean,
  p_guardian text,
  p_item_type text,
  p_item_description text,
  p_amount numeric,
  p_reservation_code text,
  p_detail text,
  p_request text
)
RETURNS TABLE (code text, created_at timestamptz, due_date date)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_code text;
  v_row public.complaints%ROWTYPE;
BEGIN
  IF p_type NOT IN ('reclamo', 'queja') THEN RAISE EXCEPTION 'Elige si es un reclamo o una queja.'; END IF;
  IF length(trim(coalesce(p_name, ''))) NOT BETWEEN 3 AND 160 THEN RAISE EXCEPTION 'Escribe tu nombre completo.'; END IF;
  IF length(trim(coalesce(p_doc_number, ''))) NOT BETWEEN 5 AND 20 THEN RAISE EXCEPTION 'Número de documento inválido.'; END IF;
  IF length(trim(coalesce(p_address, ''))) NOT BETWEEN 5 AND 250 THEN RAISE EXCEPTION 'Escribe tu domicilio.'; END IF;
  IF coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Correo electrónico inválido.'; END IF;
  IF p_is_minor AND length(trim(coalesce(p_guardian, ''))) < 3 THEN RAISE EXCEPTION 'Indica el nombre del padre, madre o apoderado.'; END IF;
  IF length(trim(coalesce(p_item_description, ''))) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Describe el producto o servicio.'; END IF;
  IF length(trim(coalesce(p_detail, ''))) NOT BETWEEN 10 AND 3000 THEN RAISE EXCEPTION 'Detalla lo ocurrido (mínimo 10 caracteres).'; END IF;
  IF length(trim(coalesce(p_request, ''))) NOT BETWEEN 3 AND 2000 THEN RAISE EXCEPTION 'Indica tu pedido.'; END IF;

  IF (SELECT count(*) FROM public.complaints c
       WHERE c.consumer_email = lower(trim(p_email)) AND c.created_at > now() - interval '1 hour') >= 3 THEN
    RAISE EXCEPTION 'Ya registraste varias hojas en la última hora. Si necesitas ayuda, escríbenos.';
  END IF;

  v_code := 'LR-' || to_char(now() AT TIME ZONE 'America/Lima', 'YYYY') || '-'
            || lpad(nextval('public.complaints_seq')::text, 5, '0');

  INSERT INTO public.complaints (
    code, complaint_type, consumer_name, consumer_doc_type, consumer_doc_number, consumer_address,
    consumer_phone, consumer_email, is_minor, guardian_name, item_type, item_description,
    amount_claimed, reservation_code, detail, consumer_request, due_date
  ) VALUES (
    v_code, p_type, trim(p_name), coalesce(p_doc_type, 'DNI'), trim(p_doc_number), trim(p_address),
    nullif(trim(coalesce(p_phone, '')), ''), lower(trim(p_email)), coalesce(p_is_minor, false),
    nullif(trim(coalesce(p_guardian, '')), ''), p_item_type, trim(p_item_description),
    p_amount, nullif(upper(trim(coalesce(p_reservation_code, ''))), ''), trim(p_detail), trim(p_request),
    public.add_business_days(public.lima_today(), 15)
  ) RETURNING * INTO v_row;

  RETURN QUERY SELECT v_row.code, v_row.created_at, v_row.due_date;
END;
$$;

REVOKE ALL ON FUNCTION public.create_complaint(text, text, text, text, text, text, text, boolean, text, text, text, numeric, text, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.create_complaint(text, text, text, text, text, text, text, boolean, text, text, text, numeric, text, text, text) TO anon, authenticated;

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.complaints FROM anon;
GRANT SELECT, UPDATE ON public.complaints TO authenticated;
DROP POLICY IF EXISTS "complaints_admin_read" ON public.complaints;
DROP POLICY IF EXISTS "complaints_admin_update" ON public.complaints;
CREATE POLICY "complaints_admin_read" ON public.complaints FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "complaints_admin_update" ON public.complaints FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- El panel solo puede cambiar el estado y la respuesta, nunca lo que escribió el consumidor.
CREATE OR REPLACE FUNCTION public.complaints_protect_consumer_data()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF (to_jsonb(NEW) - ARRAY['status', 'provider_response', 'responded_at', 'responded_by'])
     IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'provider_response', 'responded_at', 'responded_by']) THEN
    RAISE EXCEPTION 'Los datos registrados por el consumidor no se pueden modificar.';
  END IF;
  IF NEW.status = 'respondido' AND OLD.status IS DISTINCT FROM 'respondido' THEN
    NEW.responded_at := now();
    NEW.responded_by := coalesce(auth.jwt() ->> 'email', NEW.responded_by);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_complaints_protect ON public.complaints;
CREATE TRIGGER trg_complaints_protect
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.complaints_protect_consumer_data();

-- -----------------------------------------------------------------------------
-- 4. Verificación en dos pasos (TOTP) para administradores
--    1) Cada administrador la activa en el panel → "Seguridad de la cuenta".
--    2) Luego se vuelve obligatoria con:
--       UPDATE public.admin_users SET require_mfa = true WHERE email = 'correo@quinuaq.com';
-- -----------------------------------------------------------------------------
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS require_mfa BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users a
     WHERE a.user_id = auth.uid()
       AND (NOT a.require_mfa OR coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2')
  );
$$;

-- Estado de la cuenta para la pantalla de inicio de sesión (no revela nada a terceros).
CREATE OR REPLACE FUNCTION public.admin_account_status()
RETURNS TABLE (is_registered boolean, require_mfa boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT a.user_id IS NOT NULL, coalesce(a.require_mfa, false)
    FROM (SELECT auth.uid() AS uid) me
    LEFT JOIN public.admin_users a ON a.user_id = me.uid;
$$;

REVOKE ALL ON FUNCTION public.admin_account_status() FROM public;
GRANT EXECUTE ON FUNCTION public.admin_account_status() TO authenticated;


-- >>> MIGRACIÓN: 20261205000000_tarifas_disponibilidad_mensajes.sql <<<
-- =============================================================================
-- QuinuaQ Casitas · Tarifas editables, búsqueda de disponibilidad y mensajes
-- al huésped (2026-12-05). Requiere las migraciones del 3 y 4 de diciembre.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tarifas: validaciones y auditoría de cambios de precio
-- -----------------------------------------------------------------------------
ALTER TABLE public.casitas DROP CONSTRAINT IF EXISTS casitas_prices_check;
ALTER TABLE public.casitas ADD CONSTRAINT casitas_prices_check CHECK (
  price_weekday > 0 AND price_weekend > 0 AND price_holiday > 0
  AND extra_guest_fee >= 0 AND max_guests BETWEEN 1 AND 20
) NOT VALID;

ALTER TABLE public.casitas ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.casitas_touch()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_casitas_touch ON public.casitas;
CREATE TRIGGER trg_casitas_touch BEFORE UPDATE ON public.casitas
  FOR EACH ROW EXECUTE FUNCTION public.casitas_touch();

DROP TRIGGER IF EXISTS trg_audit_casitas ON public.casitas;
CREATE TRIGGER trg_audit_casitas AFTER UPDATE ON public.casitas
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log('casita');

-- -----------------------------------------------------------------------------
-- 2. Búsqueda pública: ¿qué casitas están libres y cuánto cuesta la estancia?
--    No devuelve datos de huéspedes.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.search_availability(p_check_in date, p_check_out date, p_guests int DEFAULT 2)
RETURNS TABLE (casita_id text, available boolean, reason text, nights int, total_price numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'Fechas inválidas.';
  END IF;
  IF p_check_out - p_check_in > 30 THEN
    RAISE EXCEPTION 'Para estancias de más de 30 noches escríbenos por WhatsApp.';
  END IF;

  RETURN QUERY
  SELECT
    c.id,
    (cap.ok AND NOT busy.taken AND p_check_in >= public.lima_today()),
    CASE
      WHEN p_check_in < public.lima_today() THEN 'fecha_pasada'
      WHEN NOT cap.ok THEN 'capacidad'
      WHEN busy.taken THEN 'ocupada'
      ELSE NULL
    END,
    (p_check_out - p_check_in)::int,
    CASE WHEN cap.ok THEN public.quote_stay(c.id, p_check_in, p_check_out, greatest(1, coalesce(p_guests, 2))) END
  FROM public.casitas c
  CROSS JOIN LATERAL (SELECT coalesce(p_guests, 2) <= c.max_guests AS ok) cap
  CROSS JOIN LATERAL (
    SELECT EXISTS (
      SELECT 1 FROM public.reservations r
       WHERE r.casita_id = c.id AND r.status <> 'cancelled'
         AND r.check_in < p_check_out AND r.check_out > p_check_in
    ) OR EXISTS (
      SELECT 1 FROM public.date_blocks b
       WHERE b.casita_id = c.id AND b.start_date < p_check_out AND b.end_date >= p_check_in
    ) AS taken
  ) busy
  WHERE c.is_active;
END;
$$;

REVOKE ALL ON FUNCTION public.search_availability(date, date, int) FROM public;
GRANT EXECUTE ON FUNCTION public.search_availability(date, date, int) TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Mensajes al huésped: registro de lo enviado (evita duplicados)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.guest_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id TEXT NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('confirmacion', 'recordatorio', 'resena')),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed')),
  error TEXT,
  sent_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_guest_messages_reservation ON public.guest_messages (reservation_id, kind);
-- Un correo automático por reserva y tipo (los de WhatsApp se pueden repetir a mano).
CREATE UNIQUE INDEX IF NOT EXISTS uq_guest_messages_email_sent
  ON public.guest_messages (reservation_id, kind)
  WHERE channel = 'email' AND status = 'sent';

CREATE OR REPLACE FUNCTION public.guest_messages_set_sender()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.sent_by := coalesce(auth.jwt() ->> 'email', NEW.sent_by, 'sistema');
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guest_messages_sender ON public.guest_messages;
CREATE TRIGGER trg_guest_messages_sender BEFORE INSERT ON public.guest_messages
  FOR EACH ROW EXECUTE FUNCTION public.guest_messages_set_sender();

ALTER TABLE public.guest_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_messages FROM anon;
GRANT SELECT, INSERT ON public.guest_messages TO authenticated;
DROP POLICY IF EXISTS "guest_messages_admin_read" ON public.guest_messages;
DROP POLICY IF EXISTS "guest_messages_admin_insert" ON public.guest_messages;
CREATE POLICY "guest_messages_admin_read" ON public.guest_messages FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "guest_messages_admin_insert" ON public.guest_messages FOR INSERT TO authenticated WITH CHECK (public.is_admin());

-- Mensajes que tocan hoy (hora de Lima): recordatorio 1-2 días antes de llegar y
-- pedido de reseña el día de salida o el siguiente. Solo los que aún no se enviaron.
CREATE OR REPLACE FUNCTION public.guest_messages_due()
RETURNS TABLE (reservation_id text, kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT r.id, 'recordatorio'
    FROM public.reservations r
   WHERE r.status = 'confirmed'
     AND r.check_in BETWEEN public.lima_today() + 1 AND public.lima_today() + 2
     AND NOT EXISTS (SELECT 1 FROM public.guest_messages m
                      WHERE m.reservation_id = r.id AND m.kind = 'recordatorio' AND m.status = 'sent')
  UNION ALL
  SELECT r.id, 'resena'
    FROM public.reservations r
   WHERE r.status IN ('checked_in', 'checked_out', 'confirmed')
     AND r.source NOT IN ('airbnb', 'booking')
     AND r.check_out BETWEEN public.lima_today() - 1 AND public.lima_today()
     AND NOT EXISTS (SELECT 1 FROM public.guest_messages m
                      WHERE m.reservation_id = r.id AND m.kind = 'resena' AND m.status = 'sent')
  UNION ALL
  SELECT r.id, 'confirmacion'
    FROM public.reservations r
   WHERE r.status = 'confirmed'
     AND r.check_in >= public.lima_today()
     AND r.updated_at > now() - interval '14 days'
     AND NOT EXISTS (SELECT 1 FROM public.guest_messages m
                      WHERE m.reservation_id = r.id AND m.kind = 'confirmacion' AND m.status = 'sent');
$$;

REVOKE ALL ON FUNCTION public.guest_messages_due() FROM public;
GRANT EXECUTE ON FUNCTION public.guest_messages_due() TO authenticated, service_role;

-- Solo administradores pueden consultar la lista de pendientes.
CREATE OR REPLACE FUNCTION public.admin_guest_messages_due()
RETURNS TABLE (reservation_id text, kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT d.reservation_id, d.kind FROM public.guest_messages_due() d WHERE public.is_admin();
$$;
REVOKE ALL ON FUNCTION public.admin_guest_messages_due() FROM public;
GRANT EXECUTE ON FUNCTION public.admin_guest_messages_due() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.guest_messages_due() FROM authenticated;


-- >>> MIGRACIÓN: 20261206000000_roles_reportes.sql <<<
-- =============================================================================
-- QuinuaQ Casitas · Roles (gerencia / recepción), equipo y reportes (2026-12-06)
-- Requiere las migraciones del 3, 4 y 5 de diciembre.
--
--   gerencia  : todo (tarifas, canales, reclamaciones, reportes, equipo, borrar).
--   recepcion : reservas, pagos, bloqueos, check-in/out y mensajes al huésped.
--               No ve reportes, tarifas, canales, reclamaciones ni auditoría,
--               y no puede borrar reservas ni pagos.
-- Los administradores existentes quedan como "gerencia".
-- =============================================================================

ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'gerencia';
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE public.admin_users ADD CONSTRAINT admin_users_role_check CHECK (role IN ('gerencia', 'recepcion'));

CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
     AND EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = auth.uid() AND a.role = 'gerencia');
$$;
GRANT EXECUTE ON FUNCTION public.is_manager() TO anon, authenticated;

-- El estado de la cuenta ahora incluye el rol (para mostrar el menú correcto).
DROP FUNCTION IF EXISTS public.admin_account_status();
CREATE FUNCTION public.admin_account_status()
RETURNS TABLE (is_registered boolean, require_mfa boolean, role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT a.user_id IS NOT NULL, coalesce(a.require_mfa, false), a.role
    FROM (SELECT auth.uid() AS uid) me
    LEFT JOIN public.admin_users a ON a.user_id = me.uid;
$$;
REVOKE ALL ON FUNCTION public.admin_account_status() FROM public;
GRANT EXECUTE ON FUNCTION public.admin_account_status() TO authenticated;

-- -----------------------------------------------------------------------------
-- Políticas por rol
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "casitas_admin_all" ON public.casitas;
DROP POLICY IF EXISTS "casitas_staff_read" ON public.casitas;
DROP POLICY IF EXISTS "casitas_manager_insert" ON public.casitas;
DROP POLICY IF EXISTS "casitas_manager_update" ON public.casitas;
DROP POLICY IF EXISTS "casitas_manager_delete" ON public.casitas;
CREATE POLICY "casitas_staff_read" ON public.casitas FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "casitas_manager_insert" ON public.casitas FOR INSERT TO authenticated WITH CHECK (public.is_manager());
CREATE POLICY "casitas_manager_update" ON public.casitas FOR UPDATE TO authenticated USING (public.is_manager()) WITH CHECK (public.is_manager());
CREATE POLICY "casitas_manager_delete" ON public.casitas FOR DELETE TO authenticated USING (public.is_manager());

DROP POLICY IF EXISTS "holidays_admin_all" ON public.holidays;
DROP POLICY IF EXISTS "holidays_manager_write" ON public.holidays;
CREATE POLICY "holidays_manager_write" ON public.holidays FOR ALL TO authenticated
  USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "reservations_admin_all" ON public.reservations;
DROP POLICY IF EXISTS "reservations_staff_read" ON public.reservations;
DROP POLICY IF EXISTS "reservations_staff_insert" ON public.reservations;
DROP POLICY IF EXISTS "reservations_staff_update" ON public.reservations;
DROP POLICY IF EXISTS "reservations_manager_delete" ON public.reservations;
CREATE POLICY "reservations_staff_read" ON public.reservations FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "reservations_staff_insert" ON public.reservations FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "reservations_staff_update" ON public.reservations FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "reservations_manager_delete" ON public.reservations FOR DELETE TO authenticated USING (public.is_manager());

DROP POLICY IF EXISTS "payments_admin_all" ON public.payments;
DROP POLICY IF EXISTS "payments_staff_read" ON public.payments;
DROP POLICY IF EXISTS "payments_staff_insert" ON public.payments;
DROP POLICY IF EXISTS "payments_manager_update" ON public.payments;
DROP POLICY IF EXISTS "payments_manager_delete" ON public.payments;
CREATE POLICY "payments_staff_read" ON public.payments FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "payments_staff_insert" ON public.payments FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "payments_manager_update" ON public.payments FOR UPDATE TO authenticated USING (public.is_manager()) WITH CHECK (public.is_manager());
CREATE POLICY "payments_manager_delete" ON public.payments FOR DELETE TO authenticated USING (public.is_manager());

DROP POLICY IF EXISTS "complaints_admin_read" ON public.complaints;
DROP POLICY IF EXISTS "complaints_admin_update" ON public.complaints;
DROP POLICY IF EXISTS "complaints_manager_read" ON public.complaints;
DROP POLICY IF EXISTS "complaints_manager_update" ON public.complaints;
CREATE POLICY "complaints_manager_read" ON public.complaints FOR SELECT TO authenticated USING (public.is_manager());
CREATE POLICY "complaints_manager_update" ON public.complaints FOR UPDATE TO authenticated
  USING (public.is_manager()) WITH CHECK (public.is_manager());

DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_manager_read" ON public.audit_logs;
CREATE POLICY "audit_logs_manager_read" ON public.audit_logs FOR SELECT TO authenticated USING (public.is_manager());

-- -----------------------------------------------------------------------------
-- Equipo: gerencia gestiona quién entra al panel (sin SQL)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_staff()
RETURNS TABLE (user_id uuid, email text, role text, require_mfa boolean, has_mfa boolean, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth
AS $$
  SELECT a.user_id, coalesce(u.email, a.email), a.role, a.require_mfa,
         EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = a.user_id AND f.status = 'verified'),
         a.created_at
    FROM public.admin_users a
    LEFT JOIN auth.users u ON u.id = a.user_id
   WHERE public.is_manager()
   ORDER BY a.created_at;
$$;

CREATE OR REPLACE FUNCTION public.add_staff(p_email text, p_role text)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, auth
AS $$
DECLARE
  v_user uuid;
BEGIN
  IF NOT public.is_manager() THEN RAISE EXCEPTION 'Solo gerencia puede gestionar el equipo.'; END IF;
  IF p_role NOT IN ('gerencia', 'recepcion') THEN RAISE EXCEPTION 'Rol inválido.'; END IF;
  SELECT id INTO v_user FROM auth.users WHERE lower(email) = lower(trim(p_email));
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No existe una cuenta con ese correo. Créala primero en Supabase → Authentication → Users.';
  END IF;
  INSERT INTO public.admin_users (user_id, email, role)
  VALUES (v_user, lower(trim(p_email)), p_role)
  ON CONFLICT (user_id) DO UPDATE SET role = excluded.role;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_staff(p_user uuid, p_role text, p_require_mfa boolean)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() THEN RAISE EXCEPTION 'Solo gerencia puede gestionar el equipo.'; END IF;
  IF p_role NOT IN ('gerencia', 'recepcion') THEN RAISE EXCEPTION 'Rol inválido.'; END IF;
  IF p_role <> 'gerencia' AND NOT EXISTS (
       SELECT 1 FROM public.admin_users WHERE role = 'gerencia' AND user_id <> p_user) THEN
    RAISE EXCEPTION 'Debe quedar al menos una persona con rol de gerencia.';
  END IF;
  IF p_require_mfa AND NOT EXISTS (
       SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = p_user AND f.status = 'verified') THEN
    RAISE EXCEPTION 'Esa persona aún no activó la verificación en dos pasos.';
  END IF;
  UPDATE public.admin_users SET role = p_role, require_mfa = p_require_mfa WHERE user_id = p_user;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_staff(p_user uuid)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_manager() THEN RAISE EXCEPTION 'Solo gerencia puede gestionar el equipo.'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'No puedes quitarte acceso a ti mismo.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_users WHERE role = 'gerencia' AND user_id <> p_user) THEN
    RAISE EXCEPTION 'Debe quedar al menos una persona con rol de gerencia.';
  END IF;
  DELETE FROM public.admin_users WHERE user_id = p_user;
END;
$$;

REVOKE ALL ON FUNCTION public.list_staff() FROM public;
REVOKE ALL ON FUNCTION public.add_staff(text, text) FROM public;
REVOKE ALL ON FUNCTION public.update_staff(uuid, text, boolean) FROM public;
REVOKE ALL ON FUNCTION public.remove_staff(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.list_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_staff(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_staff(uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_staff(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- Reportes (solo gerencia)
--   Cada noche de cada casita se clasifica como:
--     direct  : reserva directa confirmada / en estadía / finalizada (con su ingreso)
--     ota     : bloqueada por Airbnb o Booking (venta en otro canal, sin ingreso conocido)
--     blocked : bloqueo manual (mantenimiento, uso propio): no cuenta como disponible
--   Ocupación = (direct + ota) / (noches del periodo − blocked)
--   Tarifa promedio (ADR) = ingreso directo / noches directas
--   RevPAR = ingreso directo / noches disponibles
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_nights(p_from date, p_to date)
RETURNS TABLE (night date, casita_id text, kind text, source text, revenue numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH days AS (
    SELECT d::date AS night FROM generate_series(p_from, p_to - 1, interval '1 day') d
  ),
  direct AS (
    SELECT d.night, r.casita_id, r.source, r.total_price / greatest(r.check_out - r.check_in, 1) AS revenue
      FROM public.reservations r
      JOIN days d ON d.night >= r.check_in AND d.night < r.check_out
     WHERE r.status IN ('confirmed', 'checked_in', 'checked_out')
  ),
  blocked AS (
    SELECT DISTINCT ON (d.night, b.casita_id) d.night, b.casita_id, b.source
      FROM public.date_blocks b
      JOIN days d ON d.night BETWEEN b.start_date AND b.end_date
     ORDER BY d.night, b.casita_id, (b.source = 'admin')
  )
  SELECT night, casita_id, 'direct', source, revenue FROM direct WHERE public.is_manager()
  UNION ALL
  SELECT b.night, b.casita_id, CASE WHEN b.source = 'admin' THEN 'blocked' ELSE 'ota' END, b.source, 0
    FROM blocked b
   WHERE NOT EXISTS (SELECT 1 FROM direct x WHERE x.night = b.night AND x.casita_id = b.casita_id)
     AND public.is_manager();
$$;

-- Resumen por casita para un periodo [p_from, p_to)
CREATE OR REPLACE FUNCTION public.report_by_casita(p_from date, p_to date)
RETURNS TABLE (casita_id text, nights_period int, nights_direct int, nights_ota int, nights_blocked int, revenue numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT c.id,
         (p_to - p_from)::int,
         count(n.*) FILTER (WHERE n.kind = 'direct')::int,
         count(n.*) FILTER (WHERE n.kind = 'ota')::int,
         count(n.*) FILTER (WHERE n.kind = 'blocked')::int,
         coalesce(round(sum(n.revenue), 2), 0)
    FROM public.casitas c
    LEFT JOIN public.report_nights(p_from, p_to) n ON n.casita_id = c.id
   WHERE c.is_active AND public.is_manager()
   GROUP BY c.id
   ORDER BY c.id;
$$;

-- Noches e ingresos por canal
CREATE OR REPLACE FUNCTION public.report_by_channel(p_from date, p_to date)
RETURNS TABLE (channel text, nights int, revenue numeric, reservations int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT n.source,
         count(*)::int,
         coalesce(round(sum(n.revenue), 2), 0),
         (SELECT count(*)::int FROM public.reservations r
           WHERE r.source = n.source AND r.status IN ('confirmed', 'checked_in', 'checked_out')
             AND r.check_in < p_to AND r.check_out > p_from)
    FROM public.report_nights(p_from, p_to) n
   WHERE n.kind IN ('direct', 'ota') AND public.is_manager()
   GROUP BY n.source
   ORDER BY 2 DESC;
$$;

-- Serie mensual de los últimos p_months meses (incluye el actual), todas las casitas
CREATE OR REPLACE FUNCTION public.report_monthly(p_months int DEFAULT 12)
RETURNS TABLE (month date, nights_available int, nights_sold int, revenue numeric, collected numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH months AS (
    SELECT (date_trunc('month', public.lima_today()::timestamp) - make_interval(months => g))::date AS m
      FROM generate_series(0, greatest(1, least(p_months, 36)) - 1) g
  ),
  active AS (SELECT count(*)::int AS n FROM public.casitas WHERE is_active),
  nights AS (
    SELECT * FROM public.report_nights(
      (SELECT min(m) FROM months), ((SELECT max(m) FROM months) + interval '1 month')::date)
  )
  SELECT m.m,
         ((m.m + interval '1 month')::date - m.m) * (SELECT n FROM active)
           - (SELECT count(*) FROM nights x WHERE x.kind = 'blocked' AND date_trunc('month', x.night) = m.m)::int,
         (SELECT count(*) FROM nights x WHERE x.kind IN ('direct', 'ota') AND date_trunc('month', x.night) = m.m)::int,
         coalesce((SELECT round(sum(x.revenue), 2) FROM nights x WHERE x.kind = 'direct' AND date_trunc('month', x.night) = m.m), 0),
         coalesce((SELECT round(sum(CASE WHEN p.payment_type = 'reembolso' THEN -abs(p.amount) ELSE p.amount END), 2)
                     FROM public.payments p
                    WHERE (p.created_at AT TIME ZONE 'America/Lima')::date >= m.m
                      AND (p.created_at AT TIME ZONE 'America/Lima')::date < (m.m + interval '1 month')::date), 0)
    FROM months m
   WHERE public.is_manager()
   ORDER BY m.m;
$$;

REVOKE ALL ON FUNCTION public.report_nights(date, date) FROM public;
REVOKE ALL ON FUNCTION public.report_by_casita(date, date) FROM public;
REVOKE ALL ON FUNCTION public.report_by_channel(date, date) FROM public;
REVOKE ALL ON FUNCTION public.report_monthly(int) FROM public;
GRANT EXECUTE ON FUNCTION public.report_nights(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_by_casita(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_by_channel(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_monthly(int) TO authenticated;

-- La tarea programada (cron) usa la clave de servicio.
GRANT EXECUTE ON FUNCTION public.expire_stale_web_requests(int) TO service_role;
GRANT EXECUTE ON FUNCTION public.guest_messages_due() TO service_role;
