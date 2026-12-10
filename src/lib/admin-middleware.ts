import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createServerSupabase } from "./supabase-config";

/**
 * Middleware para server functions del panel: exige el token de un usuario
 * registrado en admin_users y entrega un cliente de Supabase con ese token
 * (las políticas RLS se aplican como si fuera el propio administrador).
 * El token lo adjunta automáticamente attachSupabaseAuth (src/start.ts).
 */
export const requireAdmin = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const authHeader = getRequest()?.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) throw new Error("No autorizado: inicia sesión en el panel.");

  const db = createServerSupabase(token);
  const { data: userData, error: userErr } = await db.auth.getUser(token);
  if (userErr || !userData.user)
    throw new Error("Sesión inválida o expirada. Vuelve a iniciar sesión.");

  const { data: isAdmin, error: adminErr } = await db.rpc("is_admin");
  if (adminErr || isAdmin !== true)
    throw new Error("Tu cuenta no tiene permisos de administración.");

  return next({ context: { db, user: userData.user } });
});
