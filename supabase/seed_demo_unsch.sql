-- =============================================================================
-- QuinuaQ Casitas · Semilla de Demostración para Sustentación UNSCH
-- =============================================================================
-- Uso en el nuevo proyecto de Supabase (SQL Editor):
--   1. Ejecuta primero `setup_completo_quinuaq.sql` (las 8 migraciones del PMS).
--   2. En Supabase → Authentication → Users → "Add user" (marca Auto Confirm User):
--        - Crea tu cuenta principal de gerencia (p. ej. gerencia@quinuaq.com)
--        - Opcional: crea una cuenta recepcion@quinuaq.com para demostrar roles RLS.
--   3. Ejecuta este archivo `seed_demo_unsch.sql`.
--
-- Todas las filas de prueba llevan la marca `[DEMO-UNSCH]` para poder borrarlas
-- en un solo paso cuando inicie la operación real del alojamiento.
-- =============================================================================

BEGIN;

-- 1. Registrar en `admin_users` SOLO las cuentas del equipo, por correo exacto.
--    (Antes se registraba a todos los usuarios de Auth; si alguien se daba de alta
--    por su cuenta y se volvía a ejecutar este script, quedaba como gerencia.)
--    Si el equipo usa otros correos, cámbialos en la lista de abajo.
--    Si el correo empieza por "recepcion@", recibe rol 'recepcion'; el resto, 'gerencia'.
INSERT INTO public.admin_users (user_id, email, role)
SELECT
  u.id,
  lower(u.email),
  CASE WHEN lower(u.email) LIKE 'recepcion@%' THEN 'recepcion' ELSE 'gerencia' END
FROM auth.users u
WHERE lower(u.email) IN (
  'gerencia@quinuaq.com',
  'recepcion@quinuaq.com',
  'administracion@quinuaq.com'
)
ON CONFLICT (user_id) DO UPDATE
  SET email = EXCLUDED.email;

-- 2. Limpiar semilla previa si se vuelve a ejecutar este script
DELETE FROM public.reservations WHERE id LIKE 'QQ-2026-D01%';
DELETE FROM public.date_blocks WHERE reason LIKE '%[DEMO-UNSCH]%';
DELETE FROM public.complaints WHERE code = 'LR-2026-00099';

-- 3. Reservas históricas y actuales (sin cruces de fechas, precios calculados con quote_stay)
--    3.1 Históricas finalizadas (septiembre - noviembre 2026) para gráficos de 12 meses y Excel
INSERT INTO public.reservations (
  id, casita_id, guest_name, guest_phone, guest_email,
  check_in, check_out, guests_count, total_price, status, source, arrival_time, notes, created_at
) VALUES
  (
    'QQ-2026-D0101', 'betsy', 'Valeria Mendoza Rojas', '+51 999 412 310', 'valeria.mendoza@example.com',
    '2026-09-18', '2026-09-21', 2, public.quote_stay('betsy', '2026-09-18', '2026-09-21', 2),
    'checked_out', 'web', '15:00', 'Aniversario · [DEMO-UNSCH]', '2026-09-10 14:20:00-05'
  ),
  (
    'QQ-2026-D0102', 'kallen-4', 'Familia Quispe Huamán', '+51 966 814 205', 'c.quispe@example.com',
    '2026-10-08', '2026-10-11', 4, public.quote_stay('kallen-4', '2026-10-08', '2026-10-11', 4),
    'checked_out', 'whatsapp_direct', '14:30', 'Feriado Combate de Angamos · [DEMO-UNSCH]', '2026-10-01 10:15:00-05'
  ),
  (
    'QQ-2026-D0103', 'duplex', 'Rodrigo Salazar & Grupo', '+51 987 603 118', 'rsalazar@example.com',
    '2026-10-23', '2026-10-25', 4, public.quote_stay('duplex', '2026-10-23', '2026-10-25', 4),
    'checked_out', 'admin_manual', '16:00', '4 huéspedes (incluye recargo extra) · [DEMO-UNSCH]', '2026-10-18 17:40:00-05'
  ),
  (
    'QQ-2026-D0104', 'kallen-2', 'Lucía Paredes Flores', '+51 944 521 890', 'lucia.paredes@example.com',
    '2026-11-01', '2026-11-04', 2, public.quote_stay('kallen-2', '2026-11-01', '2026-11-04', 2),
    'checked_out', 'web', '15:30', 'Feriado Todos los Santos · [DEMO-UNSCH]', '2026-10-24 11:05:00-05'
  ),
  (
    'QQ-2026-D0105', 'matrimonial', 'Andrés Gutiérrez Vega', '+51 951 330 742', 'agutierrez@example.com',
    '2026-11-20', '2026-11-23', 2, public.quote_stay('matrimonial', '2026-11-20', '2026-11-23', 2),
    'checked_out', 'walkin', '13:45', 'Ingreso directo en recepción · [DEMO-UNSCH]', '2026-11-20 13:45:00-05'
  ),

--    3.2 Más estancias pasadas (agosto - noviembre 2026). Todas las fechas de demostración
--        quedan en el pasado para no ocupar en el calendario público fechas que podrían
--        reservar clientes reales.
  (
    'QQ-2026-D0106', 'betsy', 'Mariana Silva Bustamante', '+51 984 712 650', 'mariana.silva@example.com',
    '2026-08-14', '2026-08-18', 2, public.quote_stay('betsy', '2026-08-14', '2026-08-18', 2),
    'checked_out', 'web', '15:00', 'Escapada de fin de semana largo · [DEMO-UNSCH]', '2026-08-02 09:30:00-05'
  ),
  (
    'QQ-2026-D0107', 'kallen-4', 'Jorge Palomino & Familia', '+51 966 490 123', 'jpalomino@example.com',
    '2026-11-12', '2026-11-16', 4, public.quote_stay('kallen-4', '2026-11-12', '2026-11-16', 4),
    'checked_out', 'whatsapp_direct', '14:00', 'Almuerzo reservado en QuinuaQ Restaurante · [DEMO-UNSCH]', '2026-11-04 16:10:00-05'
  ),
  (
    'QQ-2026-D0108', 'matrimonial', 'Camila Torres Prado', '+51 991 205 438', 'camila.torres@example.com',
    '2026-11-27', '2026-11-30', 2, public.quote_stay('matrimonial', '2026-11-27', '2026-11-30', 2),
    'checked_out', 'web', '16:30', 'Saldo pagado al check-in · [DEMO-UNSCH]', '2026-11-18 12:00:00-05'
  ),
  (
    'QQ-2026-D0109', 'duplex', 'Diego Alarcón Medina', '+51 975 808 314', 'dalarcon@example.com',
    '2026-09-04', '2026-09-07', 5, public.quote_stay('duplex', '2026-09-04', '2026-09-07', 5),
    'checked_out', 'whatsapp_direct', '15:00', 'Grupo familiar de 5 personas · [DEMO-UNSCH]', '2026-08-25 18:20:00-05'
  ),
  (
    'QQ-2026-D0110', 'kallen-2', 'Elena Vargas Cárdenas', '+51 964 119 520', 'elena.vargas@example.com',
    '2026-11-06', '2026-11-08', 2, public.quote_stay('kallen-2', '2026-11-06', '2026-11-08', 2),
    'cancelled', 'web', '15:00', 'Solicitud web sin adelanto, caducó a las 48 h · [DEMO-UNSCH]', '2026-10-30 10:00:00-05'
  );

-- 4. Pagos registrados (el trigger `trg_payments_recalculate` actualiza `paid_amount` automáticamente)
INSERT INTO public.payments (
  reservation_id, amount, payment_type, payment_method, transaction_ref, received_by, notes, created_at
) VALUES
  ('QQ-2026-D0101', public.quote_stay('betsy', '2026-09-18', '2026-09-21', 2), 'pago_total', 'transferencia_bcp', 'BCP-904812', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-09-11 10:00:00-05'),
  ('QQ-2026-D0102', 900.00, 'adelanto_50', 'yape', 'YAPE-331044', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-10-01 11:00:00-05'),
  ('QQ-2026-D0102', public.quote_stay('kallen-4', '2026-10-08', '2026-10-11', 4) - 900.00, 'saldo_checkin', 'tarjeta', 'POS-7741', 'recepcion@quinuaq.com', '[DEMO-UNSCH]', '2026-10-08 14:35:00-05'),
  ('QQ-2026-D0103', public.quote_stay('duplex', '2026-10-23', '2026-10-25', 4), 'pago_total', 'transferencia_bcp', 'BCP-948220', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-10-19 09:15:00-05'),
  ('QQ-2026-D0104', public.quote_stay('kallen-2', '2026-11-01', '2026-11-04', 2), 'pago_total', 'plin', 'PLIN-512098', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-10-25 16:40:00-05'),
  ('QQ-2026-D0105', public.quote_stay('matrimonial', '2026-11-20', '2026-11-23', 2), 'pago_total', 'efectivo', 'BOL-000184', 'recepcion@quinuaq.com', '[DEMO-UNSCH]', '2026-11-20 13:50:00-05'),
  ('QQ-2026-D0106', public.quote_stay('betsy', '2026-08-14', '2026-08-18', 2), 'pago_total', 'transferencia_bcp', 'BCP-991402', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-08-03 15:10:00-05'),
  ('QQ-2026-D0107', 1200.00, 'adelanto_50', 'yape', 'YAPE-884120', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-11-05 16:30:00-05'),
  ('QQ-2026-D0107', public.quote_stay('kallen-4', '2026-11-12', '2026-11-16', 4) - 1200.00, 'saldo_checkin', 'tarjeta', 'POS-8192', 'recepcion@quinuaq.com', '[DEMO-UNSCH]', '2026-11-12 14:15:00-05'),
  ('QQ-2026-D0108', 450.00, 'adelanto_50', 'yape', 'YAPE-890511', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-11-18 12:30:00-05'),
  ('QQ-2026-D0108', public.quote_stay('matrimonial', '2026-11-27', '2026-11-30', 2) - 450.00, 'saldo_checkin', 'efectivo', 'BOL-000201', 'recepcion@quinuaq.com', '[DEMO-UNSCH]', '2026-11-27 16:40:00-05'),
  ('QQ-2026-D0109', 750.00, 'adelanto_50', 'transferencia_bbva', 'BBVA-440918', 'gerencia@quinuaq.com', '[DEMO-UNSCH]', '2026-08-26 19:00:00-05'),
  ('QQ-2026-D0109', public.quote_stay('duplex', '2026-09-04', '2026-09-07', 5) - 750.00, 'saldo_checkin', 'yape', 'YAPE-902377', 'recepcion@quinuaq.com', '[DEMO-UNSCH]', '2026-09-04 15:20:00-05');

-- 5. Bloqueos de calendario (1 mantenimiento manual + 2 sincronizaciones OTA iCal de muestra)
INSERT INTO public.date_blocks (casita_id, start_date, end_date, reason, source) VALUES
  ('duplex', '2026-11-18', '2026-11-19', 'Mantenimiento preventivo de chimenea [DEMO-UNSCH]', 'admin'),
  ('betsy', '2026-10-02', '2026-10-05', 'Airbnb · Reserved [DEMO-UNSCH]', 'airbnb_ical'),
  ('matrimonial', '2026-10-15', '2026-10-18', 'Booking.com · CLOSED [DEMO-UNSCH]', 'booking_ical');

-- 6. Registro de ejemplo en el Libro de Reclamaciones Virtual (plazo legal de 15 días hábiles)
INSERT INTO public.complaints (
  code, complaint_type, consumer_name, consumer_doc_type, consumer_doc_number,
  consumer_address, consumer_phone, consumer_email, is_minor, item_type,
  item_description, amount_claimed, reservation_code, detail, consumer_request,
  status, due_date, created_at
) VALUES (
  'LR-2026-00099', 'queja', 'Fernando Cáceres Luján', 'DNI', '45891230',
  'Av. Mariscal Cáceres 812, Huamanga, Ayacucho', '+51 966 302 119', 'fcaceres.demo@example.com',
  false, 'servicio', 'Consulta previa de horarios de early check-in [DEMO-UNSCH]',
  NULL, 'QQ-2026-D0105',
  'Registro de demostración académica para exhibir el control de plazos de 15 días hábiles de INDECOPI en el panel de gestión.',
  'Confirmar por correo electrónico la política escrita de ingreso anticipado.',
  'en_proceso', public.add_business_days(public.lima_today(), 15), now() - interval '2 days'
);

COMMIT;

-- =============================================================================
-- PARA BORRAR TODOS LOS DATOS DE DEMOSTRACIÓN TRAS LA SUSTENTACIÓN UNSCH:
-- DELETE FROM public.reservations WHERE id LIKE 'QQ-2026-D01%';
-- DELETE FROM public.date_blocks WHERE reason LIKE '%[DEMO-UNSCH]%';
-- DELETE FROM public.complaints WHERE code = 'LR-2026-00099';
-- DELETE FROM public.audit_logs WHERE entity_id LIKE 'QQ-2026-D01%';
-- =============================================================================
