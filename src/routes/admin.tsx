import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase-pms";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import {
  getAdminSession,
  isCurrentUserAdmin,
  signOutAdmin,
  needsMfaCode,
  getAdminAccountStatus,
} from "@/lib/auth";
import { AdminRoleProvider, type AdminRole } from "@/components/admin/AdminRole";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Panel de Gestión — QuinuaQ Casitas" }],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const navigate = useNavigate();
  const routerState = useRouterState();
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | undefined>(undefined);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [role, setRole] = useState<AdminRole>("recepcion");

  const isLoginPage = routerState.location.pathname.replace(/\/$/, "") === "/admin/login";

  useEffect(() => {
    if (isLoginPage) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const goToLogin = (reason?: string) => {
      if (cancelled) return;
      setUserEmail(undefined);
      navigate({
        to: "/admin/login" as any,
        search: (reason ? { motivo: reason } : {}) as any,
        replace: true,
      });
    };

    // Sin sesión válida de un administrador no se muestra el panel.
    (async () => {
      const session = await getAdminSession();
      if (!session) return goToLogin();
      if (await needsMfaCode()) return goToLogin("codigo");
      const allowed = await isCurrentUserAdmin();
      if (!allowed) {
        await signOutAdmin();
        return goToLogin("sin-permiso");
      }
      if (cancelled) return;
      const status = await getAdminAccountStatus();
      if (cancelled) return;
      setRole(status.role);
      setUserEmail(session.user.email);
      setLoading(false);
      refreshPending();
    })();

    // Contador de solicitudes pendientes en el menú (se actualiza cada 2 minutos).
    async function refreshPending() {
      const { count } = await supabase
        .from("reservations")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      if (!cancelled) setPendingCount(count ?? 0);
    }
    const pendingTimer = window.setInterval(refreshPending, 120000);

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) goToLogin();
      else setUserEmail(session.user.email);
    });

    return () => {
      cancelled = true;
      window.clearInterval(pendingTimer);
      authListener.subscription.unsubscribe();
    };
  }, [isLoginPage, navigate]);

  if (isLoginPage) {
    return <Outlet />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F4EF] flex items-center justify-center text-xs uppercase tracking-widest text-[#7a5d26]">
        Verificando acceso…
      </div>
    );
  }

  return (
    <div className="qq-admin min-h-screen bg-[#F7F4EF] flex font-sans text-[#1B1917]">
      <AdminSidebar
        userEmail={userEmail}
        onSignOut={() => setUserEmail(undefined)}
        mobileOpen={menuOpen}
        onNavigate={() => setMenuOpen(false)}
        pendingCount={pendingCount}
        role={role}
      />
      {menuOpen && (
        <button
          type="button"
          aria-label="Cerrar menú"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Barra superior en móvil y tablet */}
        <div className="lg:hidden sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-3 bg-[#10271C] text-white">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            aria-controls="admin-sidebar"
            className="inline-flex items-center gap-2 px-3 py-2 border border-white/20 rounded text-xs uppercase tracking-wider"
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
            Menú
            {pendingCount > 0 && (
              <span className="px-1.5 rounded-full bg-[#c8361a] text-[11px]">{pendingCount}</span>
            )}
          </button>
          <span className="font-serif text-base">QuinuaQ Casitas</span>
        </div>
        <AdminRoleProvider role={role}>
          <Outlet />
        </AdminRoleProvider>
      </div>
    </div>
  );
}
