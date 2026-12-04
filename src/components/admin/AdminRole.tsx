import { createContext, useContext, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";

export type AdminRole = "gerencia" | "recepcion";

const RoleContext = createContext<AdminRole>("recepcion");

export function AdminRoleProvider({ role, children }: { role: AdminRole; children: ReactNode }) {
  return <RoleContext.Provider value={role}>{children}</RoleContext.Provider>;
}

export function useAdminRole(): AdminRole {
  return useContext(RoleContext);
}

/**
 * Muestra el contenido solo a gerencia. La base de datos también lo impide
 * (políticas por rol); esto evita mostrar pantallas vacías a recepción.
 */
export function ManagerOnly({ children }: { children: ReactNode }) {
  const role = useAdminRole();
  if (role === "gerencia") return <>{children}</>;
  return (
    <div className="p-10 flex-1">
      <div className="max-w-md bg-white border border-[#1B1917]/10 p-6 space-y-2">
        <ShieldAlert className="w-6 h-6 text-[#7a5d26]" aria-hidden="true" />
        <h1 className="font-serif text-2xl">Sección de gerencia</h1>
        <p className="text-sm text-[#5f6b63]">
          Tu cuenta tiene rol de recepción. Si necesitas acceso, pídeselo a gerencia desde “Equipo”.
        </p>
      </div>
    </div>
  );
}
