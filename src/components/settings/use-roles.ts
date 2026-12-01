import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompany } from "@/lib/company";

export function useRoles() {
  const { company } = useCompany();
  return useQuery({
    queryKey: ["roles", company.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("roles").select("id,key,name,description,is_system").eq("company_id", company.id).order("created_at");
      if (error) throw error;
      return data;
    },
  });
}
