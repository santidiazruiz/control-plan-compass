import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { hasPerm, permKey, type ActionKey, type ModuleKey } from "@/lib/permissions";

export const ACTIVE_KEY = "control.activeCompany";

export type Company = {
  id: string;
  name: string;
  tax_id: string | null;
  timezone: string;
  currency: string;
  status: string;
};
export type MembershipRow = {
  id: string;
  company_id: string;
  role_id: string;
  status: string;
  company: Company;
  role: { id: string; key: string | null; name: string };
};

export const myMembershipsQuery = {
  queryKey: ["my-memberships"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return { user: null, memberships: [] as MembershipRow[] };
    const { data, error } = await supabase
      .from("memberships")
      .select(
        "id, company_id, role_id, status, company:companies(id,name,tax_id,timezone,currency,status), role:roles(id,key,name)",
      )
      .eq("user_id", u.user.id)
      .eq("status", "active");
    if (error) throw error;
    return { user: u.user, memberships: (data ?? []) as unknown as MembershipRow[] };
  },
};

type Ctx = {
  userId: string;
  userName: string;
  userEmail: string;
  memberships: MembershipRow[];
  active: MembershipRow;
  company: Company;
  setActive: (companyId: string) => void;
  perms: Set<string>;
  permsLoading: boolean;
};

const CompanyContext = createContext<Ctx | null>(null);

export function CompanyProvider({
  memberships,
  user,
  children,
}: {
  memberships: MembershipRow[];
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> };
  children: ReactNode;
}) {
  const [activeId, setActiveId] = useState<string>(memberships[0]!.company_id);

  useEffect(() => {
    const saved = localStorage.getItem(ACTIVE_KEY);
    if (saved && memberships.some((m) => m.company_id === saved)) setActiveId(saved);
  }, [memberships]);

  const active =
    memberships.find((m) => m.company_id === activeId) ?? memberships[0]!;

  const permsQ = useQuery({
    queryKey: ["perms", active.company_id, active.role_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("role_permissions")
        .select("module, action")
        .eq("company_id", active.company_id)
        .eq("role_id", active.role_id);
      if (error) throw error;
      return new Set((data ?? []).map((r) => permKey(r.module, r.action)));
    },
  });

  const value = useMemo<Ctx>(
    () => ({
      userId: user.id,
      userName: (user.user_metadata?.["full_name"] as string | undefined) || user.email || "Usuario",
      userEmail: user.email ?? "",
      memberships,
      active,
      company: active.company,
      setActive: (id) => {
        localStorage.setItem(ACTIVE_KEY, id);
        setActiveId(id);
      },
      perms: permsQ.data ?? new Set(),
      permsLoading: permsQ.isLoading,
    }),
    [user, memberships, active, permsQ.data, permsQ.isLoading],
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany() {
  const c = useContext(CompanyContext);
  if (!c) throw new Error("useCompany fuera de CompanyProvider");
  return c;
}

export function usePermission(module: ModuleKey, action: ActionKey) {
  return hasPerm(useCompany().perms, module, action);
}
