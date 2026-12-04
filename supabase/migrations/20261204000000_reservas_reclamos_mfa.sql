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
