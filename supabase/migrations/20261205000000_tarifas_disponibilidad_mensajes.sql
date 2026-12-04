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
