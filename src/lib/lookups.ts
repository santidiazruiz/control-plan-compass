import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useBranches(companyId: string) {
  return useQuery({
    queryKey: ["branches", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("branches").select("id,name,address").eq("company_id", companyId).is("deleted_at", null).order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useStaffDirectory(companyId: string) {
  return useQuery({
    queryKey: ["staff-directory", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("staff_directory").select("id,full_name,job_title,branch_id").eq("company_id", companyId).order("full_name");
      if (error) throw error;
      return data;
    },
  });
}

export function useMembersWithNames(companyId: string, enabled = true) {
  return useQuery({
    queryKey: ["members-names", companyId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from("memberships").select("id,user_id,status").eq("company_id", companyId).eq("status", "active");
      if (error) throw error;
      const ids = data.map((m) => m.user_id);
      const { data: profs } = ids.length ? await supabase.from("profiles").select("user_id,full_name,email").in("user_id", ids) : { data: [] };
      return data.map((m) => {
        const p = profs?.find((x) => x.user_id === m.user_id);
        return { id: m.id, user_id: m.user_id, name: p?.full_name || p?.email || "Usuario" };
      });
    },
  });
}
