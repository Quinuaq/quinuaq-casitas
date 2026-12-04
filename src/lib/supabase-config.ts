import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * URL y clave pública (publishable/anon) de Supabase.
 * La clave pública está pensada para estar en el navegador: la seguridad real
 * la ponen las políticas RLS y la tabla `admin_users` en la base de datos.
 */
const FALLBACK_URL = "https://onrcpixgwdxykduogyfl.supabase.co";
const FALLBACK_KEY = "sb_publishable_iH5xekIg2GfB-rMHGtYRCw_SPCP_dzr";

function readEnv(key: string): string | undefined {
  if (typeof process !== "undefined" && process.env?.[key]) return process.env[key];
  const viteEnv = (import.meta as { env?: Record<string, string | undefined> }).env;
  return viteEnv?.[key];
}

export function getSupabaseConfig(): { url: string; key: string } {
  const url =
    readEnv("VITE_SUPABASE_URL") || readEnv("SUPABASE_URL") || readEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key =
    readEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
    readEnv("VITE_SUPABASE_ANON_KEY") ||
    readEnv("SUPABASE_PUBLISHABLE_KEY") ||
    readEnv("SUPABASE_ANON_KEY") ||
    readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  return {
    url: url?.trim() || FALLBACK_URL,
    key: key?.trim() || FALLBACK_KEY,
  };
}

/** Las claves nuevas `sb_publishable_` no son JWT: no deben ir como Bearer. */
export function createSupabaseFetch(apiKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, k) => headers.set(k, value));
    if (apiKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${apiKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", apiKey);
    return fetch(input, { ...init, headers });
  };
}

/** Cliente sin sesión persistente, para el servidor (opcionalmente con el token del usuario). */
export function createServerSupabase(accessToken?: string): SupabaseClient {
  const { url, key } = getSupabaseConfig();
  return createClient(url, key, {
    global: {
      fetch: createSupabaseFetch(key),
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
  });
}
