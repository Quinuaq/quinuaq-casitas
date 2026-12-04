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
